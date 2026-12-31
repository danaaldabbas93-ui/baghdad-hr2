(function(){
  const EXPECTED_ROSTERS_KEY = 'jo_space_hr_expected_rosters_v1';
  const AR_DAYS = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  const OFF_CODES = new Set(['OFF','AL','SL']);

  function getExpectedRostersStore() {
    if (typeof state !== 'undefined' && state && state.expectedRosters && Object.keys(state.expectedRosters).length) {
      return state.expectedRosters;
    }
    try {
      const legacy = JSON.parse(localStorage.getItem(EXPECTED_ROSTERS_KEY) || '{}');
      if (typeof state !== 'undefined' && state) {
        state.expectedRosters = legacy;
        if (typeof saveState === 'function') saveState();
      }
      return legacy;
    } catch (_) {
      return {};
    }
  }

  function setExpectedRostersStore(data) {
    if (typeof state !== 'undefined' && state) {
      state.expectedRosters = data;
      if (typeof saveState === 'function') saveState();
    }
    try { localStorage.setItem(EXPECTED_ROSTERS_KEY, JSON.stringify(data)); } catch (_) {}
  }

  function parseRosterWorkbook(wb) {
    const rosters = getExpectedRostersStore();
    const impSheetName = wb.SheetNames.find(n => n.includes('استيراد') || n.toLowerCase().includes('import'));
    const rows = [];

    if (impSheetName) {
      const data = XLSX.utils.sheet_to_json(wb.Sheets[impSheetName], { defval: '' });
      data.forEach(r => {
        const empId = String(r['الرقم_الوظيفي'] || r['Emp_ID'] || '').trim();
        const code = String(r['رمز_الشفت'] || r['Shift_Code'] || '').trim().toUpperCase();
        const dateVal = String(r['بداية_الأسبوع'] || r['Week_Start'] || '').trim();
        const day = String(r['اليوم'] || r['Day'] || '').trim();
        const branch = String(r['الفرع'] || r['Branch'] || 'فرع').trim();
        if (!empId || !code) return;
        const meta = (typeof state !== 'undefined' && state.shifts?.[code]) || SHIFT_META[code] || { label: code, start: '', end: '', working: true };
        rows.push({ branch, date: dateVal, empId, name: r['اسم_الموظف'] || r['Employee_Name'] || '', day, code, ...meta });
      });
    } else {
      const ws = wb.Sheets[wb.SheetNames[0]];
      const grid = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
      const branch = (grid[1] && grid[1][1]) ? String(grid[1][1]) : 'فرع';
      const weekStart = (grid[1] && grid[1][4]) ? String(grid[1][4]) : '';
      const dayCols = [3,4,5,6,7,8,9];
      for (let r = 5; r < grid.length; r++) {
        const row = grid[r];
        if (!row) continue;
        const empId = String(row[0] || '').trim();
        if (!empId) continue;
        const name = String(row[1] || '').trim();
        dayCols.forEach((cIdx, dIdx) => {
          const code = String(row[cIdx] || '').trim().toUpperCase();
          if (!code) return;
          const meta = (typeof state !== 'undefined' && state.shifts?.[code]) || SHIFT_META[code] || { label: code, start: '', end: '', working: true };
          rows.push({ branch, date: weekStart + ' +' + dIdx + 'd', empId, name, day: 'Day ' + (dIdx + 1), code, ...meta });
        });
      }
    }

    rows.forEach(item => {
      const key = `${item.branch}__${item.date}`;
      if (!rosters[key]) rosters[key] = { branch: item.branch, date: item.date, entries: {} };
      rosters[key].entries[`${item.empId}__${item.day}`] = item;
    });
    setExpectedRostersStore(rosters);
    return rows;
  }

  function getExpectedEntry(empId, dateStr) {
    const rosters = getExpectedRostersStore();
    const normId = typeof normalizeEmployeeId === 'function' ? normalizeEmployeeId(empId) : String(empId);
    const dt = new Date(dateStr + 'T00:00:00');
    const dayAr = Number.isNaN(dt.getTime()) ? '' : AR_DAYS[dt.getDay()];
    for (const k of Object.keys(rosters)) {
      const entries = rosters[k]?.entries || {};
      if (entries[`${empId}__${dayAr}`]) return entries[`${empId}__${dayAr}`];
      if (normId && entries[`${normId}__${dayAr}`]) return entries[`${normId}__${dayAr}`];
      const found = Object.values(entries).find(e => {
        const eId = typeof normalizeEmployeeId === 'function' ? normalizeEmployeeId(e.empId) : String(e.empId);
        return (eId === normId || String(e.empId) === String(empId)) && String(e.date).startsWith(dateStr);
      });
      if (found) return found;
    }
    return null;
  }

  function renderZkReconciliation() {
    const tbody = document.getElementById('zk-reconciliation-tbody');
    if (!tbody || typeof state === 'undefined') return;
    const mo = document.getElementById('payroll-month')?.value || '2026-12';
    const empMap = Object.fromEntries((state.employees || []).map(e => [String(e.id), e]));
    const recs = (state.attendance || []).filter(a => String(a.date || '').startsWith(mo)).slice(0, 40);

    let matched = 0, offPunch = 0, unsched = 0;
    const rowsHtml = recs.map(a => {
      const emp = empMap[String(a.empId)];
      const exp = getExpectedEntry(a.empId, a.date);
      const expCode = exp?.code || emp?.shift || 'غير محدد';
      const isOff = OFF_CODES.has(String(expCode).toUpperCase());
      let flag = 'مطابق', cls = 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300';
      if (!exp) {
        unsched++;
        flag = 'بصمة بلا جدول';
        cls = 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300';
      } else if (isOff && a.checkIn) {
        offPunch++;
        flag = 'بصمة في OFF/إجازة';
        cls = 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300';
      } else {
        matched++;
      }
      return `<tr>
        <td class="px-3 py-2 font-mono date-ltr" dir="ltr">${escapeHtml(formatDateDisplay(a.date))}</td>
        <td class="px-3 py-2 font-bold">${escapeHtml(emp?.name || a.empId)}</td>
        <td class="px-3 py-2 font-bold text-indigo-600">${escapeHtml(expCode)}</td>
        <td class="px-3 py-2 font-mono whitespace-nowrap" dir="ltr">${escapeHtml(formatTime12h(a.checkIn))} / ${escapeHtml(formatTime12h(a.checkOut))}</td>
        <td class="px-3 py-2 text-rose-600 font-bold">${escapeHtml(String(a.deduction || 0))} د.أ</td>
        <td class="px-3 py-2"><span class="rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cls}">${flag}</span></td>
      </tr>`;
    }).join('');

    tbody.innerHTML = rowsHtml || '<tr><td colspan="6" class="px-3 py-4 text-center text-slate-400">لا توجد بصمات مسجلة لهذا الشهر</td></tr>';
    const mEl = document.getElementById('zk-match-count'); if (mEl) mEl.textContent = `مطابق: ${matched}`;
    const oEl = document.getElementById('zk-off-punch-count'); if (oEl) oEl.textContent = `بصمة في OFF/إجازة: ${offPunch}`;
    const uEl = document.getElementById('zk-unscheduled-count'); if (uEl) uEl.textContent = `بصمة بلا جدول: ${unsched}`;
  }

  // Wrap base importZkLogs once to reconcile against expected shifts
  const baseImportZkLogs = window.importZkLogs;
  window.importZkLogs = function() {
    if (typeof baseImportZkLogs === 'function') baseImportZkLogs();
    if (typeof state === 'undefined') return;
    const raw = (document.getElementById('zk-raw')?.value || '').trim();
    if (!raw) return;
    raw.split(/\r?\n/).forEach(line => {
      const p = line.split(/[,\t;]+/);
      if (p.length < 2) return;
      const m = p[1].match(/(\d{4}-\d{2}-\d{2})[T\s]+(\d{2}:\d{2})/);
      if (!m) return;
      const empId = typeof normalizeEmployeeId === 'function' ? normalizeEmployeeId(p[0].trim()) : p[0].trim();
      const emp = (state.employees || []).find(e => e.id === empId);
      if (!emp) return;
      const exp = getExpectedEntry(empId, m[1]);
      const rec = (state.attendance || []).find(a => a.empId === empId && a.date === m[1]);
      if (rec && exp) {
        rec.expectedShift = exp.code;
        if (OFF_CODES.has(String(exp.code).toUpperCase())) {
          rec.status = 'بصمة في OFF';
          rec.deduction = 0;
        } else if (exp.start && typeof computeLateDeductionForEntry === 'function') {
          const prevShift = emp.shift;
          emp.shift = exp.code;
          if (!state.shifts[exp.code]) state.shifts[exp.code] = { start: exp.start, end: exp.end || '17:00', grace: 0 };
          rec.deduction = rec.manualOverride ? Number(rec.deduction || 0) : computeLateDeductionForEntry(emp, m[2], m[1], rec);
          emp.shift = prevShift;
        }
      }
    });
    if (typeof saveState === 'function') saveState();
    renderZkReconciliation();
  };

  window.getExpectedShift = function(branch, dateStr, empId, dayLabel) {
    const rosters = getExpectedRostersStore();
    return rosters[`${branch}__${dateStr}`]?.entries?.[`${empId}__${dayLabel}`] || null;
  };

  function injectQuickRosterBar() {
    if (document.getElementById('branch-roster-importer-bar')) return;
    const bar = document.createElement('div');
    bar.id = 'branch-roster-importer-bar';
    bar.className = 'no-print fixed bottom-4 left-4 z-40 flex items-center gap-2.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs text-white shadow-xl border border-slate-700';
    bar.innerHTML = `
      <strong class="font-bold">جدول الفرع:</strong>
      <input type="file" id="rosterExcelInput" accept=".xlsx,.xls,.csv" class="max-w-[190px] text-[11px] text-slate-300" />
      <button type="button" id="rosterViewBtn" class="rounded-lg bg-indigo-600 px-2.5 py-1 font-bold text-white hover:bg-indigo-500">الجداول</button>
    `;
    document.body.appendChild(bar);

    document.getElementById('rosterExcelInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file || !window.XLSX) return;
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const rows = parseRosterWorkbook(wb);
      if (typeof appendAudit === 'function') appendAudit('استيراد جدول فرع سريع', `${file.name}: ${rows.length} قيد`);
      if (typeof showToast === 'function') showToast(`تم استيراد ${rows.length} سجل دوام متوقع`);
      renderZkReconciliation();
      e.target.value = '';
    });

    document.getElementById('rosterViewBtn').addEventListener('click', () => {
      const rosters = getExpectedRostersStore();
      const keys = Object.keys(rosters);
      if (!keys.length) {
        if (typeof showToast === 'function') showToast('لم يتم رفع أي ملف دوام للفروع بعد', false);
        return;
      }
      const summary = keys.map(k => `${rosters[k].branch} (${formatDateDisplay(rosters[k].date)}): ${Object.keys(rosters[k].entries || {}).length} قيد`).join('\\n');
      alert('الجداول المستوردة:\n' + summary);
    });
  }

  window.addEventListener('DOMContentLoaded', () => {
    injectQuickRosterBar();
    renderZkReconciliation();
    const mo = document.getElementById('payroll-month');
    if (mo) mo.addEventListener('change', renderZkReconciliation);
  });
})();

