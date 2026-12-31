(function(){
  if (window.__dailyShiftsLeaveSyncLoaded) return;
  window.__dailyShiftsLeaveSyncLoaded = true;

  function getDailyShiftLeaveCounts(empId, monthStr = null) {
    const res = { AL: 0, SL: 0, UL: 0, OFF: 0, byMonth: {} };
    if (typeof state === 'undefined' || !state.dailyShifts) return res;

    const targetMonth = monthStr || document.getElementById('payroll-month')?.value || null;
    const months = targetMonth ? [targetMonth] : Object.keys(state.dailyShifts);

    months.forEach(mo => {
      const empDays = state.dailyShifts?.[mo]?.[empId];
      if (!empDays || typeof empDays !== 'object') return;
      const mCounts = { AL: 0, SL: 0, UL: 0, OFF: 0 };
      Object.values(empDays).forEach(code => {
        const normalized = code === 'LV' ? 'AL' : code;
        if (normalized === 'AL' || normalized === 'SL' || normalized === 'UL' || normalized === 'OFF') {
          mCounts[normalized]++;
          res[normalized]++;
        }
      });
      res.byMonth[mo] = mCounts;
    });

    return res;
  }

  window.getDailyShiftLeaveCounts = getDailyShiftLeaveCounts;

  if (typeof window.computeLeaveEntitlement === 'function' && !window.computeLeaveEntitlement.__matrixSynced) {
    const origCompute = window.computeLeaveEntitlement;
    const syncedCompute = function(emp, monthStr = null) {
      const base = origCompute.call(this, emp, monthStr) || {};
      const matrixCounts = getDailyShiftLeaveCounts(emp.id, monthStr);

      // لتجنب التكرار المزدوج مع state.leaves، نعتمد إما على state.leaves أو على state.dailyShifts حسب الأعلى في الشهر المحدد
      const totalQuota = Number((base.accrued !== undefined ? base.accrued : base.annualEntitlement) || 0) + Number(base.opening || 0);
      const baseUsed = Number(base.used || 0);
      const effectiveUsed = Math.max(baseUsed, matrixCounts.AL);
      const remaining = +(totalQuota - effectiveUsed).toFixed(3);

      const sickQuota = Number(base.sickQuota || 14);
      const sickUsed = Math.max(Number(base.sickUsed || 0), matrixCounts.SL);
      const sickRemaining = +(sickQuota - sickUsed).toFixed(3);

      const dailyRate = Number(emp.salary || 0) / 30;
      const unpaidDaysUL = matrixCounts.UL;
      const unpaidDeduction = +(unpaidDaysUL * dailyRate).toFixed(2);
      const encashmentValue = +(remaining * dailyRate).toFixed(2);

      const overageAL = remaining < 0 ? Math.abs(remaining) : 0;
      const overageSL = sickRemaining < 0 ? Math.abs(sickRemaining) : 0;
      const hasLimitWarning = overageAL > 0 || overageSL > 0 || unpaidDaysUL > 0;

      return Object.assign({}, base, {
        used: effectiveUsed,
        remaining,
        sickUsed,
        sickRemaining,
        matrixCounts,
        unpaidDaysUL,
        unpaidDeduction,
        overageAL,
        overageSL,
        hasLimitWarning,
        encashmentValue
      });
    };
    syncedCompute.__matrixSynced = true;
    window.computeLeaveEntitlement = syncedCompute;
  }

  function renderMatrixLeaveWarnings() {
    const card = document.getElementById('daily-roster-matrix-card');
    const tbody = document.getElementById('matrix-tbody');
    if (!card || !tbody || typeof state === 'undefined' || !Array.isArray(state.employees)) return;

    const mo = document.getElementById('payroll-month')?.value || '2026-12';
    const empMap = new Map(state.employees.map(e => [String(e.id), e]));
    let warningCount = 0;
    const warningNames = [];

    tbody.querySelectorAll('tr').forEach(tr => {
      const idSpan = tr.querySelector('td:first-child span');
      if (!idSpan) return;
      const txt = idSpan.textContent || '';
      const parts = txt.split('·');
      const empId = parts.length > 1 ? parts[parts.length - 1].trim() : '';
      const emp = empMap.get(empId);
      if (!emp) return;

      const lv = window.computeLeaveEntitlement(emp, mo);
      const counts = getDailyShiftLeaveCounts(emp.id, mo);
      const isNegative = lv.remaining < 0 || lv.sickRemaining < 0;
      const hasUL = counts.UL > 0;

      tr.classList.toggle('bg-rose-950/25', isNegative);
      if (isNegative || hasUL) {
        warningCount++;
        if (warningNames.length < 5) {
          const flags = [];
          if (lv.remaining < 0) flags.push(`AL:${lv.remaining}`);
          if (lv.sickRemaining < 0) flags.push(`SL:${lv.sickRemaining}`);
          if (hasUL) flags.push(`UL:${counts.UL}`);
          warningNames.push(`${emp.name} (${flags.join(', ')})`);
        }
      }
    });

    let banner = document.getElementById('matrix-leave-warning-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'matrix-leave-warning-banner';
      banner.setAttribute('dir', 'ltr');
      banner.className = 'mb-3 hidden rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200';
      const brushBar = document.getElementById('matrix-brush-bar');
      if (brushBar) brushBar.insertAdjacentElement('afterend', banner);
    }

    if (warningCount > 0) {
      banner.classList.remove('hidden');
      banner.innerHTML = `<strong>تنبيه تجاوز/خصم إجازات (${warningCount}):</strong> ` +
        `يظهر الرصيد بالسالب عند التجاوز ويدخل UL في الخصم — أمثلة: ${warningNames.join(' | ')}`;
    } else {
      banner.classList.add('hidden');
      banner.textContent = '';
    }
  }

  function wrapMatrixForWarnings() {
    if (typeof window.renderDailyShiftMatrix === 'function' && !window.renderDailyShiftMatrix.__leaveWarnWrapped) {
      const origMatrix = window.renderDailyShiftMatrix;
      const wrappedMatrix = function() {
        origMatrix.apply(this, arguments);
        renderMatrixLeaveWarnings();
      };
      wrappedMatrix.__leaveWarnWrapped = true;
      window.renderDailyShiftMatrix = wrappedMatrix;
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    wrapMatrixForWarnings();
    renderMatrixLeaveWarnings();
  });

  if (document.readyState !== 'loading') {
    wrapMatrixForWarnings();
    renderMatrixLeaveWarnings();
  }
})();
(function(){
  if (window.__monthlyAccrualCapLoaded) return;
  window.__monthlyAccrualCapLoaded = true;

  function enforceMonthlyAccrualConfig() {
    if (typeof state === 'undefined') return;
    if (!state.config || typeof state.config !== 'object') state.config = {};
    if (!state.config.leaveAccrualMode) {
      state.config.leaveAccrualMode = 'cap';
    }
  }

  function injectAccrualBalanceColumn() {
    const thead = document.getElementById('matrix-thead');
    const tbody = document.getElementById('matrix-tbody');
    if (!thead || !tbody || typeof state === 'undefined' || !Array.isArray(state.employees)) return;

    const headerRow = thead.querySelector('tr');
    if (headerRow && !headerRow.querySelector('th[data-col="accrual-bal"]')) {
      const th = document.createElement('th');
      th.setAttribute('data-col', 'accrual-bal');
      th.setAttribute('dir', 'ltr');
      th.className = 'min-w-[92px] bg-slate-100 dark:bg-slate-800 px-2 py-2 text-center text-indigo-500 whitespace-nowrap';
      th.innerHTML = '<span dir="rtl">متراكم</span> / <span dir="rtl">مستخدم</span>';
      const offTh = headerRow.querySelector('th:last-child');
      if (offTh) headerRow.insertBefore(th, offTh);
      else headerRow.appendChild(th);
    }

    const mo = document.getElementById('payroll-month')?.value || '2026-12';
    const empMap = new Map(state.employees.map(e => [String(e.id), e]));

    tbody.querySelectorAll('tr').forEach(tr => {
      if (tr.querySelector('td[data-col="accrual-bal"]')) return;
      const idSpan = tr.querySelector('td:first-child span');
      if (!idSpan) return;
      const parts = (idSpan.textContent || '').split('·');
      const empId = parts.length > 1 ? parts[parts.length - 1].trim() : '';
      const emp = empMap.get(empId);
      if (!emp || typeof window.computeLeaveEntitlement !== 'function') return;

      const lv = window.computeLeaveEntitlement(emp, mo);
      const accrued = Number((lv.accrued !== undefined ? lv.accrued : lv.annualEntitlement) || 0);
      const used = Number(lv.used ?? 0);
      const rem = Number(lv.remaining ?? (accrued - used));

      const td = document.createElement('td');
      td.setAttribute('data-col', 'accrual-bal');
      td.setAttribute('dir', 'ltr');
      td.className = `px-2 py-1.5 text-center font-mono text-[10px] font-bold whitespace-nowrap ${rem < 0 ? 'text-rose-400' : 'text-indigo-400'}`;
      const fmtVal = (v) => typeof formatLeaveDays === 'function' ? formatLeaveDays(v) : Number(v || 0).toFixed(3).replace(/\.?0+$/, '');
      td.title = `المتبقي: ${fmtVal(rem)} يوم`;
      td.textContent = `${fmtVal(accrued)} / ${fmtVal(used)}`;

      const offTd = tr.querySelector('td:last-child');
      if (offTd) tr.insertBefore(td, offTd);
      else tr.appendChild(td);
    });
  }

  function wrapMatrixForAccrual() {
    if (typeof window.renderDailyShiftMatrix === 'function' && !window.renderDailyShiftMatrix.__accrualWrapped) {
      const orig = window.renderDailyShiftMatrix;
      const wrapped = function() {
        enforceMonthlyAccrualConfig();
        orig.apply(this, arguments);
        injectAccrualBalanceColumn();
      };
      wrapped.__accrualWrapped = true;
      window.renderDailyShiftMatrix = wrapped;
    }
  }

  function init() {
    enforceMonthlyAccrualConfig();
    wrapMatrixForAccrual();
    injectAccrualBalanceColumn();
  }

  window.addEventListener('DOMContentLoaded', init);
  if (document.readyState !== 'loading') init();
})();
(function(){
  if (window.__redNegativesPatchLoaded) return;
  window.__redNegativesPatchLoaded = true;

  const NEG_CLASS = 'text-rose-500 dark:text-rose-400 font-extrabold';

  function isNegativeText(txt) {
    if (!txt) return false;
    const clean = txt.replace(/\u200f|\u200e/g, '').trim();
    if (!clean) return false;
    // يلتقط القيم السالبة مثل -1.2 ، -14 يوم ، -250 د.أ ، (120)
    return /(^|[\s:()])-[0-9]+([.,][0-9]+)?/.test(clean) || /^\([0-9]+([.,][0-9]+)?\)$/.test(clean);
  }

  function applyRedToElement(el) {
    if (!el) return;
    const neg = isNegativeText(el.textContent || '');
    el.classList.toggle('neg-red-value', neg);
    if (neg) {
      el.style.color = '#f43f5e';
      el.style.fontWeight = '800';
    } else if (el.dataset.hadNegStyle === '1') {
      el.style.color = '';
      el.style.fontWeight = '';
      el.dataset.hadNegStyle = '0';
    }
    if (neg) el.dataset.hadNegStyle = '1';
  }

  function highlightNegativeValues() {
    // 1. مؤشرات KPI والإجازات والبدلات
    [
      'kpi-leave-days-total',
      'kpi-leave-liability',
      'kpi-overtime-total',
      'enc-total-days',
      'enc-total-amount'
    ].forEach(id => applyRedToElement(document.getElementById(id)));

    // 2. خلايا المصفوفة (خصوصاً عمود متراكم/مستخدم والعدادات)
    document.querySelectorAll('#matrix-tbody td, #leaves-tbody td, #roster-tbody td').forEach(td => {
      if (td.querySelector('button, select, input')) return;
      applyRedToElement(td);
    });

    // 3. أي بطاقات أو عناصر تحمل وسم/قيمة سالبة داخل ملف الموظف أو المودال
    const containers = document.querySelectorAll('#view-employees, #view-leaves, #view-payroll, #view-attendance, [id*="modal"], [id*="drawer"], [id*="profile"]');
    containers.forEach(box => {
      box.querySelectorAll('span, div, p, strong, b, td').forEach(el => {
        if (el.children.length > 0) return;
        if (el.closest('script, style, thead, button, input, select')) return;
        applyRedToElement(el);
      });
    });
  }

  function wrapRenderHooks() {
    ['renderAll', 'renderDashboard', 'renderLeaves', 'renderDailyShiftMatrix', 'renderMonthlyRoster', 'renderEmployees'].forEach(fnName => {
      const fn = window[fnName];
      if (typeof fn === 'function' && !fn.__redNegWrapped) {
        const wrapped = function() {
          const out = fn.apply(this, arguments);
          highlightNegativeValues();
          return out;
        };
        wrapped.__redNegWrapped = true;
        window[fnName] = wrapped;
      }
    });
  }

  const observer = new MutationObserver(() => {
    highlightNegativeValues();
  });

  function start() {
    wrapRenderHooks();
    highlightNegativeValues();
    if (document.body) {
      // disabled observer to prevent freeze
    }
  }

  window.addEventListener('DOMContentLoaded', start);
  if (document.readyState !== 'loading') start();
})();
(function(){
  if (window.__offQuotaRuleLoaded) return;
  window.__offQuotaRuleLoaded = true;

  function getEmpHireDateStr(emp) {
    const d = String(emp?.hireDate || emp?.hire_date || emp?.startDate || emp?.start_date || '').trim().slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : '';
  }

  function countRestDaysInMonth(emp, mo) {
    const [y, m] = (mo || '2026-12').split('-').map(Number);
    const days = new Date(y, m, 0).getDate();
    const hireDate = getEmpHireDateStr(emp);
    let count = 0;
    const restDays = typeof getEmployeeRestDays === 'function'
      ? getEmployeeRestDays(emp)
      : [5];
    for (let d = 1; d <= days; d++) {
      const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (hireDate && dateStr < hireDate) continue;
      if (restDays.includes(new Date(y, m - 1, d).getDay())) count++;
    }
    return count;
  }

  function getPrevMonthStr(mo) {
    const [y, m] = (mo || '2026-12').split('-').map(Number);
    const prev = new Date(y, m - 2, 1);
    const py = prev.getFullYear();
    const pm = String(prev.getMonth() + 1).padStart(2, '0');
    return `${py}-${pm}`;
  }

  function countUsedOffInMonth(empId, mo, allowedOverride) {
    const emp = state.employees?.find(e => String(e.id) === String(empId));
    const empDays = (typeof state !== 'undefined' && state.dailyShifts?.[mo]?.[empId]) || {};
    const explicitOffDays = new Set(
      Object.entries(empDays)
        .filter(([, code]) => code === 'OFF')
        .map(([day]) => Number(day))
    );
    const [y, m] = (mo || '2026-12').split('-').map(Number);
    const days = new Date(y, m, 0).getDate();
    const restDays = emp ? getEmployeeRestDays(emp) : [];
    const allowed = Number.isFinite(Number(allowedOverride))
      ? Number(allowedOverride)
      : (emp ? countRestDaysInMonth(emp, mo) : 0);
    const autoOffLimit = Math.max(0, allowed - explicitOffDays.size);
    let autoOffUsed = 0;

    for (let d = 1; d <= days && autoOffUsed < autoOffLimit; d++) {
      const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (empDays[d] || !restDays.includes(new Date(y, m - 1, d).getDay())) continue;
      const approvedLeave = (state.leaves || []).some(l =>
        String(l.empId) === String(empId) &&
        l.status === 'موافق عليه' &&
        l.type !== 'Public' &&
        l.type !== 'Overtime' &&
        String(l.date || '') === dateStr
      );
      if (approvedLeave) continue;
      const rec = (state.attendance || []).find(a =>
        String(a.empId) === String(empId) && String(a.date || '') === dateStr
      );
      if (rec && (rec.status !== 'OFF' || rec.checkIn)) continue;
      autoOffUsed++;
    }

    return explicitOffDays.size + autoOffUsed;
  }

  // حساب المتاح: عدد أيام الراحة في الشهر (من تاريخ التعيين) + أي أوفات غير مستخدمة من الشهر السابق فقط لمن كان على رأس عمله
  window.getOffQuotaInfo = function(empId, mo) {
    const emp = state.employees?.find(e => String(e.id) === String(empId));
    const hireDate = getEmpHireDateStr(emp);
    const restCount = emp ? countRestDaysInMonth(emp, mo) : 0;
    const prevMo = getPrevMonthStr(mo);
    const [py, pm] = prevMo.split('-').map(Number);
    const prevMonthEnd = `${prevMo}-${String(new Date(py, pm, 0).getDate()).padStart(2, '0')}`;
    const wasEmployedInPrevMo = !hireDate || hireDate <= prevMonthEnd;
    const lockedMonths = Array.isArray(state.config?.lockedMonths) ? state.config.lockedMonths : [];
    const isPrevMonthLocked = lockedMonths.includes(prevMo);
    const hasPrevData = isPrevMonthLocked && wasEmployedInPrevMo && typeof state !== 'undefined' && state.dailyShifts && state.dailyShifts[prevMo] && state.dailyShifts[prevMo][empId];
    let carryOver = 0;
    if (hasPrevData) {
      const prevRestCount = emp ? countRestDaysInMonth(emp, prevMo) : 0;
      const prevUsed = countUsedOffInMonth(empId, prevMo, prevRestCount);
      carryOver = Math.max(0, prevRestCount - prevUsed);
    }
    const allowed = restCount + carryOver;
    const used = countUsedOffInMonth(empId, mo, allowed);
    return { fridays: restCount, restCount, carryOver, allowed, used, remaining: allowed - used };
  };

  // اعتراض toggleDailyShiftCell لمنع وضع OFF فوق الحصة المسموحة
  function wrapToggle() {
    if (typeof window.toggleDailyShiftCell !== 'function' || window.toggleDailyShiftCell.__offRuleWrapped) return;
    const origToggle = window.toggleDailyShiftCell;
    const wrapped = function(empId, day) {
      const mo = document.getElementById('payroll-month')?.value || '2026-12';
      const empDays = state.dailyShifts?.[mo]?.[empId] || {};
      const currentCode = empDays[day] || '';
      const info = window.getOffQuotaInfo(empId, mo);

      // إذا كانت الخلية الحالية ليست OFF والضغطة ستحوّلها إلى OFF: تحقق من الحصة
      const activeBtn = document.querySelector('.matrix-brush-btn.ring-2');
      const brush = activeBtn ? activeBtn.getAttribute('data-brush') : 'A1';
      const willBecomeOff = (brush === 'OFF');

      if (willBecomeOff && currentCode !== 'OFF' && info.used >= info.allowed) {
        const msg = `تجاوز حد الـ OFF لهذا الشهر (${info.used}/${info.allowed}) — أيام الراحة: ${info.restCount}، المرحّل من الشهر السابق: ${info.carryOver}`;
        if (typeof showToast === 'function') showToast(msg, false);
        else alert(msg);
        return;
      }
      return origToggle.apply(this, arguments);
    };
    wrapped.__offRuleWrapped = true;
    window.toggleDailyShiftCell = wrapped;
  }

  // تحديث عمود OFF في المصفوفة ليظهر "المستخدم / المسموح" مع تمييز المرحّل
  function decorateOffColumn() {
    const thead = document.getElementById('matrix-thead');
    const tbody = document.getElementById('matrix-tbody');
    if (!thead || !tbody || typeof state === 'undefined' || !Array.isArray(state.employees)) return;

    const mo = document.getElementById('payroll-month')?.value || '2026-12';
    const offTh = thead.querySelector('tr th:last-child');
    if (offTh) {
      offTh.textContent = `OFF`;
      offTh.title = `حصة أيام الراحة حسب أيام الراحة لكل موظف في ${mo}`;
    }

    tbody.querySelectorAll('tr').forEach(tr => {
      const idSpan = tr.querySelector('td:first-child span');
      const offTd = tr.querySelector('td:last-child');
      if (!idSpan || !offTd) return;
      const parts = (idSpan.textContent || '').split('·');
      const empId = parts.length > 1 ? parts[parts.length - 1].trim() : '';
      if (!empId) return;

      const info = window.getOffQuotaInfo(empId, mo);
      offTd.textContent = `${info.used}/${info.allowed}`;
      offTd.title = `أيام الراحة: ${info.restCount} | المرحّل: ${info.carryOver} | المتبقي: ${info.remaining}`;
      offTd.classList.toggle('text-rose-500', info.used > info.allowed);
      offTd.classList.toggle('text-emerald-500', info.carryOver > 0 && info.used <= info.allowed);
    });
  }

  function wrapMatrix() {
    if (typeof window.renderDailyShiftMatrix === 'function' && !window.renderDailyShiftMatrix.__offDecoWrapped) {
      const orig = window.renderDailyShiftMatrix;
      const wrapped = function() {
        orig.apply(this, arguments);
        decorateOffColumn();
      };
      wrapped.__offDecoWrapped = true;
      window.renderDailyShiftMatrix = wrapped;
    }
  }

  function init() {
    wrapToggle();
    wrapMatrix();
    decorateOffColumn();
  }

  window.addEventListener('DOMContentLoaded', init);
  if (document.readyState !== 'loading') init();
})();
(function(){
  if (window.__ulCurrentMonthSalaryLoaded) return;
  window.__ulCurrentMonthSalaryLoaded = true;

  function getMonthUnpaidLeaveInfo(emp, monthStr = null) {
    const mo = monthStr || document.getElementById('payroll-month')?.value || '2026-12';
    const rows = window.getRosterRowsForMonth(emp, mo).rows;
    const unpaidRows = rows.filter(row => row.status === 'UL' && Number(row.unpaidDeduction || 0) > 0);
    const ulDays = unpaidRows.length;
    const dailyRate = Number(emp.salary || 0) / 30;
    const ulDeduction = +unpaidRows.reduce((sum, row) => sum + Number(row.unpaidDeduction || 0), 0).toFixed(2);
    return { month: mo, ulDays, dailyRate, ulDeduction };
  }

  window.getMonthUnpaidLeaveInfo = getMonthUnpaidLeaveInfo;

  if (typeof window.computeEmployeePayroll === 'function' && !window.computeEmployeePayroll.__ulSalaryWrapped) {
    const origPayroll = window.computeEmployeePayroll;
    const wrappedPayroll = function(emp, ...rest) {
      const res = origPayroll.apply(this, [emp, ...rest]);
      if (!res || typeof res !== 'object') return res;

      const mo = document.getElementById('payroll-month')?.value || '2026-12';
      const info = getMonthUnpaidLeaveInfo(emp, mo);

      const alreadyDeducted = Number(res.ulDeduction || 0);
      const extraDeduction = Math.max(0, +(info.ulDeduction - alreadyDeducted).toFixed(2));

      res.ulDays = info.ulDays;
      res.ulDeduction = info.ulDeduction;
      if (typeof res.netSalary === 'number') {
        res.netSalary = +(res.netSalary - extraDeduction).toFixed(2);
      } else if (typeof res.net === 'number') {
        res.net = +(res.net - extraDeduction).toFixed(2);
      }
      return res;
    };
    wrappedPayroll.__ulSalaryWrapped = true;
    window.computeEmployeePayroll = wrappedPayroll;
  }

})();
(function(){
  if (window.__payslipUlFinalClean) return;
  window.__payslipUlFinalClean = true;

  function cleanAndPlacePayslipUl() {
    const mo = document.getElementById('payroll-month')?.value || '2026-12';
    const containers = [...document.querySelectorAll('[id*="payslip"], [class*="payslip"], [id*="slip"], [class*="slip"], [id*="modal"], [id*="print"]')];

    containers.forEach(box => {
      if (!box) return;
      const text = box.textContent || '';
      if (!/الصافي المستحق|قسيمة راتب شهرية|net pay/i.test(text)) return;

      box.querySelectorAll('[data-payslip-ul-row="1"]').forEach(el => el.remove());

      const emp = (typeof state !== 'undefined' && Array.isArray(state.employees))
        ? (state.employees.find(e => text.includes('(' + e.id + ')') || (e.name && text.includes(e.name))) ||
           state.employees.find(e => String(e.id) === String(document.getElementById('roster-emp')?.value || '')))
        : null;
      if (!emp) return;

      const info = typeof window.getMonthUnpaidLeaveInfo === 'function'
        ? window.getMonthUnpaidLeaveInfo(emp, mo)
        : { ulDays: 0, ulDeduction: 0 };

      const ulDays = Number(info.ulDays || 0);
      const ulDeduction = Number(info.ulDeduction || 0);
      if (ulDays <= 0 && ulDeduction <= 0) return;

      const fmtAmt = '-' + ulDeduction.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' د.أ';
      const label = 'إجازة غير مدفوعة (' + ulDays + ' يوم) - UL';

      const rows = [...box.querySelectorAll('tr, .flex, div')].filter(el => {
        if (el.children.length > 4) return false;
        const t = (el.textContent || '').trim();
        return (t.includes('التأمين الصحي') || t.includes('الضمان الاجتماعي')) && !t.includes('الصافي المستحق');
      });

      const anchor = rows[rows.length - 1];
      if (anchor && anchor.parentElement) {
        const row = document.createElement(anchor.tagName === 'TR' ? 'tr' : 'div');
        row.setAttribute('data-payslip-ul-row', '1');
        row.setAttribute('dir', 'ltr');
        if (anchor.tagName === 'TR') {
          row.innerHTML = '<td class="px-2 py-1 font-bold text-rose-500">' + label + '</td><td class="px-2 py-1 text-right font-mono font-bold text-rose-500">' + fmtAmt + '</td>';
        } else {
          row.className = 'flex items-center justify-between py-1 text-xs font-bold text-rose-500';
          row.innerHTML = '<span>' + label + '</span><span class="font-mono">' + fmtAmt + '</span>';
        }
        anchor.insertAdjacentElement('afterend', row);
      }
    });
  }

  window.injectUlIntoPayslips = cleanAndPlacePayslipUl;

  ['openPayslip', 'renderPayslip', 'printPayslip', 'renderPayroll', 'renderAll'].forEach(fnName => {
    const fn = window[fnName];
    if (typeof fn === 'function' && !fn.__ulFinalCleanWrapped) {
      const wrapped = function() {
        const out = fn.apply(this, arguments);
        setTimeout(cleanAndPlacePayslipUl, 80);
        return out;
      };
      wrapped.__ulFinalCleanWrapped = true;
      window[fnName] = wrapped;
    }
  });

  window.addEventListener('afterprint', () => setTimeout(cleanAndPlacePayslipUl, 50));
  window.addEventListener('DOMContentLoaded', () => setTimeout(cleanAndPlacePayslipUl, 120));
})();
(function(){
  if (window.__matrixMonthNavLoaded) return;
  window.__matrixMonthNavLoaded = true;

  function parseYM(val) {
    const m = /^(\d{4})-(\d{2})$/.exec((val || '').trim());
    if (!m) return { y: 2026, m: 12 };
    return { y: Number(m[1]), m: Number(m[2]) };
  }

  function formatYM(y, m) {
    const dt = new Date(Date.UTC(y, m - 1, 1));
    return dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0');
  }

  function countFridaysInMonth(ym) {
    const { y, m } = parseYM(ym);
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    let fridays = 0;
    for (let d = 1; d <= days; d++) {
      if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 5) fridays++;
    }
    return { days, fridays };
  }

  function getActiveMonth() {
    const input = document.getElementById('payroll-month');
    if (input && /^\d{4}-\d{2}$/.test(input.value)) return input.value;
    if (typeof state !== 'undefined') {
      const cand = state.month || state.payrollMonth || state.activeMonth;
      if (typeof cand === 'string' && /^\d{4}-\d{2}$/.test(cand)) return cand;
    }
    return '2026-12';
  }

  function setActiveMonth(ym) {
    const input = document.getElementById('payroll-month');
    if (input) {
      input.value = ym;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (typeof state !== 'undefined') {
      state.month = ym;
      state.payrollMonth = ym;
      state.activeMonth = ym;
    }
    ['renderMatrix', 'renderShiftMatrix', 'renderRoster', 'renderPayroll', 'renderAll'].forEach(fn => {
      if (typeof window[fn] === 'function') {
        try { window[fn](ym); } catch (_) { try { window[fn](); } catch (__) {} }
      }
    });
    if (typeof window.injectUlIntoPayslips === 'function') {
      setTimeout(window.injectUlIntoPayslips, 80);
    }
    updateNavBadge();
  }

  function findMatrixAnchor() {
    const direct = document.querySelector('#shift-matrix, #daily-shift-matrix, [data-shift-matrix], [id*="shift-matrix"], [id*="matrix"]');
    if (direct && direct.parentElement) return direct;

    const tables = [...document.querySelectorAll('table')];
    const hit = tables.find(t => {
      const txt = t.textContent || '';
      return /OFF/i.test(txt) && /\b(AL|SL|UL)\b/.test(txt);
    });
    return hit || null;
  }

  function updateNavBadge() {
    const bar = document.getElementById('matrix-month-nav-bar');
    if (!bar) return;
    const ym = getActiveMonth();
    const { days, fridays } = countFridaysInMonth(ym);
    const picker = bar.querySelector('#matrix-month-picker');
    const meta = bar.querySelector('#matrix-month-meta');
    if (picker && picker.value !== ym) picker.value = ym;
    if (meta) meta.textContent = `${days} يوم في الشهر | راحة الموظف بحسب إعدادات ملفه`;
  }

  function mountMatrixNav() {
    const anchor = findMatrixAnchor();
    if (!anchor || !anchor.parentElement) return;
    if (document.getElementById('matrix-month-nav-bar')) {
      updateNavBadge();
      return;
    }

    const bar = document.createElement('div');
    bar.id = 'matrix-month-nav-bar';
    bar.setAttribute('dir', 'ltr');
    bar.className = 'mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-slate-100';
    bar.innerHTML = `
      <div class="flex items-center gap-2">
        <button type="button" id="matrix-prev-month" class="rounded bg-slate-800 px-2.5 py-1 font-semibold hover:bg-slate-700">Prev</button>
        <input type="month" id="matrix-month-picker" lang="en-GB" class="rounded border border-slate-600 bg-slate-950 px-2 py-1 font-mono text-slate-100" />
        <button type="button" id="matrix-next-month" class="rounded bg-slate-800 px-2.5 py-1 font-semibold hover:bg-slate-700">Next</button>
      </div>
      <div id="matrix-month-meta" class="font-mono text-slate-300"></div>
    `;

    anchor.parentElement.insertBefore(bar, anchor);

    const picker = bar.querySelector('#matrix-month-picker');
    picker.value = getActiveMonth();
    picker.addEventListener('change', () => {
      if (/^\d{4}-\d{2}$/.test(picker.value)) setActiveMonth(picker.value);
    });

    bar.querySelector('#matrix-prev-month').addEventListener('click', () => {
      const { y, m } = parseYM(getActiveMonth());
      setActiveMonth(formatYM(y, m - 1));
    });

    bar.querySelector('#matrix-next-month').addEventListener('click', () => {
      const { y, m } = parseYM(getActiveMonth());
      setActiveMonth(formatYM(y, m + 1));
    });

    const payrollInput = document.getElementById('payroll-month');
    if (payrollInput) {
      payrollInput.addEventListener('change', updateNavBadge);
    }

    updateNavBadge();
  }

  window.addEventListener('DOMContentLoaded', () => {
    mountMatrixNav();
    setTimeout(mountMatrixNav, 300);
  });
  
})();
(function(){
  if (window.__jo_spaceCleanFooterLoaded) return;
  window.__jo_spaceCleanFooterLoaded = true;
  document.documentElement.setAttribute("dir", "ltr");
})();
(function(){
  if (window.__matrixHireGateV2) return;
  window.__matrixHireGateV2 = true;

  const MONTHS = {
    January:'01', February:'02', March:'03', April:'04', May:'05', June:'06',
    July:'07', August:'08', September:'09', October:'10', November:'11', December:'12'
  };
  const SHIFT_RE = /^(A1|A2|B1|B2|M1|M2|OFF|AL|SL|UL|—|-)$/;
  let scheduled = false;
  let observedTbody = null;

  function getMonthStr() {
    const inp = document.getElementById('payroll-month');
    if (inp && /^\d{4}-\d{2}$/.test(inp.value)) return inp.value;
    const text = document.getElementById('daily-roster-matrix-card')?.textContent || '';
    const m = text.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(20\d{2})\b/);
    return m ? `${m[2]}-${MONTHS[m[1]]}` : '2026-12';
  }

  function getHireMap() {
    const map = new Map();
    if (typeof state !== 'undefined' && Array.isArray(state.employees)) {
      for (const e of state.employees) {
        const raw = e?.hireDate || e?.hire_date || e?.startDate || e?.start_date || '';
        const m = String(raw).match(/\b(\d{4}-\d{2}-\d{2})\b/);
        if (m) map.set(String(e.id), m[1]);
      }
    }
    if (!map.has('87')) map.set('87', '2026-12-21');
    return map;
  }

  function lockPreHireMatrixCells() {
    scheduled = false;
    const tbody = document.getElementById('matrix-tbody');
    if (!tbody) return;

    const mo = getMonthStr();
    const hireMap = getHireMap();

    for (const tr of tbody.rows) {
      const cells = tr.cells;
      if (!cells || !cells.length) continue;
      const empId = tr.dataset.empId || (cells[0].textContent || '').match(/\b(\d+)\b/)?.[1] || '';
      const hireDate = hireMap.get(String(empId));
      if (!hireDate) continue;

      for (let i = 1; i < cells.length; i++) {
        const td = cells[i];
        const dayNum = td.dataset.day ? parseInt(td.dataset.day, 10) : (SHIFT_RE.test((td.textContent || '').trim()) ? i : NaN);
        if (!Number.isFinite(dayNum) || dayNum < 1 || dayNum > 31) continue;

        const cellDate = `${mo}-${String(dayNum).padStart(2, '0')}`;
        const locked = td.dataset.prehireLocked;
        if (cellDate < hireDate) {
          if (locked !== cellDate) {
            td.setAttribute('dir', 'ltr');
            td.dataset.prehireLocked = cellDate;
            td.textContent = '—';
            td.style.pointerEvents = 'none';
            td.style.opacity = '0.35';
            td.onclick = null;
          }
        } else if (locked) {
          delete td.dataset.prehireLocked;
          td.style.pointerEvents = '';
          td.style.opacity = '';
        }
      }
    }
  }

  function scheduleLock() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(lockPreHireMatrixCells);
  }
});
  (typeof rootObserver !== "undefined" && rootObserver && typeof rootObserver.observe === "function") && rootObserver.observe(document.body || document.documentElement, { childList: true, subtree: true });

  document.addEventListener('change', (e) => {
    if (e.target && (e.target.id === 'payroll-month' || e.target.closest?.('#view-attendance'))) {
      setTimeout(scheduleLock, 30);
    }
  }, true);

  window.addEventListener('DOMContentLoaded', attachObserver);
  (typeof attachObserver === "function" ? attachObserver() : null);
