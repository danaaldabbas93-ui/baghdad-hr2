(function () {
  let pushTimer = null;
  let inFlight = false;
  let pendingPush = false;
  let suppressPush = false;
  let initializedFromServer = false;

  const BADGE_CLASSES = {
    idle: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700",
    syncing: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800",
    ok: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
    warn: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800",
    error: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800"
  };

  function setBadge(status, label) {
    const el = document.getElementById("db-sync-badge");
    if (!el) return;
    el.className = "cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-bold transition " + (BADGE_CLASSES[status] || BADGE_CLASSES.idle);
    el.textContent = label;
  }

  function nowTimeLabel() {
    try {
      return new Date().toLocaleTimeString("ar-JO", { hour: "2-digit", minute: "2-digit" });
    } catch (_) {
      return "";
    }
  }

  function canWriteAny() {
    if (typeof session === "undefined" || !session?.authenticated || typeof hasPerm !== "function") return false;
    return [
      "emp_write", "emp_archive", "att_write", "att_override",
      "leave_write", "leave_approve", "loan_write", "asset_write",
      "comm_write", "payroll_approve", "admin_ws", "reset_data"
    ].some((p) => hasPerm(p));
  }

  function mergeWithSeed(serverState) {
    const seed = typeof generateSeedData === "function" ? generateSeedData() : {};
    const merged = {
      ...seed,
      ...serverState,
      config: { ...(seed.config || {}), ...(serverState.config || {}) },
      shifts: { ...(seed.shifts || {}), ...(serverState.shifts || {}) },
      employees: Array.isArray(serverState.employees) ? serverState.employees : [],
      alumni: Array.isArray(serverState.alumni) ? serverState.alumni : [],
      attendance: Array.isArray(serverState.attendance) ? serverState.attendance : [],
      leaves: Array.isArray(serverState.leaves) ? serverState.leaves : [],
      loans: Array.isArray(serverState.loans) ? serverState.loans : [],
      loanRequests: Array.isArray(serverState.loanRequests) ? serverState.loanRequests : [],
      assets: Array.isArray(serverState.assets) ? serverState.assets : [],
      settlements: Array.isArray(serverState.settlements) ? serverState.settlements : [],
      policies: Array.isArray(serverState.policies) ? serverState.policies : (seed.policies || []),
      jobLadder: (Array.isArray(serverState.jobLadder) && serverState.jobLadder.some(item => /Top Executive|Division Heads|Department Heads/i.test(item.role || '')))
        ? serverState.jobLadder
        : (seed.jobLadder || []),
      publicHolidays: Array.isArray(serverState.publicHolidays) ? serverState.publicHolidays : (seed.publicHolidays || []),
      workstations: Array.isArray(serverState.workstations) && serverState.workstations.length ? serverState.workstations : (seed.workstations || []),
      auditLog: Array.isArray(serverState.auditLog) ? serverState.auditLog : [],
      expectedRosters: (serverState.expectedRosters && typeof serverState.expectedRosters === "object") ? serverState.expectedRosters : {},
      dailyShifts: (serverState.dailyShifts && typeof serverState.dailyShifts === "object") ? serverState.dailyShifts : {},
      loanPayments: Array.isArray(serverState.loanPayments) ? serverState.loanPayments : []
    };
    return typeof normalizeStateIds === "function" ? normalizeStateIds(merged) : merged;
  }

  function persistLocalCacheOnly() {
    try {
      if (typeof STORAGE_KEY !== "undefined" && typeof state !== "undefined") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch (_) {}
  }

  async function loadFromServer(options = {}) {
    const { allowSeedUpload = false } = options;
    if (typeof session === "undefined" || !session?.authenticated) {
      setBadge("idle", "غير متصل");
      return false;
    }

    setBadge("syncing", "⏳ تحميل من DB...");
    try {
      const res = await fetch("/api/state", { credentials: "same-origin" });
      if (!res.ok) {
        if (res.status === 401) {
          setBadge("warn", "انتهت الجلسة");
        } else {
          setBadge("error", "تعذر تحميل DB");
        }
        return false;
      }

      const data = await res.json();
      if (data.hasData && data.state) {
        // Recover local-only dailyShifts/loanPayments/expectedRosters if DB doesn't have them yet
        let localSnapshot = null;
        try {
          if (typeof STORAGE_KEY !== "undefined") {
            const rawLocal = localStorage.getItem(STORAGE_KEY);
            if (rawLocal) localSnapshot = JSON.parse(rawLocal);
          }
        } catch (_) {}

        let needsBackfill = false;
        const nextServerState = { ...data.state };

        const serverDailyCount = nextServerState.dailyShifts && typeof nextServerState.dailyShifts === "object"
          ? Object.keys(nextServerState.dailyShifts).length
          : 0;
        const localDailyCount = localSnapshot?.dailyShifts && typeof localSnapshot.dailyShifts === "object"
          ? Object.keys(localSnapshot.dailyShifts).length
          : 0;
        if (serverDailyCount === 0 && localDailyCount > 0) {
          nextServerState.dailyShifts = localSnapshot.dailyShifts;
          needsBackfill = true;
        }

        const serverRosterCount = nextServerState.expectedRosters && typeof nextServerState.expectedRosters === "object"
          ? Object.keys(nextServerState.expectedRosters).length
          : 0;
        const localRosterCount = localSnapshot?.expectedRosters && typeof localSnapshot.expectedRosters === "object"
          ? Object.keys(localSnapshot.expectedRosters).length
          : 0;
        if (serverRosterCount === 0 && localRosterCount > 0) {
          nextServerState.expectedRosters = localSnapshot.expectedRosters;
          needsBackfill = true;
        }

        if ((!Array.isArray(nextServerState.loanPayments) || nextServerState.loanPayments.length === 0)
            && Array.isArray(localSnapshot?.loanPayments) && localSnapshot.loanPayments.length > 0) {
          nextServerState.loanPayments = localSnapshot.loanPayments;
          needsBackfill = true;
        }

        suppressPush = true;
        try {
          state = mergeWithSeed(nextServerState);
          persistLocalCacheOnly();
          initializedFromServer = true;
          if (typeof renderAll === "function") renderAll();
        } finally {
          suppressPush = false;
        }
        if (needsBackfill && canWriteAny()) {
          await pushNow("استكمال مزامنة", "مزامنة جدول الدوام اليومي (dailyShifts) مع قاعدة البيانات");
        } else {
          setBadge("ok", "✓ متصل بـ DB • " + nowTimeLabel());
        }
        return true;
      }

      // First run: PostgreSQL is empty -> seed it once if user has write permissions
      initializedFromServer = true;
      if (allowSeedUpload && canWriteAny()) {
        const pushed = await pushNow("تهيئة أولية", "ترحيل البيانات الأولية إلى قاعدة البيانات PostgreSQL");
        if (pushed && typeof showToast === "function") {
          showToast("تم ربط وترحيل البيانات إلى قاعدة البيانات بنجاح");
        }
        return pushed;
      }

      setBadge("warn", "قاعدة البيانات فارغة");
      return false;
    } catch (err) {
      console.error("JoSpaceSync load failed:", err);
      setBadge("error", "خطأ اتصال DB");
      return false;
    }
  }

  async function pushNow(auditAction, auditSummary) {
    if (typeof session === "undefined" || !session?.authenticated || typeof state === "undefined") return false;
    if (!initializedFromServer) return false;
    if (!canWriteAny()) {
      setBadge("idle", "وضع القراءة فقط");
      return false;
    }

    if (pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
    }

    if (inFlight) {
      pendingPush = true;
      return false;
    }

    inFlight = true;
    pendingPush = false;
    setBadge("syncing", "⏳ جارٍ الحفظ...");

    try {
      const res = await fetch("/api/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          state,
          auditAction: auditAction || null,
          auditSummary: auditSummary || null,
          workstationId: session?.ws?.id || null
        })
      });

      if (res.status === 403) {
        setBadge("warn", "بدون صلاحية تعديل");
        return false;
      }
      if (res.status === 401) {
        setBadge("warn", "انتهت الجلسة");
        return false;
      }
      if (!res.ok) {
        setBadge("error", "فشل الحفظ في DB");
        return false;
      }

      setBadge("ok", "✓ محفوظ في DB • " + nowTimeLabel());
      return true;
    } catch (err) {
      console.error("JoSpaceSync push failed:", err);
      setBadge("error", "خطأ اتصال DB");
      return false;
    } finally {
      inFlight = false;
      if (pendingPush) {
        pendingPush = false;
        setTimeout(() => pushNow(), 250);
      }
    }
  }

  function schedulePush() {
    if (suppressPush || !initializedFromServer) return;
    if (typeof session === "undefined" || !session?.authenticated) return;
    if (!canWriteAny()) return;

    setBadge("syncing", "⏳ تعديل قيد الحفظ...");
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushTimer = null;
      pushNow();
    }, 700);
  }

  async function manualSync() {
    if (typeof session === "undefined" || !session?.authenticated) {
      if (typeof showToast === "function") showToast("سجّل الدخول أولاً للمزامنة", false);
      return;
    }
    if (pushTimer || pendingPush) {
      const ok = await pushNow("مزامنة يدوية", "حفظ يدوي للتعديلات في قاعدة البيانات");
      if (typeof showToast === "function") showToast(ok ? "تم حفظ التعديلات في قاعدة البيانات" : "تعذر الحفظ", ok);
    } else {
      const ok = await loadFromServer({ allowSeedUpload: true });
      if (typeof showToast === "function") showToast(ok ? "تم تحديث البيانات من قاعدة البيانات" : "تعذر التحديث", ok);
    }
  }

  async function fetchUsersForModal() {
    const res = await fetch("/api/users", { credentials: "same-origin" });
    if (!res.ok) return [];
    const list = await res.json();
    return Array.isArray(list) ? list : [];
  }

  window.JoSpaceSync = {
    setBadge,
    loadFromServer,
    pushNow,
    schedulePush,
    manualSync,
    fetchUsersForModal,
    isSuppressing: () => suppressPush,
    hasPending: () => Boolean(pushTimer || pendingPush || inFlight),
    resetSession: () => {
      initializedFromServer = false;
      if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
      pendingPush = false;
      setBadge("idle", "غير متصل");
    }
  };
})();
