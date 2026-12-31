(function () {
  function esc(s) { return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function numOr(v, fb) { const n = Number(v); return Number.isFinite(n) ? n : fb; }
  function getStateSafe() {
    if (typeof state !== "undefined" && state && Array.isArray(state.employees)) return state;
    try { const raw = localStorage.getItem("jo_space_hr_system_rbac_v11_ltr"); return raw ? JSON.parse(raw) : null; } catch (_) { return null; }
  }
  function empCode(e) {
    const keys = ["empNo","empCode","employeeNo","employeeCode","empNumber","employeeNumber","code","badgeNo","staffNo","pin","number","emp_id","empId"];
    for (const k of keys) { const v = e && e[k]; if (v !== undefined && v !== null && String(v).trim() !== "") return String(v).trim(); }
    return (e && e.id !== undefined && e.id !== null) ? String(e.id).trim() : "";
  }
  function empName(e) { return String((e && (e.name || e.fullName || e.arName || e.arabicName)) || ("#" + (e && e.id ? e.id : ""))); }
  function ensureSearchForSelect(sel) {
    const host = sel.parentElement; if (!host) return null;
    if (sel.id === "leave-emp") {
      const existing = host.querySelector("#search-leave-emp");
      if (existing) existing.remove();
      return null;
    }
    const searchId = "search-" + sel.id;
    const dups = [...host.querySelectorAll("input[type='search'], input[type='text']")].filter(i => i.id !== searchId && /بحث|ابحث|emp-search|search-/i.test((i.id || "") + (i.placeholder || "")));
    for (const d of dups) d.remove();
    let inp = document.getElementById(searchId);
    if (!inp) {
      inp = document.createElement("input");
      inp.type = "search";
      inp.id = searchId;
      inp.autocomplete = "off";
      inp.placeholder = "بحث بالاسم أو الرقم الوظيفي...";
      inp.className = "mb-2 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100";
      host.insertBefore(inp, sel);
    }
    return inp;
  }
  let syncing = false;
  function syncSelect(sel, emps, autoSingle) {
    if (!sel || !emps.length) return;
    emps = typeof window.sortEmployeesById === "function"
      ? window.sortEmployeesById(emps)
      : [...emps].sort((a, b) => {
          const aNum = Number(String(a?.id || '').match(/\d+/)?.[0] || Number.MAX_SAFE_INTEGER);
          const bNum = Number(String(b?.id || '').match(/\d+/)?.[0] || Number.MAX_SAFE_INTEGER);
          return aNum - bNum;
        });
    const inp = ensureSearchForSelect(sel);
    const q = String(inp ? inp.value : "").trim().toLowerCase();
    const allOpts = [{ value: "", label: "اختر الموظف..." }].concat(
      emps.map(e => { const id = String(e.id ?? ""); const code = empCode(e); const name = empName(e); return { value: id, label: code ? (name + " (" + code + ")") : name }; })
    );
    const list = q ? allOpts.filter(o => o.value === "" || o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q)) : allOpts;
    const prev = String(sel.value || "");
    const nextHtml = list.map(o => '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>').join("");
    syncing = true;
    try {
      if (sel.innerHTML !== nextHtml) { sel.innerHTML = nextHtml; if (prev && list.some(o => o.value === prev)) sel.value = prev; }
      const real = list.filter(o => o.value !== "");
      if (autoSingle && q && real.length === 1 && sel.value !== real[0].value) { sel.value = real[0].value; sel.dispatchEvent(new Event("change", { bubbles: true })); }
      if (sel.id === "loan-emp" && typeof window.updateLoanPolicyPreview === "function") { try { window.updateLoanPolicyPreview(); } catch (_) {} }
    } finally { syncing = false; }
    if (inp && !inp.dataset.unifiedBound) {
      inp.dataset.unifiedBound = "1";
      inp.addEventListener("input", () => syncSelect(sel, emps, true));
    }
  }
  function classifyLeave(t) {
    const s = String(t || "").trim().toUpperCase();
    if (s === "AL" || s.includes("ANNUAL") || s.includes("سنو")) return "AL";
    if (s === "SL" || s.includes("SICK") || s.includes("مرض")) return "SL";
    if (s === "UL" || s.includes("UNPAID") || s.includes("بدون راتب")) return "UL";
    return "OTHER";
  }
  function renderLeavesPanel(st) {
    const view = document.getElementById("view-leaves"); if (!view) return;
    let panel = document.getElementById("leaves-summary-panel");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "leaves-summary-panel";
      panel.className = "mt-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm";
      panel.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-3 mb-4"><div><h3 class="text-base font-extrabold text-slate-900 dark:text-white">حصر أرصدة وأنواع الإجازات لكل الموظفين</h3><p class="text-xs text-slate-500 dark:text-slate-400">عرض المستحقات والاستخدام والرصيد المتبقي حسب ترتيب الرصيد</p></div><div class="flex flex-wrap items-center gap-2"><input id="ls-search" type="search" placeholder="بحث بالاسم أو الرقم..." class="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100" /><select id="ls-dept" class="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"><option value="ALL">كل الأقسام</option></select><button id="ls-export-csv" type="button" class="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white">تصدير CSV (Excel)</button></div></div><div id="ls-kpis" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-4"></div><div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800"><table class="min-w-full text-xs text-right"><thead class="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 font-bold"><tr><th class="px-3 py-2.5">الرقم</th><th class="px-3 py-2.5">الموظف</th><th class="px-3 py-2.5">القسم</th><th class="px-3 py-2.5 text-center">AL المستحق</th><th class="px-3 py-2.5 text-center">Public المستحق</th><th class="px-3 py-2.5 text-center">مجموع الرصيد المستحق</th><th class="px-3 py-2.5 text-center">AL المستخدم</th><th class="px-3 py-2.5 text-center">SL المستخدم</th><th class="px-3 py-2.5 text-center">UL المستخدم</th><th class="px-3 py-2.5 text-center">الرصيد المتبقي</th><th class="px-3 py-2.5 text-center">تفاصيل الموظف</th></tr></thead><tbody id="ls-tbody" class="divide-y divide-slate-200 dark:divide-slate-800"></tbody></table></div>';
      view.appendChild(panel);
    }
    const emps = (typeof window.sortEmployeesById === "function"
      ? window.sortEmployeesById(st.employees)
      : [...(Array.isArray(st.employees) ? st.employees : [])].sort((a,b)=>Number(String(a.id).replace(/\D/g,''))-Number(String(b.id).replace(/\D/g,'')))
    );
    const leaves = Array.isArray(st.leaves) ? st.leaves : [];
    const defAl = numOr(st.config && (st.config.defaultAnnualLeave ?? st.config.annualLeaveDays), 14);
    const defPub = numOr(st.config && (st.config.defaultPublicLeave ?? st.config.publicHolidayDays), 0);
    const leaveMonth = (document.getElementById("payroll-month") && /^\d{4}-\d{2}$/.test(document.getElementById("payroll-month").value))
      ? document.getElementById("payroll-month").value
      : "2026-12";
    const usedMap = new Map();
    for (const l of leaves) {
      if (!l) continue;
      const status = String(l.status || "").trim();
      if (!/(موافق عليه|approved|approved by|معتمد)/i.test(status)) continue;
      const k = String(l.empId ?? l.employeeId ?? ""); if (!k) continue;
      if (!usedMap.has(k)) usedMap.set(k, { AL: 0, SL: 0, UL: 0 });
      const b = usedMap.get(k); const kind = classifyLeave(l.type || l.leaveType); const d = numOr(l.days ?? l.duration, 0);
      if (kind === "AL") b.AL += d; else if (kind === "SL") b.SL += d; else if (kind === "UL") b.UL += d;
    }
    const rows = (typeof window.sortEmployeesById === "function"
      ? window.sortEmployeesById(emps)
      : [...emps].sort((a, b) => {
          const aNum = Number(String(a?.id || '').match(/\d+/)?.[0] || Number.MAX_SAFE_INTEGER);
          const bNum = Number(String(b?.id || '').match(/\d+/)?.[0] || Number.MAX_SAFE_INTEGER);
          return aNum - bNum;
        })
    ).map(e => {
      const id = String(e.id ?? ""); const code = empCode(e); const name = empName(e); const dept = e.dept || e.department || "—";
      const lv = typeof computeLeaveEntitlement === "function" ? computeLeaveEntitlement(e, leaveMonth) : null;
      const alBal = lv ? numOr(lv.accrued, 0) : numOr(e.annualLeaveBalance ?? e.alBalance ?? e.leaveBalance ?? e.annualBalance, defAl);
      const pubEarned = lv ? numOr(lv.publicEarnedDays, 0) : numOr(e.publicLeaveBalance ?? e.publicBalance ?? e.holidayBalance ?? e.officialHolidayBalance, defPub);
      const pubUsed = lv ? numOr(lv.publicUsed, 0) : 0;
      const pubBal = lv ? numOr(lv.publicRemaining, pubEarned - pubUsed) : pubEarned - pubUsed;
      const publicWorkedDates = typeof getPublicHolidayWorkedDates === "function"
        ? getPublicHolidayWorkedDates(e, leaveMonth)
        : [];
      const publicDetail = lv
        ? (lv.publicDays > 0
          ? `${lv.publicDays} يوم حضور × ${formatLeaveDays(Number(state.config?.publicHolidayRate ?? 1.5))} = مستحق ${formatLeaveDays(lv.publicEarnedDays)} يوم\nمستخدم ${formatLeaveDays(lv.publicUsed)} يوم\nمتبقي ${formatLeaveDays(lv.publicRemaining)} يوم\n${publicWorkedDates.join("، ")}`
          : `لا يوجد دوام في عطل رسمية\nمستخدم ${formatLeaveDays(lv.publicUsed)} يوم\nمتبقي ${formatLeaveDays(lv.publicRemaining)} يوم`)
        : "غير متاح";
      const u = usedMap.get(id) || { AL: 0, SL: 0, UL: 0 };
      const matrixCounts = typeof window.getDailyShiftLeaveCounts === "function"
        ? window.getDailyShiftLeaveCounts(id, leaveMonth)
        : { AL: 0, SL: 0, UL: 0 };
      const usedAL = lv ? Math.max(numOr(lv.used, u.AL), matrixCounts.AL) : Math.max(u.AL, matrixCounts.AL);
      const usedSL = Math.max(numOr(u.SL, 0), numOr(lv?.sickUsed, 0), numOr(matrixCounts.SL, 0));
      const usedUL = Math.max(numOr(u.UL, 0), numOr(lv?.unpaidDaysUL, 0), numOr(matrixCounts.UL, 0));
      const remAL = lv ? numOr(lv.remaining, alBal - usedAL) : alBal - usedAL;
      const combinedRemaining = +((alBal + pubEarned - usedAL - pubUsed)).toFixed(3);
      return { id, code, name, dept, alBal, pubEarned, pubUsed, pubBal, publicDetail, total: alBal + pubEarned, combinedRemaining, usedAL, usedSL, usedUL, remAL };
    });
    const deptSel = document.getElementById("ls-dept");
    if (deptSel && !deptSel.dataset.pop) {
      const depts = [...new Set(rows.map(r => r.dept).filter(Boolean))];
      deptSel.innerHTML = '<option value="ALL">كل الأقسام</option>' + depts.map(d => '<option value="' + esc(d) + '">' + esc(d) + '</option>').join("");
      deptSel.dataset.pop = "1";
    }
    const q = String((document.getElementById("ls-search") && document.getElementById("ls-search").value) || "").trim().toLowerCase();
    const dep = deptSel ? deptSel.value : "ALL";
    const filtered = rows.filter(r => (dep === "ALL" || r.dept === dep) && (!q || r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q) || r.dept.toLowerCase().includes(q)));
    const expBtn = document.getElementById("ls-export-csv");
    if (expBtn && !expBtn.dataset.bound) {
      expBtn.dataset.bound = "1";
      expBtn.addEventListener("click", () => {
        const hdr = ["الرقم","الموظف","القسم","AL المستحق","Public المستحق","مجموع الرصيد المستحق","AL المستخدم","SL المستخدم","UL المستخدم","الرصيد المتبقي"];
        const totalRow = [
          "المجموع",
          "",
          "",
          filtered.reduce((s, r) => s + Number(r.alBal || 0), 0),
          filtered.reduce((s, r) => s + Number(r.pubEarned || 0), 0),
          filtered.reduce((s, r) => s + Number(r.total || 0), 0),
          filtered.reduce((s, r) => s + Number(r.usedAL || 0), 0),
          filtered.reduce((s, r) => s + Number(r.usedSL || 0), 0),
          filtered.reduce((s, r) => s + Number(r.usedUL || 0), 0),
          filtered.reduce((s, r) => s + Number(r.combinedRemaining || 0), 0)
        ];
        const csv = [hdr.join(",")]
          .concat(filtered.map(r => [r.code,r.name,r.dept,r.alBal,r.pubEarned,r.total,r.usedAL,r.usedSL,r.usedUL,r.combinedRemaining].map(v => '"' + String(v ?? "").replace(/"/g,'""') + '"').join(",")))
          .concat([totalRow.map(v => '"' + String(v ?? "").replace(/"/g,'""') + '"').join(",")])
          .join("\n");
        const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "leaves-balances-al-sl-ul.csv"; a.click();
      });
    }
    const sum = fn => filtered.reduce((s, r) => s + fn(r), 0);
    const kpis = document.getElementById("ls-kpis");
    if (kpis) {
      const cards = [
        ["AL المستحق",sum(r=>r.alBal),"leave-kpi-entitled"],
        ["Public المستحق",sum(r=>r.pubEarned),"leave-kpi-entitled"],
        ["مجموع الرصيد المستحق",sum(r=>r.total),"leave-kpi-total"],
        ["AL المستخدم",sum(r=>r.usedAL),"leave-kpi-used"],
        ["SL المستخدم",sum(r=>r.usedSL),"leave-kpi-sick-used"],
        ["UL المستخدم",sum(r=>r.usedUL),"leave-kpi-ul-used"],
        ["الرصيد المتبقي",sum(r=>r.combinedRemaining),"leave-kpi-remaining-balance"]
      ];
      kpis.className = "grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7";
      kpis.innerHTML = cards.map(([l,v,colorClass]) => '<div class="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 text-center"><div class="truncate text-[11px] text-slate-400" title="' + esc(l) + '">' + esc(l) + '</div><div class="num mt-1 text-lg font-extrabold ' + colorClass + '">' + formatLeaveDays(v) + '</div></div>').join("");
    }
    const tb = document.getElementById("ls-tbody");
    if (tb) {
      tb.innerHTML = filtered.map(r => {
        const detailId = `public-detail-${String(r.code).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
        return '<tr class="hover:bg-slate-100 dark:hover:bg-slate-800/40">' +
          '<td class="num px-3 py-2 font-mono">' + esc(r.code) + '</td>' +
          '<td class="px-3 py-2 font-bold">' + esc(r.name) + '</td>' +
          '<td class="px-3 py-2">' + esc(r.dept) + '</td>' +
          '<td class="num px-3 py-2 text-center align-middle leave-kpi-entitled">' + formatLeaveDays(r.alBal) + '</td>' +
          '<td class="num px-3 py-2 text-center align-middle leave-kpi-entitled">' + formatLeaveDays(r.pubEarned) + '</td>' +
          '<td class="num px-3 py-2 text-center align-middle font-extrabold leave-kpi-total">' + formatLeaveDays(r.total) + '</td>' +
          '<td class="num px-3 py-2 text-center align-middle leave-kpi-used">' + formatLeaveDays(r.usedAL) + '</td>' +
          '<td class="num px-3 py-2 text-center align-middle leave-kpi-sick-used">' + formatLeaveDays(r.usedSL) + '</td>' +
          '<td class="num px-3 py-2 text-center align-middle leave-kpi-ul-used">' + formatLeaveDays(r.usedUL) + '</td>' +
          '<td class="num px-3 py-2 text-center align-middle font-extrabold leave-kpi-remaining-balance">' + formatLeaveDays(r.combinedRemaining) + '</td>' +
          '<td class="px-3 py-2 text-center"><button type="button" data-employee-leave-detail="' + esc(r.id) + '" class="rounded-lg border border-indigo-200 dark:border-indigo-800 px-2.5 py-1 text-[10px] font-bold text-indigo-600 dark:text-indigo-300">تفاصيل</button></td>' +
          '</tr>';
      }).join("");
      if (!tb.dataset.publicDetailBound) {
        tb.dataset.publicDetailBound = "1";
        tb.addEventListener("click", (event) => {
          const button = event.target.closest("[data-employee-leave-detail]");
          if (!button) return;
          event.preventDefault();
          openEmployeeLeaveDetail(button.getAttribute("data-employee-leave-detail"));
        });
      }
    }
  }
  function openEmployeeLeaveDetail(employeeId) {
    const emp = (typeof state !== "undefined" && Array.isArray(state.employees))
      ? state.employees.find(e => String(e.id) === String(employeeId))
      : null;
    if (!emp) return;
    const monthKey = document.getElementById("payroll-month")?.value || "2026-12";
    const lv = typeof computeLeaveEntitlement === "function"
      ? computeLeaveEntitlement(emp, monthKey)
      : null;
    const approvedForEmployee = (typeof state !== "undefined" && Array.isArray(state.leaves))
      ? state.leaves.filter(l =>
          String(l.empId) === String(emp.id)
          && l.status === "موافق عليه"
          && (!l.date || String(l.date).startsWith(monthKey))
        )
      : [];
    const approvedUsedByType = { AL: 0, SL: 0, UL: 0 };
    approvedForEmployee.forEach(l => {
      const type = normalizeLeaveType(l.type);
      if (type === "AL") approvedUsedByType.AL += Number(l.days || 0);
      if (type === "SL") approvedUsedByType.SL += Number(l.days || 0);
      if (type === "UL") approvedUsedByType.UL += Number(l.days || 0);
    });
    const matrixCounts = typeof window.getDailyShiftLeaveCounts === "function"
      ? window.getDailyShiftLeaveCounts(emp.id, monthKey)
      : { AL: 0, SL: 0, UL: 0 };
    const alEntitled = Number(lv?.accrued || 0);
    const publicEntitled = Number(lv?.publicEarnedDays || 0);
    const alUsed = Math.max(Number(lv?.used || 0), approvedUsedByType.AL, Number(matrixCounts.AL || 0));
    const alRemaining = +(Math.max(0, alEntitled - alUsed)).toFixed(3);
    const sickUsed = Math.max(Number(lv?.sickUsed || 0), approvedUsedByType.SL, Number(matrixCounts.SL || 0));
    const sickRemaining = +(Math.max(0, Number(lv?.sickQuota || 14) - sickUsed)).toFixed(3);
    const ulUsed = Math.max(Number(lv?.unpaidDaysUL || 0), approvedUsedByType.UL, Number(matrixCounts.UL || 0));
    const publicUsed = Number(lv?.publicUsed || 0);
    const publicRemaining = +(Math.max(0, publicEntitled - publicUsed)).toFixed(3);
    const totalEntitled = +(alEntitled + publicEntitled).toFixed(3);
    const totalRemaining = +(Math.max(0, totalEntitled - alUsed - publicUsed)).toFixed(3);
    const approvedRequests = (typeof state !== "undefined" && Array.isArray(state.leaves))
      ? state.leaves
          .filter(l => String(l.empId) === String(emp.id)
            && l.status === "موافق عليه"
            && normalizeLeaveType(l.type) !== "Public"
            && normalizeLeaveType(l.type) !== "Overtime")
          .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
      : [];
    const approvedItems = approvedRequests.length
      ? approvedRequests.map(l => {
          const type = normalizeLeaveType ? normalizeLeaveType(l.type) : String(l.type || "");
          const name = type === "AL" ? "سنوية"
            : type === "SL" ? "مرضية"
            : type === "UL" ? "بدون راتب"
            : type === "Public" ? "عطلة رسمية"
            : type === "Overtime" ? "إضافي" : type;
          return `<div class="flex items-center justify-between gap-3 border-b border-slate-800 py-2"><div><div class="font-bold">${escapeHtml(name)}</div><div class="text-[10px] text-slate-400">التاريخ: <span class="date-ltr" dir="ltr">${escapeHtml(formatDateDisplay(l.date || "بدون تاريخ"))}</span> • معتمد</div></div><strong>${formatLeaveDays(l.days || l.hours || 0)} ${type === "Overtime" ? "ساعة" : "يوم"}</strong></div>`;
        }).join("")
      : '<div class="py-3 text-slate-400">لا توجد إجازات معتمدة لهذا الموظف.</div>';
    const publicWorkedDates = typeof getPublicHolidayWorkedDates === "function"
      ? getPublicHolidayWorkedDates(emp, monthKey)
      : [];
    const publicHolidayItems = publicWorkedDates.length
      ? publicWorkedDates.map(date => {
          const holiday = (state.publicHolidays || []).find(h =>
            String(typeof h === "string" ? h : h?.date || "").trim().slice(0, 10) === date
          );
          const name = typeof holiday === "string"
            ? "عطلة رسمية"
            : (holiday?.name || "عطلة رسمية");
          const earned = formatLeaveDays(Number(state.config?.publicHolidayRate ?? 1.5));
          return `<div class="flex items-center justify-between gap-3 border-b border-slate-800 py-2"><div><div class="font-bold">${escapeHtml(name)}</div><div class="text-[10px] text-slate-400 date-ltr" dir="ltr">${escapeHtml(formatDateDisplay(date))}</div></div><strong>+${earned} يوم Public</strong></div>`;
        }).join("")
      : '<div class="py-3 text-slate-400">لا توجد عطل رسمية حضرها الموظف في هذا الشهر.</div>';
    const ulRequests = (typeof state !== "undefined" && Array.isArray(state.leaves))
      ? state.leaves
          .filter(l => String(l.empId) === String(emp.id)
            && l.status === "موافق عليه"
            && normalizeLeaveType(l.type) === "UL"
            && (!monthKey || !l.date || String(l.date).startsWith(monthKey)))
          .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")))
      : [];
    const ulMatrixDates = [];
    if (monthKey && state.dailyShifts?.[monthKey]?.[emp.id]) {
      Object.entries(state.dailyShifts[monthKey][emp.id]).forEach(([day, code]) => {
        if (String(code).toUpperCase() === "UL") {
          ulMatrixDates.push(`${monthKey}-${String(day).padStart(2, "0")}`);
        }
      });
    }
    const ulDatesMap = new Map();
    ulRequests.forEach(l => {
      const date = String(l.date || "").trim();
      if (date) ulDatesMap.set(date, { date, days: Number(l.days || 1), reason: l.reason || "" });
    });
    ulMatrixDates.forEach(date => {
      if (!ulDatesMap.has(date)) ulDatesMap.set(date, { date, days: 1, reason: "" });
    });
    const ulItems = [...ulDatesMap.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(item =>
        `<div class="flex items-center justify-between gap-3 border-b border-slate-800 py-2"><div><div class="font-bold">بدون راتب</div><div class="text-[10px] text-slate-400">التاريخ: <span class="date-ltr" dir="ltr">${escapeHtml(formatDateDisplay(item.date))}</span>${item.reason ? " • " + escapeHtml(item.reason) : ""}</div></div><strong>${formatLeaveDays(item.days)} يوم UL</strong></div>`
      ).join("")
      || '<div class="py-3 text-slate-400">لا توجد تواريخ UL مسجلة لهذا الموظف في هذا الشهر.</div>';
    const publicDetail = lv
      ? `${lv.publicDays} يوم حضور في العطل الرسمية × ${formatLeaveDays(Number(state.config?.publicHolidayRate ?? 1.5))} = مستحق ${formatLeaveDays(lv.publicEarnedDays)} يوم\nمستخدم Public: ${formatLeaveDays(lv.publicUsed)} يوم\nمتبقي Public: ${formatLeaveDays(lv.publicRemaining)} يوم`
      : "لا يتوفر رصيد Public.";
    openPublicDetailModal(
      `${emp.name} (${emp.id})`,
      `رصيد AL مستحق: ${formatLeaveDays(lv?.accrued)} يوم\nمستخدم AL: ${formatLeaveDays(lv?.used)} يوم\nمتبقي AL: ${formatLeaveDays(lv?.remaining)} يوم\nرصيد المرضية المتبقي: ${formatLeaveDays(lv?.sickRemaining)} يوم\nرصيد UL المستخدم: ${formatLeaveDays(lv?.unpaidDaysUL || 0)} يوم\n\nPublic:\n${publicDetail}\n\nالطلبات المعتمدة:\n${approvedRequests.length ? '' : 'لا توجد إجازات معتمدة'}`
    );
    const content = document.getElementById("public-detail-modal-content");
    if (content) {
      content.innerHTML = `
        <div class="grid grid-cols-2 gap-2 text-xs">
          <div class="rounded-lg border border-indigo-700/60 bg-indigo-950/20 p-3">
            <div class="text-slate-400">المستحق AL</div>
            <strong class="text-lg leave-kpi-entitled">${formatLeaveDays(alEntitled)} يوم</strong>
          </div>
          <div class="rounded-lg border border-indigo-700/60 bg-indigo-950/20 p-3">
            <div class="text-slate-400">المستحق Public</div>
            <strong class="text-lg leave-kpi-entitled">${formatLeaveDays(publicEntitled)} يوم</strong>
          </div>
          <div class="rounded-lg border border-slate-800 p-2"><div class="text-slate-400">المستخدم AL</div><strong class="leave-kpi-used">${formatLeaveDays(alUsed)} يوم</strong></div>
          <div class="rounded-lg border border-slate-800 p-2"><div class="text-slate-400">المستخدم Public</div><strong class="leave-kpi-used">${formatLeaveDays(publicUsed)} يوم</strong></div>
          <div class="rounded-lg border border-slate-800 p-2"><div class="text-slate-400">المتبقي AL</div><strong class="leave-kpi-remaining">${formatLeaveDays(alRemaining)} يوم</strong></div>
          <div class="rounded-lg border border-slate-800 p-2"><div class="text-slate-400">المتبقي Public</div><strong class="leave-kpi-remaining">${formatLeaveDays(publicRemaining)} يوم</strong></div>
          <div class="col-span-2 rounded-lg border border-emerald-700/60 bg-emerald-950/20 p-3">
            <div class="text-slate-400">مجموع المستحقات</div>
            <strong class="text-lg leave-kpi-total">${formatLeaveDays(totalEntitled)} يوم</strong>
          </div>
          <div class="col-span-2 rounded-lg border border-emerald-500/60 bg-emerald-950/30 p-3">
            <div class="text-slate-400">الرصيد المتبقي</div>
            <strong class="text-lg leave-kpi-remaining-balance">${formatLeaveDays(totalRemaining)} يوم</strong>
          </div>
          <div class="rounded-lg border border-amber-700/60 bg-amber-950/20 p-2"><div class="text-slate-400">SL المستحق</div><strong class="leave-kpi-sick-used">${formatLeaveDays(lv?.sickQuota)} يوم</strong></div>
          <div class="rounded-lg border border-amber-700/60 bg-amber-950/20 p-2"><div class="text-slate-400">المتبقي من رصيد SL</div><strong class="leave-kpi-remaining">${formatLeaveDays(sickRemaining)} يوم</strong></div>
          <div class="col-span-2 rounded-lg border border-slate-800 p-2"><div class="text-slate-400">UL المستخدم</div><strong class="leave-kpi-ul-used">${formatLeaveDays(ulUsed)} يوم</strong></div>
        </div>
        <div class="mt-3 max-h-44 overflow-y-auto rounded-lg border border-slate-800 p-3">
          <div class="mb-1 font-bold text-indigo-300">تواريخ الإجازات التي أخذها الموظف</div>
          ${approvedItems}
        </div>
        <div class="mt-3 max-h-44 overflow-y-auto rounded-lg border border-slate-800 p-3">
          <div class="mb-1 font-bold text-emerald-300">تواريخ العطل الرسمية التي حضرها الموظف</div>
          ${publicHolidayItems}
        </div>
        <div class="mt-3 max-h-44 overflow-y-auto rounded-lg border border-slate-800 p-3">
          <div class="mb-1 font-bold text-rose-300">تواريخ UL للموظف</div>
          ${ulItems}
        </div>
      `;
    }
  }

  function openPublicDetailModal(employeeName, detailText) {
    let modal = document.getElementById("public-detail-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "public-detail-modal";
      modal.className = "fixed inset-0 z-[80] hidden items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm";
      modal.innerHTML = `
        <div id="public-detail-a4-sheet" class="w-full max-w-4xl rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl" role="dialog" aria-modal="true" dir="ltr">
          <div class="mb-4 flex items-center justify-between gap-3">
            <div>
              <div class="text-xs text-slate-400">تفصيل رصيد Public</div>
              <h3 id="public-detail-modal-name" class="mt-1 font-bold text-white"></h3>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" data-print-public-detail class="rounded-lg border border-emerald-700 px-2.5 py-1 text-sm text-emerald-300 hover:bg-emerald-950">طباعة</button>
              <button type="button" data-close-public-detail class="rounded-lg border border-slate-700 px-2.5 py-1 text-sm text-slate-300 hover:bg-slate-800">إغلاق</button>
            </div>
          </div>
          <div id="public-detail-modal-content" class="max-h-[70vh] overflow-y-auto whitespace-pre-line rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-sm leading-7 text-slate-200" style="width:min(210mm,100%);max-height:70vh;margin-inline:auto;"></div>
        </div>
      `;
      document.body.appendChild(modal);
    }
    document.getElementById("public-detail-modal-name").textContent = employeeName;
    document.getElementById("public-detail-modal-content").textContent = detailText;
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    const closeButton = modal.querySelector("[data-close-public-detail]");
    if (closeButton) closeButton.onclick = closePublicDetailModal;
    const printButton = modal.querySelector("[data-print-public-detail]");
    if (printButton) printButton.onclick = printPublicDetailModal;
    modal.onclick = (event) => {
      if (event.target === modal) closePublicDetailModal();
    };
  }

  function closePublicDetailModal() {
    const modal = document.getElementById("public-detail-modal");
    if (!modal) return;
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  function printPublicDetailModal() {
    const sheet = document.getElementById("public-detail-a4-sheet");
    if (!sheet) return;
    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) return showToast("يرجى السماح بالنوافذ المنبثقة للطباعة", false);
    const employeeName = escapeHtml(document.getElementById("public-detail-modal-name")?.textContent || "كشف أرصدة الإجازات");
    const contentHtml = document.getElementById("public-detail-modal-content")?.innerHTML || "";
    const printHtml = '<!DOCTYPE html><html lang="ar" dir="ltr"><head><meta charset="UTF-8"><title>كشف أرصدة الإجازات</title>' +
      '<style>@page{size:A4 portrait;margin:6mm}body{margin:0;color:#111827;background:#fff;font-family:Arial,Tahoma,sans-serif;font-size:9px}*{box-sizing:border-box}.sheet{width:198mm;max-height:285mm;margin:0 auto;padding:0}.a4-header{border-bottom:2px solid #1e293b;padding-bottom:4px;margin-bottom:5px}.a4-title{font-size:13px;font-weight:700}.a4-content{line-height:1.25}button{display:none}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:3px}.col-span-2{grid-column:span 2}.mt-3{margin-top:4px}.mb-1{margin-bottom:2px}.whitespace-pre-line{white-space:pre-line}.rounded-lg,.rounded-xl{border:1px solid #cbd5e1;border-radius:3px;padding:3px;margin:1px;break-inside:avoid}.overflow-y-auto,.max-h-44,.max-h-\\[70vh\\]{max-height:none!important;overflow:visible!important}.border-b{border-bottom:1px solid #cbd5e1}.py-2{padding-top:2px;padding-bottom:2px}.text-slate-400{color:#475569!important}.font-bold{font-weight:700}</style>' +
      '</head><body><div class="sheet"><div class="a4-header"><div class="a4-title">' + employeeName + '</div></div><div class="a4-content">' + contentHtml + '</div></div></body></html>';
    printWindow.document.write(printHtml);
    printWindow.document.close();
    printWindow.onload = () => {
      printWindow.focus();
      printWindow.print();
    };
    setTimeout(() => {
      if (!printWindow.closed) {
        printWindow.focus();
        printWindow.print();
      }
    }, 500);
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePublicDetailModal();
  });

  function runAll() {
    if (syncing) return;
    const st = getStateSafe(); if (!st || !Array.isArray(st.employees)) return;
    const leaveEmpSearch = document.getElementById("search-leave-emp");
    if (leaveEmpSearch) leaveEmpSearch.remove();
    for (const id of ["loan-emp", "leave-emp", "asset-emp"]) {
      const sel = document.getElementById(id);
      if (sel) syncSelect(sel, st.employees, false);
    }
    renderLeavesPanel(st);
  }
  document.addEventListener("DOMContentLoaded", () => setTimeout(runAll, 120));
  document.addEventListener("click", () => setTimeout(runAll, 160));
  setInterval(runAll, 2500);
  runAll();
})();