(function(){
  function ensureDashboardMetricIds() {
    const fallbackIds = ['kpi-ssc-pending','kpi-fixed-contracts','kpi-active-assets','dash-alerts-list'];
    const created = [];
    fallbackIds.forEach(id => {
      if (!document.getElementById(id)) {
        const el = document.createElement('span');
        el.id = id;
        el.className = 'hidden';
        document.body.appendChild(el);
        created.push(el);
      }
    });
    return created;
  }

  function recomputeLeaveAndOvertimeKpis() {
    if (typeof state === 'undefined' || !Array.isArray(state.employees)) return;
    let totalLeaveDays = 0;
    let totalEncashment = 0;
    let totalOvertime = 0;

    state.employees.forEach(emp => {
      if (typeof computeLeaveEntitlement === 'function') {
        const lv = computeLeaveEntitlement(emp);
        totalLeaveDays += Number(lv.remaining || 0);
        totalEncashment += Number(lv.encashmentValue || 0);
      }
      if (typeof computeApprovedOvertimePay === 'function') {
        totalOvertime += Number(computeApprovedOvertimePay(emp) || 0);
      }
    });

    const leaveDaysEl = document.getElementById('kpi-leave-days-total');
    const leaveLiabEl = document.getElementById('kpi-leave-liability');
    const otEl = document.getElementById('kpi-overtime-total');
    const encDaysEl = document.getElementById('enc-total-days');
    const encAmtEl = document.getElementById('enc-total-amount');

    if (leaveDaysEl) leaveDaysEl.textContent = `${totalLeaveDays.toFixed(0)} يوم`;
    if (leaveLiabEl) leaveLiabEl.textContent = `بدل تقديري: ${totalEncashment.toLocaleString('en-US',{maximumFractionDigits:0})} د.أ`;
    if (otEl) otEl.textContent = `${totalOvertime.toFixed(0)} د.أ`;
    if (encDaysEl) encDaysEl.textContent = `${totalLeaveDays.toFixed(1)} يوم`;
    if (encAmtEl) encAmtEl.textContent = `${totalEncashment.toLocaleString('en-US',{maximumFractionDigits:0})} د.أ`;
  }

  window.renderShiftLookup = function() {
    const tbody = document.getElementById('shift-lookup-tbody');
    const countEl = document.getElementById('shift-lookup-count');
    if (!tbody || typeof state === 'undefined') return;

    const q = (document.getElementById('shift-lookup-search')?.value || '').trim().toLowerCase();
    const dept = document.getElementById('shift-lookup-dept')?.value || 'ALL';
    const code = document.getElementById('shift-lookup-code')?.value || 'ALL';
    const mo = document.getElementById('payroll-month')?.value || '2026-12';

    const matches = (state.employees || []).filter(e => {
      const hay = `${e.id || ''} ${e.name || ''} ${e.role || ''} ${e.dept || ''} ${e.manager || ''}`.toLowerCase();
      return (!q || hay.includes(q)) &&
             (dept === 'ALL' || e.dept === dept) &&
             (code === 'ALL' || (e.shift || 'A1') === code);
    });

    if (countEl) countEl.textContent = `${matches.length} موظف`;

    tbody.innerHTML = matches.slice(0, 100).map(e => {
      const offQuota = typeof getMonthlyOffQuota === 'function' ? getMonthlyOffQuota(e, mo) : '—';
      return `
        <tr>
          <td class="px-3 py-2 font-bold">${escapeHtml(e.name)} <span class="font-mono text-slate-400">(${escapeHtml(e.id)})</span></td>
          <td class="px-3 py-2">${escapeHtml(e.dept)}</td>
          <td class="px-3 py-2">${escapeHtml(e.manager || '—')}</td>
          <td class="px-3 py-2">
            <select onchange="setEmployeeShiftInline('${escapeHtml(e.id)}', this.value)" class="rounded border dark:border-slate-700 dark:bg-slate-800 px-2 py-1 font-bold text-indigo-600">
              ${['A1','A2','B1','B2','M1','M2'].map(s => `<option value="${s}" ${(e.shift||'A1')===s?'selected':''}>${s}</option>`).join('')}
            </select>
          </td>
          <td class="px-3 py-2 font-mono">${offQuota}</td>
        </tr>
      `;
    }).join('') || '<tr><td colspan="5" class="px-3 py-4 text-center text-slate-400">لا توجد نتائج مطابقة</td></tr>';
  };

  function bindLiveEvents() {
    ['shift-lookup-search','shift-lookup-dept','shift-lookup-code'].forEach(id => {
      const el = document.getElementById(id);
      if (!el || el.dataset.boundShiftLookup) return;
      el.dataset.boundShiftLookup = '1';
      el.addEventListener('input', window.renderShiftLookup);
      el.addEventListener('change', window.renderShiftLookup);
    });

    const mo = document.getElementById('payroll-month');
    if (mo && !mo.dataset.boundDynamicDash) {
      mo.dataset.boundDynamicDash = '1';
      mo.addEventListener('change', () => {
        if (typeof renderAll === 'function') renderAll();
      });
    }
  }

  function wrapRenderers() {
    if (typeof window.renderDashboard === 'function' && !window.renderDashboard.__dynWrapped) {
      const origDash = window.renderDashboard;
      const wrappedDash = function() {
        const created = ensureDashboardMetricIds();
        try {
          origDash.apply(this, arguments);
        } finally {
          created.forEach(el => el.remove());
        }
        recomputeLeaveAndOvertimeKpis();
      };
      wrappedDash.__dynWrapped = true;
      window.renderDashboard = wrappedDash;
    }

    if (typeof window.renderAll === 'function' && !window.renderAll.__dynWrapped) {
      const origAll = window.renderAll;
      const wrappedAll = function() {
        origAll.apply(this, arguments);
        recomputeLeaveAndOvertimeKpis();
        window.renderShiftLookup();
        bindLiveEvents();
      };
      wrappedAll.__dynWrapped = true;
      window.renderAll = wrappedAll;
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    wrapRenderers();
    bindLiveEvents();
    recomputeLeaveAndOvertimeKpis();
    window.renderShiftLookup();
  });

  window.addEventListener('storage', (e) => {
    if (e.key === 'jo_space_hr_system_rbac_v11_ltr' && typeof state !== 'undefined') {
      try {
        const next = JSON.parse(e.newValue || 'null');
        if (next && Array.isArray(next.employees)) {
          state = Object.assign({}, state, next);
          if (typeof renderAll === 'function') renderAll();
        }
      } catch (_) {}
    }
  });
})();
(function(){
  window.selectEmployeeForRoster = function(empId) {
    const sel = document.getElementById('roster-emp');
    if (sel) {
      sel.value = String(empId);
      if (typeof renderMonthlyRoster === 'function') renderMonthlyRoster();
    }
    const rosterBox = document.getElementById('roster-tbody');
    if (rosterBox) {
      rosterBox.closest('div.rounded-2xl')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  function enhanceShiftLookup() {
    if (typeof window.renderShiftLookup !== 'function' || window.renderShiftLookup.__mergedRoster) return;
    const orig = window.renderShiftLookup;
    const wrapped = function() {
      orig.apply(this, arguments);
      const tbody = document.getElementById('shift-lookup-tbody');
      if (!tbody || typeof state === 'undefined') return;
      const curRosterEmp = document.getElementById('roster-emp')?.value || '';
      tbody.querySelectorAll('tr').forEach(tr => {
        const sel = tr.querySelector('select[onchange*="setEmployeeShiftInline"]');
        if (!sel) return;
        const m = sel.getAttribute('onchange')?.match(/'([^']+)'/);
        if (!m) return;
        const empId = m[1];
        tr.classList.add('cursor-pointer', 'hover:bg-indigo-50/50', 'dark:hover:bg-indigo-950/30');
        if (String(empId) === String(curRosterEmp)) {
          tr.classList.add('bg-indigo-50/60', 'dark:bg-indigo-950/40');
        }
        tr.addEventListener('click', (ev) => {
          if (ev.target.tagName === 'SELECT' || ev.target.tagName === 'OPTION' || ev.target.tagName === 'BUTTON') return;
          window.selectEmployeeForRoster(empId);
          window.renderShiftLookup();
        });
        if (!tr.querySelector('.btn-open-roster')) {
          const td = document.createElement('td');
          td.className = 'px-3 py-2 text-center';
          td.innerHTML = `<button type="button" onclick="selectEmployeeForRoster('${empId}'); renderShiftLookup();" class="btn-open-roster rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-500">عرض الكشف</button>`;
          tr.appendChild(td);
        }
      });
    };
    wrapped.__mergedRoster = true;
    window.renderShiftLookup = wrapped;
  }

  window.addEventListener('DOMContentLoaded', () => {
    enhanceShiftLookup();
    if (typeof window.renderShiftLookup === 'function') window.renderShiftLookup();
  });
})();