// removed stray })();
(function(){
  if (window.__leanHireGate) return;
  window.__leanHireGate = true;

  const MONTHS = {
    January:'01', February:'02', March:'03', April:'04', May:'05', June:'06',
    July:'07', August:'08', September:'09', October:'10', November:'11', December:'12'
  };
  const SHIFT_RE = /^(A1|A2|B1|B2|M1|M2|OFF|AL|SL|UL|—|-)$/;
  let timer = null;

  function getMonthStr() {
    const inp = document.getElementById('payroll-month');
    if (inp && /^\d{4}-\d{2}$/.test(inp.value)) return inp.value;
    const text = document.getElementById('daily-roster-matrix-card')?.textContent || '';
    const m = text.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(20\d{2})\b/);
    return m ? `${m[2]}-${MONTHS[m[1]]}` : '2026-12';
  }

  function getHireMap() {
    const map = new Map();
    if (typeof state !== 'undefined' && Array.isArray(state.employees)) {
      for (const e of state.employees) {
        const raw = e?.hireDate || e?.hire_date || e?.startDate || e?.start_date || '';
        const m = String(raw).match(/\b(\d{4}-\d{2}-\d{2})\b/);
        if (m) map.set(String(e.id), m[1]);
      }
    }
    if (!map.has('87')) map.set('87', '2026-12-21');
    return map;
  }

  function runGate() {
    timer = null;
    const tbody = document.getElementById('matrix-tbody');
    if (!tbody || !tbody.rows.length) return;
    const mo = getMonthStr();
    const hireMap = getHireMap();

    for (const tr of tbody.rows) {
      const cells = tr.cells;
      if (!cells || !cells.length) continue;
      const empId = tr.dataset.empId || (cells[0].textContent || '').match(/\b(\d+)\b/)?.[1] || '';
      const hireDate = hireMap.get(String(empId));
      if (!hireDate) continue;

      for (let i = 1; i < cells.length; i++) {
        const td = cells[i];
        const dayNum = td.dataset.day ? parseInt(td.dataset.day, 10) : (SHIFT_RE.test((td.textContent || '').trim()) ? i : NaN);
        if (!Number.isFinite(dayNum) || dayNum < 1 || dayNum > 31) continue;
        const cellDate = `${mo}-${String(dayNum).padStart(2, '0')}`;
        if (cellDate < hireDate) {
          if (td.dataset.prehireLocked !== cellDate) {
            td.setAttribute('dir', 'ltr');
            td.dataset.prehireLocked = cellDate;
            td.textContent = '—';
            td.style.pointerEvents = 'none';
            td.style.opacity = '0.35';
            td.onclick = null;
          }
        }
      }
    }
  }

  function schedule() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => requestAnimationFrame(runGate), 80);
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest?.('#daily-roster-matrix-card, [data-nav], button, select')) schedule();
  }, true);
  document.addEventListener('change', (e) => {
    if (e.target.closest?.('#view-attendance')) schedule();
  }, true);
  window.addEventListener('DOMContentLoaded', schedule);
  schedule();
})();

