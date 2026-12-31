(function(){
  function syncBranchFloating(){
    const candidates = Array.from(document.querySelectorAll("div, section, aside"));
    const activeTab = (document.querySelector(".nav-item.active, [data-tab].active, [aria-selected=\"true\"]")?.dataset?.tab || "").toLowerCase();
    const isBranchPage = activeTab.includes("branch") || /الفرع|الفروع/.test(document.title || "");
    for (const el of candidates) {
      if (el.id === "sidebar" || el.id === "login-screen") continue;
      const cs = getComputedStyle(el);
      const isFixedBottomLeft = (cs.position === "fixed" || cs.position === "sticky") && parseFloat(cs.bottom) <= 40 && parseFloat(cs.left) <= 260;
      if (!isFixedBottomLeft) continue;
      const txt = (el.textContent || "").trim();
      if (txt.includes("جدول الفرع") && txt.length < 300) {
        el.style.setProperty("display", isBranchPage ? "" : "none", "important");
      }
    }
  }
  document.addEventListener("DOMContentLoaded", syncBranchFloating);
  window.addEventListener("click", () => setTimeout(syncBranchFloating, 80));
  setInterval(syncBranchFloating, 1500);
})();
(function(){
  function cleanPayslipCurrency(){
    const targets = Array.from(document.querySelectorAll("#payslip-modal, #payslip-content, [id*=\"payslip\"], [class*=\"payslip\"], .modal, [role=\"dialog\"]"));
    for (const root of targets) {
      const txt = (root.textContent || "");
      if (!txt.includes("قسيمة راتب") && !root.id.includes("payslip")) continue;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        if (/دs*.s*أ/.test(n.nodeValue)) {
          n.nodeValue = n.nodeValue.replace(/دs*.s*أs*/g, "").replace(/s{2,}/g, " ").trim();
        }
      }
    }
  }
  document.addEventListener("click", () => { setTimeout(cleanPayslipCurrency, 30); setTimeout(cleanPayslipCurrency, 180); });
  window.addEventListener("beforeprint", cleanPayslipCurrency);
})();
(function(){
  function hideLeaveCensus(){
    const nodes = Array.from(document.querySelectorAll("div, section, article"));
    for (const el of nodes) {
      if (el.id === "app" || el.tagName === "BODY" || el.tagName === "MAIN") continue;
      const txt = (el.textContent || "").trim();
      if (txt.includes("حصر الإجازات") && txt.length < 180 && el.querySelector("select, button")) {
        const card = el.closest("div.rounded-2xl, div.rounded-xl, div[class*=\"border\"]") || el;
        card.style.setProperty("display", "none", "important");
      }
    }
  }
  document.addEventListener("DOMContentLoaded", hideLeaveCensus);
  window.addEventListener("click", () => setTimeout(hideLeaveCensus, 80));
  setInterval(hideLeaveCensus, 1500);
})();
(function () {
  function hideUlBanner() {
    const nodes = document.querySelectorAll("div, p, section, span");
    for (const el of nodes) {
      if (el.id === "app" || el.tagName === "BODY" || el.tagName === "MAIN" || el.tagName === "SCRIPT") continue;
      const txt = (el.textContent || "").trim();
      if (!txt || txt.length > 400) continue;
      if (
        txt.includes("تنبيه تجاوز/خصم إجازات") ||
        txt.includes("خصم UL") ||
        txt.includes("إجازة بدون راتب (مستبعدة من رصيد الإجازات)")
      ) {
        const target = el.closest(".rounded-xl, .rounded-2xl, [class*='border-rose'], [class*='bg-rose']") || el;
        if (target && target.id !== "app" && target.tagName !== "BODY" && target.tagName !== "MAIN") {
          target.style.setProperty("display", "none", "important");
        }
      }
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", hideUlBanner);
  } else {
    hideUlBanner();
  }
  setInterval(hideUlBanner, 900);
})();
(function(){
  function clearLoanDefaults(){
    const inputs = Array.from(document.querySelectorAll("input"));
    for (const el of inputs) {
      const id = (el.id || "").toLowerCase();
      const name = (el.name || "").toLowerCase();
      const ph = (el.placeholder || "").toLowerCase();
      const nearTxt = (el.closest("div, form, section")?.textContent || "");
      const isLoanAmount = (/loan|advance|salaf/.test(id + " " + name + " " + ph) || (nearTxt.includes("سلفة") && el.type === "number")) && !/installment|months|count|term|قسط|أشهر|اشهر/.test(id + " " + name);
      if (!isLoanAmount) continue;
      if (el.dataset.userEdited === "1") continue;
      if (el.value === "0" || el.getAttribute("value") === "0") {
        el.value = "";
        el.removeAttribute("value");
      }
    }
  }
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el && el.tagName === "INPUT") el.dataset.userEdited = "1";
  }, true);
  document.addEventListener("DOMContentLoaded", clearLoanDefaults);
  window.addEventListener("click", () => { setTimeout(clearLoanDefaults, 60); setTimeout(clearLoanDefaults, 220); });
})();
(function () {
  function syncWs() {
    const sel = document.getElementById("login-workstation");
    if (!sel) return;
    const defs = (typeof DEFAULT_WORKSTATIONS !== "undefined" && Array.isArray(DEFAULT_WORKSTATIONS) && DEFAULT_WORKSTATIONS.length)
      ? DEFAULT_WORKSTATIONS
      : [
          { id: "PC-HR-01", ip: "10.10.20.11", dept: "الموارد البشرية", active: true },
          { id: "PC-FO-01", ip: "10.10.20.21", dept: "الاستقبال والحجوزات", active: true },
          { id: "PC-FIN-01", ip: "10.10.20.22", dept: "المالية والمحاسبة", active: true }
        ];
    let list = defs;
    try {
      const raw = localStorage.getItem("jo_space_hr_system_rbac_v11_ltr");
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && Array.isArray(parsed.workstations) && parsed.workstations.length) {
        list = parsed.workstations;
      }
    } catch (_) {}
    if (sel.options.length === 0) {
      sel.innerHTML = list.map(w =>
        '<option value="' + w.id + '">' + w.id + (w.dept ? ' — ' + w.dept : '') + (w.ip ? ' (' + w.ip + ')' : '') + '</option>'
      ).join("");
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", syncWs);
  } else {
    syncWs();
  }
  setTimeout(syncWs, 250);
})();
(function () {
  if (typeof window.populateSelects !== "function") {
    window.populateSelects = function () {};
  }
  if (typeof window.renderDashboard !== "function") {
    window.renderDashboard = function () {};
  }
})();
(function () {
  function hideUlBanner() {
    document.querySelectorAll("div, section, p").forEach(el => {
      if (el.children.length <= 4 && /خصمs*UL|إجازة بدون راتب (مستبعدة من رصيد الإجازات)/.test(el.textContent || "")) {
        el.classList.add("hidden");
        el.style.display = "none";
      }
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", hideUlBanner);
  } else {
    hideUlBanner();
  }
  setInterval(hideUlBanner, 800);
})();
(function () {
  function getEmployees() {
    if (typeof state !== "undefined" && Array.isArray(state.employees) && state.employees.length) {
      return state.employees;
    }
    try {
      const raw = JSON.parse(localStorage.getItem("jo_space_hr_system_rbac_v11_ltr") || "{}");
      return Array.isArray(raw.employees) ? raw.employees : [];
    } catch (_) {
      return [];
    }
  }

  function patchRows(tbodyId, records) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody || !Array.isArray(records) || !records.length) return;
    const emps = getEmployees();
    const byId = new Map(emps.map(e => [String(e.id), e]));
    const rows = [...tbody.querySelectorAll("tr")];
    rows.forEach((tr, idx) => {
      const rec = records[idx];
      if (!rec) return;
      const empId = String(rec.empId ?? rec.employeeId ?? "");
      const emp = byId.get(empId);
      const name = emp?.name || emp?.fullName || rec.empName || rec.employeeName || "";
      if (!name) return;
      const cells = [...tr.children];
      if (!cells.length) return;
      // إذا كان العمود الأول أو الثاني فارغاً أو يساوي "—" أو يساوي الـ ID فقط
      const target = cells.find(td => {
        const t = (td.textContent || "").trim();
        return t === "" || t === "—" || t === "-" || t === empId || t === "#" + empId;
      });
      if (target) target.textContent = name;
    });
  }

  function syncAllNames() {
    let st = (typeof state !== "undefined" && state) ? state : null;
    if (!st) {
      try { st = JSON.parse(localStorage.getItem("jo_space_hr_system_rbac_v11_ltr") || "{}"); } catch (_) {}
    }
    if (!st) return;
    patchRows("leaves-tbody", st.leaves);
    patchRows("loan-requests-tbody", st.loanRequests);
    patchRows("loans-tbody", st.loans || st.loanRequests);
    patchRows("assets-tbody", st.assets);
  }

  document.addEventListener("click", () => setTimeout(syncAllNames, 120));
  setInterval(syncAllNames, 1200);
  syncAllNames();
})();

