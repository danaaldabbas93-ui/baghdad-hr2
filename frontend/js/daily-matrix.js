(function(){
  const SHIFT_COLORS = {
    A1: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200',
    A2: 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200',
    B1: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
    B2: 'bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-200',
    M1: 'bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200',
    M2: 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200',
    OFF: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
    AL: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/50 dark:text-cyan-200',
    SL: 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200',
    UL: 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200',
    Public: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200',
    'No Show': 'bg-red-600 text-white dark:bg-red-700 dark:text-white'
  };
  let activeBrush = 'A1';

  function getMonthInfo() {
    const mo = document.getElementById('payroll-month')?.value || '2026-12';
    const [y, m] = mo.split('-').map(Number);
    const days = new Date(y, m, 0).getDate();
    return { mo, y, m, days };
  }

  function ensureDailyStore(mo) {
    if (typeof state === 'undefined') return {};
    if (!state.dailyShifts) state.dailyShifts = {};
    if (!state.dailyShifts[mo]) state.dailyShifts[mo] = {};
    return state.dailyShifts[mo];
  }

  function saveDailyStore() {
    if (typeof saveState === 'function') {
      saveState();
    } else if (typeof state !== 'undefined') {
      try { localStorage.setItem('jo_space_hr_system_rbac_v11_ltr', JSON.stringify(state)); } catch (_) {}
    }
  }

  function populateDeptFilter() {
    const sel = document.getElementById('matrix-dept');
    if (!sel || typeof state === 'undefined') return;
    const prev = sel.value || 'ALL';
    const depts = [...new Set((state.employees || []).map(e => e.dept).filter(Boolean))].sort();
    sel.innerHTML = '<option value="ALL">كل الأقسام</option>' + depts.map(d => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
    if ([...sel.options].some(o => o.value === prev)) sel.value = prev;
  }

  function getRegisteredPublicHoliday(dateStr) {
    const ds = String(dateStr || '').trim().slice(0, 10);
    return (state.publicHolidays || []).find(h =>
      String(typeof h === 'string' ? h : h?.date || '').trim().slice(0, 10) === ds
    ) || null;
  }

  window.toggleDailyShiftCell = function(empId, day) {
    const { mo } = getMonthInfo();
    const store = ensureDailyStore(mo);
    const emp = (state.employees || []).find(e => String(e.id) === String(empId));
    if (!store[empId]) store[empId] = {};
    const next = activeBrush || 'A1';
    const cellDate = `${mo}-${String(day).padStart(2, '0')}`;
    if (next === 'Public' && !getRegisteredPublicHoliday(cellDate)) {
      const msg = `لا يمكن تعيين Public بتاريخ ${formatDateDisplay(cellDate)} — هذا اليوم غير مسجل ضمن العطل الرسمية في القطاع الخاص (Public)`;
      if (typeof showToast === 'function') showToast(msg, false);
      else alert(msg);
      return;
    }
    store[empId][day] = next;
    // Keep attendance record aligned when user updates a cell directly from the matrix
    if (Array.isArray(state.attendance)) {
      const attIdx = state.attendance.findIndex(a =>
        String(a.empId) === String(empId) && String(a.date || '') === cellDate
      );
      if (attIdx !== -1) {
        const rec = state.attendance[attIdx];
        if (rec.status === 'No Show' || rec.source === 'كشف' || rec.source === 'مصفوفة') {
          if (['OFF', 'AL', 'SL', 'UL', 'Public'].includes(next)) {
            state.attendance[attIdx] = {
              ...rec,
              shift: next,
              checkIn: rec.checkIn || '',
              checkOut: rec.checkOut || '',
              status: next,
              deduction: 0,
              source: 'مصفوفة'
            };
          } else {
            state.attendance.splice(attIdx, 1);
          }
        } else if ((rec.checkIn || rec.checkOut) && emp && !rec.manualOverride && typeof computeLateDeductionForEntry === 'function') {
          // Preserve real check-in/check-out punch times verbatim; only recalculate lateness/early departure vs the new shift
          state.attendance[attIdx] = {
            ...rec,
            deduction: computeLateDeductionForEntry(emp, rec.checkIn, cellDate, rec, rec.checkOut)
          };
        }
      }
    }
    saveDailyStore();
    window.renderDailyShiftMatrix();
    if (typeof renderMonthlyRoster === 'function') renderMonthlyRoster();
    if (typeof renderPayroll === 'function') renderPayroll();
    if (typeof renderLeaves === 'function') renderLeaves();
    if (typeof renderDashboard === 'function') renderDashboard();
  };

  window.renderDailyShiftMatrix = function() {
    const thead = document.getElementById('matrix-thead');
    const tbody = document.getElementById('matrix-tbody');
    const countEl = document.getElementById('matrix-count');
    if (!thead || !tbody || typeof state === 'undefined') return;

    populateDeptFilter();
    const { mo, y, m, days } = getMonthInfo();
    const store = ensureDailyStore(mo);
    const q = (document.getElementById('matrix-search')?.value || '').trim().toLowerCase();
    const dept = document.getElementById('matrix-dept')?.value || 'ALL';

    const emps = (state.employees || []).filter(e => {
      const hay = `${e.id || ''} ${e.name || ''} ${e.role || ''} ${e.dept || ''}`.toLowerCase();
      return (!q || hay.includes(q)) && (dept === 'ALL' || e.dept === dept);
    });

    if (countEl) countEl.textContent = `${emps.length} موظف`;

    let headHtml = '<tr><th class="sticky left-0 z-30 min-w-[170px] bg-slate-100 dark:bg-slate-800 px-3 py-2 border-r dark:border-slate-700">الموظف</th>';
    for (let d = 1; d <= days; d++) {
      const dStr = `${mo}-${String(d).padStart(2, '0')}`;
      const pubHol = getRegisteredPublicHoliday(dStr);
      if (pubHol) {
        const hName = typeof pubHol === 'string' ? 'عطلة رسمية' : (pubHol.name || 'عطلة رسمية');
        headHtml += `<th class="min-w-[34px] bg-indigo-100/80 dark:bg-indigo-950/70 px-1 py-2 text-center font-mono text-indigo-700 dark:text-indigo-300" title="Public: ${escapeHtml(hName)} (${dStr})">${d}</th>`;
      } else {
        headHtml += `<th class="min-w-[34px] px-1 py-2 text-center font-mono">${d}</th>`;
      }
    }
    headHtml += '<th class="min-w-[42px] bg-slate-100 dark:bg-slate-800 px-1 py-2 text-center text-cyan-600">AL</th><th class="min-w-[42px] bg-slate-100 dark:bg-slate-800 px-1 py-2 text-center text-orange-600">SL</th><th class="min-w-[42px] bg-slate-100 dark:bg-slate-800 px-1 py-2 text-center text-rose-600">UL</th><th class="min-w-[42px] bg-slate-100 dark:bg-slate-800 px-1 py-2 text-center text-indigo-600">Public</th><th class="sticky right-0 z-30 min-w-[48px] bg-slate-100 dark:bg-slate-800 px-2 py-2 text-center border-l dark:border-slate-700">OFF</th></tr>';
    thead.innerHTML = headHtml;

    tbody.innerHTML = emps.map(e => {
      const empDays = store[e.id] || {};
      const explicitOffDays = new Set(
        Object.entries(empDays)
          .filter(([, code]) => code === 'OFF')
          .map(([day]) => Number(day))
      );
      const offInfo = typeof window.getOffQuotaInfo === 'function'
        ? window.getOffQuotaInfo(e.id, mo)
        : { allowed: explicitOffDays.size };
      const allowedOff = Number(offInfo.allowed) || 0;
      const autoOffLimit = Math.max(0, allowedOff - explicitOffDays.size);
      let autoOffUsed = 0;
      let matrixOffShown = 0;
      let offCount = 0, alCount = 0, slCount = 0, ulCount = 0, publicCount = 0;
      const hireDate = String(e.hireDate || e.hire_date || e.startDate || e.start_date || '').slice(0, 10);
      let cells = '';
      for (let d = 1; d <= days; d++) {
        const cellDate = `${mo}-${String(d).padStart(2, '0')}`;
        if (hireDate && /^\d{4}-\d{2}-\d{2}$/.test(hireDate) && cellDate < hireDate) {
          cells += `<td class="p-0.5 text-center" dir="ltr"><span class="inline-block w-full rounded px-1 py-1 font-mono text-[10px] text-slate-400 opacity-35 select-none">—</span></td>`;
          continue;
        }
        const attRec = (state.attendance || []).find(a =>
          String(a.empId) === String(e.id) && String(a.date || '') === cellDate
        );
        const approvedIndividualLeave = (state.leaves || []).some(l =>
          String(l.empId) === String(e.id) &&
          l.status === 'موافق عليه' &&
          l.type !== 'Public' &&
          l.type !== 'Overtime' &&
          String(l.date || '') === cellDate
        );
        const individualLeaveCode = approvedIndividualLeave
          ? String((state.leaves || []).find(l =>
              String(l.empId) === String(e.id) &&
              l.status === 'موافق عليه' &&
              l.type !== 'Public' &&
              l.type !== 'Overtime' &&
              String(l.date || '') === cellDate
            )?.type || 'AL')
          : '';
        let code = empDays[d] || (attRec ? (attRec.status || e.shift || 'A1') : (e.shift || 'A1'));
        if (attRec && String(attRec.status || '').trim() === 'No Show') {
          code = 'No Show';
        } else if (!empDays[d] && attRec) {
          const attStatus = String(attRec.status || '').trim();
          if (attStatus && attStatus !== 'OFF') code = attStatus;
          else if (attRec.checkIn) code = e.shift || 'A1';
        }
        if (approvedIndividualLeave) {
          const normalizedLeaveCode = (
            individualLeaveCode === 'Vacation' || individualLeaveCode === 'سنوية'
          ) ? 'AL'
            : (individualLeaveCode === 'Sick' || individualLeaveCode === 'مرضية' ? 'SL'
              : (individualLeaveCode === 'UL' || individualLeaveCode === 'بدون راتب' ? 'UL'
                : individualLeaveCode));
          code = ['A1','A2','B1','B2','M1','M2','OFF','AL','SL','UL','Public'].includes(normalizedLeaveCode)
            ? normalizedLeaveCode
            : 'AL';
        }
        const restDays = getEmployeeRestDays(e);
        if (!empDays[d] && !attRec && !approvedIndividualLeave && restDays.includes(new Date(y, m - 1, d).getDay())) {
          code = 'OFF';
        }
        if (code === 'OFF' && !getRegisteredPublicHoliday(cellDate)) {
          if (empDays[d] === 'OFF') {
            matrixOffShown++;
            if (matrixOffShown > allowedOff) {
              const today = new Date();
              const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
              code = attRec?.checkIn || attRec?.checkOut ? 'حضور' : (cellDate < todayStr ? 'No Show' : 'Pending');
            }
          } else if (autoOffUsed < autoOffLimit) {
            autoOffUsed++;
          } else {
            const today = new Date();
            const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
            code = attRec?.checkIn || attRec?.checkOut ? 'حضور' : (cellDate < todayStr ? 'No Show' : 'Pending');
          }
        }
        if (code === 'OFF') offCount++; else if (code === 'AL') alCount++; else if (code === 'SL') slCount++; else if (code === 'UL') ulCount++; else if (code === 'Public') publicCount++;
        const cls = SHIFT_COLORS[code] || 'bg-slate-100 text-slate-700';
        const label = code === 'No Show' ? 'NS' : code;
        cells += `<td class="p-0.5 text-center" dir="ltr">
          <button type="button" title="${escapeHtml(code)}" onclick="toggleDailyShiftCell('${escapeHtml(e.id)}', ${d})" class="w-full rounded px-1 py-1 font-mono text-[10px] font-bold transition hover:ring-2 hover:ring-indigo-400 ${cls}">${label}</button>
        </td>`;
      }
      return `<tr class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
        <td class="sticky left-0 z-10 bg-white dark:bg-slate-900 px-3 py-1.5 font-bold border-r dark:border-slate-800 whitespace-nowrap">
          <button type="button" onclick="if(typeof selectEmployeeForRoster==='function') selectEmployeeForRoster('${escapeHtml(e.id)}')" class="text-left hover:text-indigo-600">${escapeHtml(e.name)}</button>
          <span class="block text-[10px] font-normal text-slate-400">${escapeHtml(e.dept)} · ${escapeHtml(e.id)}</span>
        </td>
        ${cells}
        <td class="px-1 py-1.5 text-center font-mono font-bold text-cyan-600">${alCount}</td><td class="px-1 py-1.5 text-center font-mono font-bold text-orange-600">${slCount}</td><td class="px-1 py-1.5 text-center font-mono font-bold text-rose-600">${ulCount}</td><td class="px-1 py-1.5 text-center font-mono font-bold text-indigo-600">${publicCount}</td><td class="sticky right-0 z-10 bg-white dark:bg-slate-900 px-2 py-1.5 text-center font-mono font-bold text-amber-600 border-l dark:border-slate-800">${offCount}</td>
      </tr>`;
    }).join('') || `<tr><td colspan="${days + 6}" class="px-4 py-6 text-center text-slate-400">لا توجد نتائج مطابقة</td></tr>`;
  };

  function bindMatrixEvents() {
    document.querySelectorAll('.matrix-brush-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeBrush = btn.getAttribute('data-brush') || 'A1';
        document.querySelectorAll('.matrix-brush-btn').forEach(b => b.classList.remove('ring-2','ring-indigo-500','ring-offset-1'));
        btn.classList.add('ring-2','ring-indigo-500','ring-offset-1');
      });
    });
    ['matrix-search','matrix-dept'].forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.dataset.boundMatrix) {
        el.dataset.boundMatrix = '1';
        el.addEventListener('input', window.renderDailyShiftMatrix);
        el.addEventListener('change', window.renderDailyShiftMatrix);
      }
    });
  }

  window.addEventListener('DOMContentLoaded', () => {
    bindMatrixEvents();
    window.renderDailyShiftMatrix();
    const origAll = window.renderAll;
    if (typeof origAll === 'function' && !origAll.__matrixWrapped) {
      const wrapped = function() {
        origAll.apply(this, arguments);
        window.renderDailyShiftMatrix();
      };
      wrapped.__matrixWrapped = true;
      window.renderAll = wrapped;
    }
  });
})();
(function(){
  function compactAttendanceView() {
    const view = document.getElementById('view-attendance');
    if (!view) return;

    // 1. إخفاء جدول البحث السريع المكرر (موجود منطق البحث والفلترة في المصفوفة + قائمة الكشف)
    const shiftLookupBody = document.getElementById('shift-lookup-tbody');
    const shiftLookupCard = shiftLookupBody ? shiftLookupBody.closest('div.rounded-xl, div.rounded-2xl, table')?.parentElement?.parentElement : null;
    if (shiftLookupCard && shiftLookupCard.id !== 'daily-roster-matrix-card') {
      shiftLookupCard.style.display = 'none';
    }

    // 2. إخفاء جدول المطابقة المنفصل المكرر ودمج معلوماته في شريط ملخص الكشف الشهري
    const rosterTbody = document.getElementById('roster-tbody');
    if (rosterTbody) {
      const rosterCard = rosterTbody.closest('div.rounded-2xl');
      let sibling = rosterCard ? rosterCard.nextElementSibling : null;
      let guard = 0;
      while (sibling && guard < 4) {
        const txt = sibling.textContent || '';
        if (txt.includes('مطابقة بصمة ZKTeco') || txt.includes('جدول الدوام المتوقع')) {
          sibling.style.display = 'none';
        }
        sibling = sibling.nextElementSibling;
        guard++;
      }
    }

  }

  window.addEventListener('DOMContentLoaded', () => {
    compactAttendanceView();
    const origAll = window.renderAll;
    if (typeof origAll === 'function' && !origAll.__compacted) {
      const wrapped = function() {
        origAll.apply(this, arguments);
        compactAttendanceView();
      };
      wrapped.__compacted = true;
      window.renderAll = wrapped;
    }
  });
})();
(function(){
  function hideShiftsBarSearch() {
    const view = document.getElementById('view-attendance');
    const shiftsGrid = document.getElementById('shifts-config-grid');
    if (!view || !shiftsGrid) return;

    const headerRow = shiftsGrid.previousElementSibling;
    if (headerRow) {
      headerRow.querySelectorAll('input[type="search"], input[type="text"], select').forEach(el => {
        const ph = (el.getAttribute('placeholder') || '').toLowerCase();
        if (ph.includes('موظف') || ph.includes('بحث') || el.id.includes('shift') || el.id.includes('search')) {
          el.style.display = 'none';
        }
      });
    }
  }

  function placeAttendanceSearchNearRoster() {
    const rosterTbody = document.getElementById('roster-tbody');
    const rosterSelect = document.getElementById('roster-emp');
    if (!rosterTbody || !rosterSelect) return;
    const card = rosterTbody.closest('div.rounded-2xl');
    if (!card || document.getElementById('roster-quick-filter')) return;

    const bar = document.createElement('div');
    bar.id = 'roster-quick-filter';
    bar.setAttribute('dir', 'ltr');
    bar.className = 'mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs';
    bar.innerHTML = `
      <span class="font-bold text-slate-300">بحث الكشف:</span>
      <input id="roster-emp-search" type="text" placeholder="اسم أو رقم الموظف..." class="min-w-[220px] rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-indigo-500" />
      <span id="roster-emp-count" class="font-mono text-[11px] text-slate-400"></span>
    `;
    rosterSelect.parentElement?.insertAdjacentElement('beforebegin', bar);

    const input = document.getElementById('roster-emp-search');
    const count = document.getElementById('roster-emp-count');
    if (!input || typeof state === 'undefined' || !Array.isArray(state.employees)) return;

    const applyFilter = () => {
      const q = input.value.trim().toLowerCase();
      const prev = rosterSelect.value;
      const sortedEmployees = typeof window.sortEmployeesById === "function"
        ? window.sortEmployeesById(state.employees)
        : [...state.employees].sort((a,b)=>Number(String(a.id).replace(/\D/g,''))-Number(String(b.id).replace(/\D/g,'')));
      const list = sortedEmployees.filter(e =>
        !q || `${e.id || ''} ${e.name || ''} ${e.dept || ''}`.toLowerCase().includes(q)
      );
      if (count) count.textContent = `${list.length} / ${state.employees.length}`;
      if (list.length) {
        rosterSelect.innerHTML = list.map(e =>
          `<option value="${escapeHtml(e.id)}">${escapeHtml(e.name)} — ${escapeHtml(e.id)}</option>`
        ).join('');
        if (list.some(e => String(e.id) === String(prev))) {
          rosterSelect.value = prev;
        }
        if (typeof renderMonthlyRoster === 'function') renderMonthlyRoster();
      }
    };
    input.addEventListener('input', applyFilter);
    applyFilter();
  }

  function mergeImportBoxesIntoOneTab() {
    const view = document.getElementById('view-attendance');
    if (!view || document.getElementById('unified-import-tabs-card')) return;

    const allCards = [...view.querySelectorAll('div.rounded-2xl')];
    const branchCard = allCards.find(el => (el.textContent || '').includes('استيراد جداول دوام الفروع'));
    const zkCard = allCards.find(el => (el.textContent || '').includes('استيراد بصمة ZKTeco'));
    if (!branchCard && !zkCard) return;

    const anchor = zkCard || branchCard;
    const wrapper = document.createElement('div');
    wrapper.id = 'unified-import-tabs-card';
    wrapper.setAttribute('dir', 'ltr');
    wrapper.className = 'mt-4 rounded-2xl border border-slate-800 bg-slate-900 p-4';
    wrapper.innerHTML = `
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <button type="button" data-imp-tab="branch" class="imp-tab-btn rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white">استيراد الفروع (CSV/Excel)</button>
          <button type="button" data-imp-tab="zk" class="imp-tab-btn rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-700">بصمة ZKTeco</button>
        </div>
        <span class="text-[11px] text-slate-400">تبويب موحّد للاستيراد</span>
      </div>
      <div id="imp-panel-branch"></div>
      <div id="imp-panel-zk" class="hidden"></div>
    `;
    anchor.parentElement.insertBefore(wrapper, anchor);

    const pBranch = wrapper.querySelector('#imp-panel-branch');
    const pZk = wrapper.querySelector('#imp-panel-zk');

    if (branchCard) {
      branchCard.classList.remove('rounded-2xl', 'border', 'p-5', 'mt-4');
      branchCard.classList.add('border-0', 'p-0', 'bg-transparent');
      pBranch.appendChild(branchCard);
    }
    if (zkCard) {
      zkCard.classList.remove('rounded-2xl', 'border', 'p-5', 'mt-4');
      zkCard.classList.add('border-0', 'p-0', 'bg-transparent');
      pZk.appendChild(zkCard);
    }

    wrapper.querySelectorAll('.imp-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-imp-tab');
        wrapper.querySelectorAll('.imp-tab-btn').forEach(b => {
          const active = b.getAttribute('data-imp-tab') === tab;
          b.className = active
            ? 'imp-tab-btn rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white'
            : 'imp-tab-btn rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-700';
        });
        pBranch.classList.toggle('hidden', tab !== 'branch');
        pZk.classList.toggle('hidden', tab !== 'zk');
      });
    });
  }

  function runLayoutCleanup() {
    hideShiftsBarSearch();
    placeAttendanceSearchNearRoster();
    mergeImportBoxesIntoOneTab();
  }

  window.addEventListener('DOMContentLoaded', () => {
    runLayoutCleanup();
    const origAll = window.renderAll;
    if (typeof origAll === 'function' && !origAll.__tabsWrapped) {
      const wrapped = function() {
        origAll.apply(this, arguments);
        runLayoutCleanup();
      };
      wrapped.__tabsWrapped = true;
      window.renderAll = wrapped;
    }
  });
})();
(function(){
  if (typeof state !== 'undefined' && state.dailyShifts) {
    let changed = false;
    Object.values(state.dailyShifts).forEach(monthObj => {
      Object.values(monthObj || {}).forEach(empObj => {
        Object.keys(empObj || {}).forEach(d => {
          if (empObj[d] === 'LV') { empObj[d] = 'AL'; changed = true; }
        });
      });
    });
    if (changed && typeof saveState === 'function') saveState();
  }
})();

