    const HOTEL_DEPARTMENT_EN = {
      'الإدارة التنفيذية': 'Executive Management',
      'الاستقبال والحجوزات': 'Front Office & Reservations',
      'الغرف والتدبير الفندقي': 'Rooms & Housekeeping',
      'الأغذية والمشروبات': 'Food & Beverage',
      'المطبخ': 'Kitchen',
      'المالية والمحاسبة': 'Finance & Accounting',
      'الموارد البشرية': 'Human Resources',
      'المشتريات والمخازن': 'Purchasing & Stores',
      'الصيانة والأعمال الفنية': 'Engineering & Maintenance',
      'الأمن والسلامة': 'Security & Safety',
      'المبيعات والتسويق': 'Sales & Marketing',
      'تقنية المعلومات': 'Information Technology',
      'الفعاليات والقاعات': 'Events & Banquets',
      'خدمة الضيوف': 'Guest Services'
    };
    const HOTEL_MANAGER_EN = {
      'الإدارة التنفيذية': 'General Manager',
      'الاستقبال والحجوزات': 'Front Office Manager',
      'الغرف والتدبير الفندقي': 'Executive Housekeeper',
      'الأغذية والمشروبات': 'Director of Food & Beverage',
      'المطبخ': 'Executive Chef',
      'المالية والمحاسبة': 'Director of Finance',
      'الموارد البشرية': 'Human Resources Manager',
      'المشتريات والمخازن': 'Purchasing Manager',
      'الصيانة والأعمال الفنية': 'Director of Engineering',
      'الأمن والسلامة': 'Security Manager',
      'المبيعات والتسويق': 'Director of Sales & Marketing',
      'تقنية المعلومات': 'IT Manager',
      'الفعاليات والقاعات': 'Events Manager',
      'خدمة الضيوف': 'Guest Services Manager'
    };
    function getHotelDepartmentEn(dept) { return HOTEL_DEPARTMENT_EN[String(dept || '').trim()] || dept || '—'; }
    function getHotelManagerEn(dept, manager) {
      if (manager) {
        const directManagerMap = {
          'المدير العام': 'General Manager',
          'مدير الاستقبال': 'Front Office Manager',
          'مدير التدبير الفندقي': 'Executive Housekeeper',
          'مدير الأغذية والمشروبات': 'Director of Food & Beverage',
          'كبير الطهاة': 'Executive Chef',
          'المدير المالي': 'Director of Finance',
          'مدير الموارد البشرية': 'Human Resources Manager',
          'مدير المشتريات': 'Purchasing Manager',
          'مدير الصيانة': 'Director of Engineering',
          'مدير الأمن والسلامة': 'Security Manager',
          'مدير المبيعات والتسويق': 'Director of Sales & Marketing',
          'مدير تقنية المعلومات': 'IT Manager',
          'مدير الفعاليات': 'Events Manager',
          'مدير خدمة الضيوف': 'Guest Services Manager',
          'المالك / مجلس الإدارة': 'Owner / Board of Directors'
        };
        if (directManagerMap[manager]) return directManagerMap[manager];
      }
      return HOTEL_MANAGER_EN[String(dept || '').trim()] || manager || '—';
    }

    function syncPublicHolidayAttendance() {
      return;
    }

    function togglePublicHolidayList() {
      const list = document.getElementById('public-holidays-list');
      const button = document.getElementById('toggle-public-holidays');
      if (!list) return;
      const willShow = list.classList.contains('hidden');
      list.classList.toggle('hidden', !willShow);
      if (button) button.textContent = willShow ? 'إخفاء العطل' : 'عرض العطل';
    }

    function changePublicHolidayMonth(monthKey) {
      if (!monthKey) return;
      const list = document.getElementById('public-holidays-list');
      if (list) list.dataset.activeMonth = monthKey;
      if (typeof renderPublicHolidays === 'function') renderPublicHolidays();
      list?.classList.remove('hidden');
    }

    function addPublicHoliday() {
      if (!hasPerm('payroll_approve')) return showToast('لا تملك صلاحية إدارة العطل الرسمية', false);
      const date = document.getElementById('pub-holiday-date').value;
      const name = document.getElementById('pub-holiday-name').value.trim();
      if (!date || !name) return;
      state.publicHolidays = state.publicHolidays || [];
      const duplicate = state.publicHolidays.some(h =>
        String(typeof h === 'string' ? h : h.date || '').trim().slice(0, 10) === date.slice(0, 10)
      );
      if (duplicate) return showToast('العطلة الرسمية مضافة لهذا التاريخ مسبقاً', false);
      state.publicHolidays.push({ date, name });
      state.publicHolidays.sort((a, b) => {
        const da = typeof a === 'string' ? a : a?.date || '';
        const db = typeof b === 'string' ? b : b?.date || '';
        return db.localeCompare(da);
      });
      syncPublicHolidayAttendance();
      if (!state.dailyShifts) state.dailyShifts = {};
      if (!state.dailyShifts[date.slice(0, 7)]) state.dailyShifts[date.slice(0, 7)] = {};
      document.getElementById('pub-holiday-name').value = '';
      appendAudit('إضافة عطلة رسمية', `${date} — ${name}`);
      saveState();
      renderPublicHolidays();
      if (typeof renderMonthlyRoster === 'function') renderMonthlyRoster();
      if (typeof window.renderDailyShiftMatrix === 'function') window.renderDailyShiftMatrix();
      if (typeof renderPayroll === 'function') renderPayroll();
      if (typeof renderLeaves === 'function') renderLeaves();
      renderAll();
      showToast('تمت إضافة العطلة الرسمية');
    }
    function removePublicHoliday(idx) {
      if (!hasPerm('payroll_approve')) return showToast('لا تملك صلاحية إدارة العطل الرسمية', false);
      const h = (state.publicHolidays || [])[idx];
      if (!h) return;
      const label = typeof h === 'string' ? h : `${formatDateDisplay(h.date)} — ${h.name || ''}`;
      if (!confirm(`تأكيد حذف العطلة الرسمية (${label})؟ سيتم إعادة احتساب الرواتب والإجازات المرتبطة بها.`)) return;
      const removedDate = typeof h === 'string' ? h : h.date;
      state.publicHolidays.splice(idx, 1);
      syncPublicHolidayAttendance();
      appendAudit('حذف عطلة رسمية', label);
      saveState();
      renderPublicHolidays();
      if (typeof renderMonthlyRoster === 'function') renderMonthlyRoster();
      if (typeof window.renderDailyShiftMatrix === 'function') window.renderDailyShiftMatrix();
      if (typeof renderPayroll === 'function') renderPayroll();
      if (typeof renderLeaves === 'function') renderLeaves();
      renderAll();
      showToast('تم حذف العطلة الرسمية');
    }
    function renderPublicHolidays() {
      state.publicHolidays = state.publicHolidays || [];
      const dateInput = document.getElementById('pub-holiday-date');
      if (dateInput && !dateInput.value) {
        const now = new Date();
        dateInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      }
      const holidaysList = document.getElementById('public-holidays-list');
      if (holidaysList) {
        const isHidden = holidaysList.classList.contains('hidden');
        const sorted = state.publicHolidays
          .map((h, index) => ({ h, index }))
          .sort((a, b) => {
            const da = typeof a.h === 'string' ? a.h : a.h?.date || '';
            const db = typeof b.h === 'string' ? b.h : b.h?.date || '';
            return db.localeCompare(da);
          });
        const monthNames = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
        holidaysList.className = 'space-y-3 text-xs';
        holidaysList.classList.toggle('hidden', isHidden);
        const toggleButton = document.getElementById('toggle-public-holidays');
        if (toggleButton) toggleButton.textContent = isHidden ? 'عرض العطل' : 'إخفاء العطل';
        const availableKeys = [...new Set(sorted.map(({ h }) => {
          const date = typeof h === 'string' ? h : h?.date || '';
          return /^\d{4}-\d{2}/.test(date) ? date.slice(0, 7) : '';
        }).filter(Boolean))].sort((a, b) => b.localeCompare(a));
        let activeKey = holidaysList.dataset.activeMonth;
        if (!activeKey || !availableKeys.includes(activeKey)) {
          activeKey = [...availableKeys].sort((a, b) => a.localeCompare(b))[0] || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
          holidaysList.dataset.activeMonth = activeKey;
        }
        const orderedKeys = [...availableKeys].sort((a, b) => a.localeCompare(b));
        const [year, month] = activeKey.split('-').map(Number);
        const title = `${monthNames[month - 1]} ${year}`;
        const items = sorted
          .map(item => ({ ...item, date: typeof item.h === 'string' ? item.h : item.h?.date || '' }))
          .filter(item => item.date.startsWith(activeKey))
          .sort((a, b) => a.date.localeCompare(b.date));
        const cards = items.map(({ h, index, date }) => {
          const name = typeof h === 'string' ? 'عطلة رسمية' : h.name || 'عطلة رسمية';
          const rate = formatLeaveDays(Number(state.config?.publicHolidayRate ?? 1.5));
          return `
            <div class="flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 font-bold text-indigo-700 shadow-sm dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
              <div class="min-w-0">
                <div class="font-mono text-xs date-ltr" dir="ltr">${escapeHtml(formatDateDisplay(date))}</div>
                <div class="truncate text-xs">${escapeHtml(name)} <span class="text-indigo-500">(${rate}x)</span></div>
              </div>
              <button type="button" onclick="removePublicHoliday(${index})" class="shrink-0 rounded-lg px-2 py-1 text-sm text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950" title="حذف العطلة">✕</button>
            </div>
          `;
        }).join('');
        const currentIndex = orderedKeys.indexOf(activeKey);
        const prevKey = currentIndex > 0 ? orderedKeys[currentIndex - 1] : null;
        const nextKey = currentIndex >= 0 && currentIndex < orderedKeys.length - 1 ? orderedKeys[currentIndex + 1] : null;
        holidaysList.innerHTML = `
          <div class="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 px-3 py-2">
            <button type="button" onclick="changePublicHolidayMonth('${prevKey || ''}')" class="rounded-lg border border-slate-300 px-3 py-1.5 font-bold dark:border-slate-700 ${prevKey ? '' : 'pointer-events-none opacity-40'}">السابق</button>
            <div class="text-center">
              <div class="font-extrabold text-slate-700 dark:text-slate-200">${escapeHtml(title)}</div>
              <div class="text-[10px] text-slate-500">${items.length} عطلة</div>
            </div>
            <button type="button" onclick="changePublicHolidayMonth('${nextKey || ''}')" class="rounded-lg border border-slate-300 px-3 py-1.5 font-bold dark:border-slate-700 ${nextKey ? '' : 'pointer-events-none opacity-40'}">التالي</button>
          </div>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">${cards || '<span class="col-span-full text-slate-400">لا توجد عطل في هذا الشهر</span>'}</div>
        `;
      }
    }
    function toggleOvertimeFields() {
      const t = document.getElementById('leave-type').value;
      const overtimeRate = Number(state.config?.overtimeRate ?? 2);
      document.getElementById('leave-days').placeholder = t === 'Overtime' ? `عدد الساعات (${overtimeRate}x)` : 'عدد الأيام';
    }
    function addLeaveRequest() {
      const type = document.getElementById('leave-type').value;
      const val = Number(document.getElementById('leave-days').value) || 1;
      const empId = document.getElementById('leave-emp').value;
      const emp = state.employees.find(e => e.id === empId);
      state.leaves.unshift({
        id: Date.now(), empId, type, date: document.getElementById('leave-date').value,
        days: val, hours: type === 'Overtime' ? val : 0,
        manager: document.getElementById('leave-mgr').value.trim() || emp?.manager || DEPT_MANAGERS[emp?.dept] || 'المدير المباشر',
        reason: document.getElementById('leave-reason').value.trim(), status: 'معلق'
      });
      saveState(); renderAll(); showToast('تم تقديم الطلب بانتظار موافقة المدير المباشر');
    }
    function decideLeave(id, d) {
      if (!hasPerm('leave_approve')) return showToast('لا تملك صلاحية اعتماد الإجازات', false);
      if (d === 'موافق عليه' && !confirm('تأكيد موافقة المدير المباشر على هذا الطلب؟')) return;
      const r = state.leaves.find(x => x.id === id); if (r) r.status = d;
      saveState(); renderAll();
    }

    function getRosterRowsForMonth(emp, monthStr) {
      const empHireDate = String(emp?.hireDate || emp?.hire_date || emp?.startDate || emp?.start_date || '').slice(0, 10);
      const [y, m] = (monthStr || '2026-12').split('-').map(Number);
      const daysInMonth = new Date(y, m, 0).getDate();
      const dayNames = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
      const quota = getMonthlyOffQuota(emp, monthStr);
      const offInfoInit = typeof window.getOffQuotaInfo === 'function'
        ? window.getOffQuotaInfo(emp.id, monthStr)
        : { allowed: quota, used: 0 };
      const allowedOff = Number.isFinite(Number(offInfoInit.allowed)) ? Number(offInfoInit.allowed) : quota;
      const explicitMatrixOffDays = new Set();
      const empMonthMatrix = state.dailyShifts?.[monthStr]?.[emp.id] || {};
      Object.entries(empMonthMatrix).forEach(([dayKey, code]) => {
        if (String(code || '').trim() === 'OFF') explicitMatrixOffDays.add(Number(dayKey));
      });
      let autoOffUsed = 0;
      let matrixOffShown = 0;
      const rows = [];
      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
        const dow = new Date(y, m - 1, d).getDay();
        const rec = state.attendance.find(a => String(a.empId) === String(emp.id) && a.date === dateStr);
        const leaveRec = state.leaves.find(l => String(l.empId) === String(emp.id) && l.status === 'موافق عليه' && l.date === dateStr);
        const isPub = (state.publicHolidays || []).some(h => String(typeof h === 'string' ? h : h?.date || '').trim().slice(0, 10) === dateStr);
        const hireDate = String(emp?.hireDate || emp?.hire_date || emp?.startDate || emp?.start_date || '').slice(0, 10);
        const now = new Date();
        const todayStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
        if (hireDate && /^\d{4}-\d{2}-\d{2}$/.test(hireDate) && dateStr < hireDate) continue;

        // Read Daily Shift Matrix as the single source of truth for day's shift/code
        const matrixCode = String(state.dailyShifts?.[monthStr]?.[emp.id]?.[d] || '').trim();
        const isMatrixShift = ['A1','A2','B1','B2','M1','M2'].includes(matrixCode);
        const isMatrixLeave = ['OFF','AL','SL','UL','Public'].includes(matrixCode);
        const dayShiftCode = isMatrixShift ? matrixCode : (emp.shift || 'A1');

        const isScheduledOff = getEmployeeRestDays(emp).includes(dow);
        const isFuture = dateStr > todayStr;
        const isPast = dateStr < todayStr;
        const hasCheckIn = Boolean(String(rec?.checkIn || '').trim());
        const hasCheckOut = Boolean(String(rec?.checkOut || '').trim());
        const hasFullPunch = hasCheckIn && hasCheckOut;
        const hasPartialPunch = hasCheckIn && !hasCheckOut;
        const hasPunch = hasCheckIn || hasCheckOut;

        const normalizedLeaveStatus = leaveRec ? (
          (leaveRec.type === 'Vacation' || leaveRec.type === 'سنوية') ? 'AL'
            : (leaveRec.type === 'Sick' || leaveRec.type === 'مرضية' ? 'SL'
              : (leaveRec.type === 'UL' || leaveRec.type === 'بدون راتب' ? 'UL' : leaveRec.type))
        ) : null;

        let status = null;
        if (rec?.status === 'No Show') {
          status = hasFullPunch ? 'حضور' : (hasPartialPunch ? 'Pending' : 'No Show');
        } else if (rec?.manualOverride) {
          status = hasPartialPunch ? 'Pending' : (hasFullPunch ? 'حضور' : rec.status);
        } else if (normalizedLeaveStatus && normalizedLeaveStatus !== 'Public' && normalizedLeaveStatus !== 'Overtime') {
          status = normalizedLeaveStatus;
        } else if (isMatrixLeave) {
          status = matrixCode;
        } else if (hasFullPunch) {
          status = 'حضور';
        } else if (hasPartialPunch) {
          status = 'Pending';
        } else if (isMatrixShift) {
          if (hasPunch) status = 'Pending';
          else if (isPast) status = 'No Show';
          else status = 'Pending';
        } else if (rec?.status) {
          if (rec.status === 'حضور' && !hasPunch && isPast && !isPub) status = 'No Show';
          else if (rec.status === 'حضور' && !hasFullPunch) status = 'Pending';
          else status = rec.status;
        } else if (isFuture) {
          status = isScheduledOff ? 'OFF' : 'Pending';
        } else if (isScheduledOff) {
          status = 'OFF';
        } else if (isPub) {
          status = 'Public';
        } else if (isPast) {
          status = 'No Show';
        } else {
          status = 'Pending';
        }

        if (isPub && status === 'حضور' && rec) {
          status = 'Public';
        }
        if (status === 'OFF' && !isPub) {
          if (isMatrixLeave && matrixCode === 'OFF') {
            matrixOffShown++;
            if (matrixOffShown > allowedOff) {
              status = hasPunch ? 'حضور' : (isPast ? 'No Show' : 'Pending');
            }
          } else {
            const remainingOffBudget = Math.max(0, allowedOff - explicitMatrixOffDays.size);
            if (autoOffUsed < remainingOffBudget) {
              autoOffUsed++;
            } else {
              status = hasPunch ? 'حضور' : (isPast ? 'No Show' : 'Pending');
            }
          }
        }

        const sh = state.shifts[dayShiftCode] || SHIFT_META[dayShiftCode] || SHIFT_META.A1;
        const isPublicHoliday = isPub;
        const isNonWorking = ['OFF','AL','SL','UL','Vacation','Sick','Public','Pending'].includes(status);
        const startMin = parseTimeToMinutes(sh.start);
        const endMin = parseTimeToMinutes(sh.end);
        const inMin = parseTimeToMinutes(rec?.checkIn);
        const outMin = parseTimeToMinutes(rec?.checkOut);
        const scheduledPublicWorkday = isPublicHoliday && isMatrixShift;
        const canMeasureScheduledPublicWork = scheduledPublicWorkday
          && hasPunch
          && ['حضور','Public','Pending'].includes(status);
        const variance = (canMeasureScheduledPublicWork || (!isPublicHoliday && !isNonWorking && status !== 'No Show'))
          ? computeAttendanceVarianceMinutes(emp, rec?.checkIn, rec?.checkOut, dateStr)
          : { lateMinutes: 0, earlyMinutes: 0, totalMinutes: 0 };
        const isUnpaidDay = status === 'No Show' || status === 'UL';
        const unpaidDeduction = !isPublicHoliday && !isFuture && isUnpaidDay
          ? Number(emp.salary || 0) / 30
          : 0;
        const lateDeduction = (isPublicHoliday || isNonWorking || isUnpaidDay)
          ? 0
          : (rec?.manualOverride
            ? Number(rec.deduction || 0)
            : ((rec?.checkIn || rec?.checkOut) ? computeLateDeductionForEntry(emp, rec.checkIn, dateStr, rec, rec.checkOut) : 0));
        const deduction = +(unpaidDeduction + lateDeduction).toFixed(2);
        let overtimeHours = 0;
        if (status === 'حضور' && !isPublicHoliday && rec?.checkIn && rec?.checkOut) {
          const inMinutes = parseTimeToMinutes(rec.checkIn);
          const outMinutes = parseTimeToMinutes(rec.checkOut);
          if (inMinutes !== null && outMinutes !== null) {
            let workedMinutes = outMinutes - inMinutes;
            if (workedMinutes < 0) workedMinutes += 24 * 60;
            const dailyHours = getEmployeeDailyHours(emp);
            const breakMinutes = Number(state.config?.breakMinutes ?? 60);
            if (workedMinutes >= (dailyHours * 60 + breakMinutes)) workedMinutes -= breakMinutes;
            overtimeHours = Math.max(0, +(workedMinutes / 60 - dailyHours).toFixed(2));
          }
        }
        rows.push({
          dateStr,
          dow: dayNames[dow],
          shift: dayShiftCode,
          checkIn: rec?.checkIn || '—',
          checkOut: rec?.checkOut || '—',
          lateMinutes: variance.lateMinutes,
          earlyMinutes: variance.earlyMinutes,
          totalVarianceMinutes: variance.totalMinutes,
          status,
          deduction,
          unpaidDeduction,
          lateDeduction,
          overtimeHours
        });
      }
      const scheduledOffInRange = rows.filter(r => r.status === 'OFF' || r.status === 'Vacation').length;
      const hasHireFilter = Boolean(empHireDate && /^\d{4}-\d{2}-\d{2}$/.test(empHireDate) && empHireDate > `${y}-${String(m).padStart(2, '0')}-01`);

      return { rows, quota };
    }
    function renderMonthlyRoster() {
      const sel = document.getElementById('roster-emp'); if (!sel || !state.employees.length) return;
      const emp = state.employees.find(e => e.id === sel.value) || state.employees[0];
      const mo = document.getElementById('payroll-month').value || '2026-12';
      const { rows, quota } = getRosterRowsForMonth(emp, mo);
      const restLabels = {0:'الأحد',1:'الاثنين',2:'الثلاثاء',3:'الأربعاء',4:'الخميس',5:'الجمعة',6:'السبت'};
      const restText = getEmployeeRestDays(emp).map(d => restLabels[d]).join('، ');
      const offInfo = typeof window.getOffQuotaInfo === 'function'
        ? window.getOffQuotaInfo(emp.id, mo)
        : { restCount: quota, carryOver: 0, allowed: quota, used: rows.filter(r=>r.status==='OFF').length, remaining: Math.max(0, quota - rows.filter(r=>r.status==='OFF').length) };
      const carryNote = offInfo.carryOver > 0 ? ` (يشمل +${offInfo.carryOver} مرحّل من الشهر السابق)` : '';
      const weeklyOffCount = typeof getEmployeeWeeklyOffCount === 'function' ? getEmployeeWeeklyOffCount(emp) : 1;
      const weeklyOffLabel = weeklyOffCount === 2 ? 'يومان أسبوعياً (2)' : 'يوم واحد أسبوعياً (1)';
      document.getElementById('roster-rule-note').textContent = `أيام الراحة: ${weeklyOffLabel} • حد الأوفات: ${offInfo.allowed}${carryNote}`;
      const fmtMins = (m) => m >= 60 ? `${Math.floor(m / 60)}H ${m % 60}M` : `${m}M`;
      const totalLateMin = rows.reduce((s, r) => s + Number(r.lateMinutes || 0), 0);
      const totalEarlyMin = rows.reduce((s, r) => s + Number(r.earlyMinutes || 0), 0);
      const lateDeductionInfo = getMonthlyLateDeductionCapped(emp, mo);
      const unpaidDeduction = rows.reduce((sum, row) => sum + Number(row.unpaidDeduction || 0), 0);
      document.getElementById('roster-summary').innerHTML = `<div class="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 p-3">حضور: <strong>${rows.filter(r=>r.status==='حضور').length}</strong></div><div class="rounded-xl bg-amber-50 dark:bg-amber-950/50 p-3" title="أيام الراحة: ${offInfo.restCount} | المرحّل: ${offInfo.carryOver} | المتبقي: ${offInfo.remaining}">OFF: <strong>${offInfo.used}/${offInfo.allowed}</strong></div><div class="rounded-xl bg-cyan-50 dark:bg-cyan-950/50 p-3">AL: <strong>${rows.filter(r=>r.status==='AL'||r.status==='Vacation').length}</strong></div><div class="rounded-xl bg-orange-50 dark:bg-orange-950/50 p-3">SL: <strong>${rows.filter(r=>r.status==='SL'||r.status==='Sick').length}</strong></div><div class="rounded-xl bg-rose-50 dark:bg-rose-950/50 p-3">UL: <strong>${rows.filter(r=>r.status==='UL').length}</strong></div><div class="rounded-xl bg-indigo-50 dark:bg-indigo-950/50 p-3">Public: <strong>${rows.filter(r=>r.status==='Public').length}</strong></div><div class="rounded-xl bg-rose-100 dark:bg-rose-950/70 p-3">No Show: <strong>${rows.filter(r=>r.status==='No Show').length}</strong></div><div class="rounded-xl bg-amber-100 dark:bg-amber-950/60 p-3 space-y-1"><div class="flex justify-between gap-2"><span>كامل التأخير</span><strong class="whitespace-nowrap" dir="ltr">${fmtMins(totalLateMin)}</strong></div><div class="flex justify-between gap-2"><span>كامل المبكر</span><strong class="whitespace-nowrap" dir="ltr">${fmtMins(totalEarlyMin)}</strong></div></div><div class="rounded-xl bg-slate-100 dark:bg-slate-800 p-3">خصم التأخير: <strong>${lateDeductionInfo.cappedSum} د.أ</strong> <span class="text-[10px] text-slate-500">(سقف السياسة ${lateDeductionInfo.capPct}%: ${lateDeductionInfo.capAmount}${lateDeductionInfo.exceeded ? ' • مطبق' : ''})</span></div><div class="rounded-xl bg-rose-50 dark:bg-rose-950/50 p-3"><div>أيام غير مدفوعة</div><div class="text-[10px] text-slate-500">(UL &amp; No Show)</div><strong class="block mt-1"><span dir="ltr">${unpaidDeduction.toFixed(2)} د.أ</span></strong></div>`;
      document.getElementById('roster-tbody').innerHTML = rows.map(r => {
        const badges = [];
        if (r.lateMinutes > 0) badges.push(`<span class="rounded-full bg-amber-100 dark:bg-amber-950/70 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">${r.lateMinutes} د تأخير</span>`);
        if (r.earlyMinutes > 0) badges.push(`<span class="rounded-full bg-rose-100 dark:bg-rose-950/70 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">${r.earlyMinutes} د مبكر</span>`);
        const lateCell = badges.length ? `<div class="flex flex-wrap gap-1">${badges.join('')}</div>` : '<span class="text-slate-400">—</span>';
        const statusCls = r.status === 'No Show'
          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
          : (r.status === 'Pending'
            ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            : 'bg-slate-100 dark:bg-slate-800');
        return `<tr><td class="sticky-col bg-white dark:bg-slate-900 px-3 py-2 font-mono date-ltr" dir="ltr">${formatDateDisplay(r.dateStr)}</td><td class="px-3 py-2">${r.dow}</td><td class="px-3 py-2 font-bold text-indigo-600">${r.shift}</td><td class="px-3 py-2 font-mono whitespace-nowrap" dir="ltr">${formatTime12h(r.checkIn)}</td><td class="px-3 py-2 font-mono whitespace-nowrap" dir="ltr">${formatTime12h(r.checkOut)}</td><td class="px-3 py-2">${lateCell}</td><td class="px-3 py-2"><span class="rounded-full px-2 py-0.5 text-[11px] font-bold ${statusCls}">${r.status}</span></td><td class="px-3 py-2 text-rose-600 font-bold">${r.deduction} د.أ</td><td class="px-3 py-2 text-center whitespace-nowrap"><button onclick="openOverrideModal('${emp.id}','${r.dateStr}','${r.checkIn==='—'?'09:00':r.checkIn}','${r.checkOut==='—'?'17:00':r.checkOut}')" class="rounded bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">تعديل وقت</button> <button onclick="setRosterDay('${emp.id}','${r.dateStr}','No Show')" class="rounded bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">No Show</button></td></tr>`;
      }).join('');
    }
    function openOverrideModal(empId, d, cin, cout) { if (!hasPerm('att_override')) return showToast('لا تملك صلاحية', false); const emp = state.employees.find(e=>String(e.id)===String(empId)); const rec = state.attendance.find(a=>String(a.empId)===String(empId)&&a.date===d); const dayShift = getScheduledShiftForDate(emp, d); document.getElementById('ov-emp-id').value=empId; document.getElementById('ov-date').value=d; document.getElementById('ov-label').textContent=`${emp?.name} — ${formatDateDisplay(d)} (شفت اليوم: ${dayShift})`; document.getElementById('ov-in').value=rec?.checkIn||''; document.getElementById('ov-out').value=rec?.checkOut||''; document.getElementById('ov-deduction').value = rec?.manualOverride ? (rec.deduction ?? 0) : ''; document.getElementById('ov-manual-lock').checked = rec ? Boolean(rec.manualOverride) : false; document.getElementById('ov-reason').value=rec?.reason||''; const m=document.getElementById('time-override-modal'); m.classList.remove('hidden'); m.classList.add('flex'); }
    function closeOverrideModal() { const m=document.getElementById('time-override-modal'); m.classList.add('hidden'); m.classList.remove('flex'); }
    function saveTimeOverride(ev) { ev.preventDefault(); const empId=document.getElementById('ov-emp-id').value,d=document.getElementById('ov-date').value,cin=document.getElementById('ov-in').value,cout=document.getElementById('ov-out').value,reason=document.getElementById('ov-reason').value.trim(); const manualLock=document.getElementById('ov-manual-lock').checked; const dedInput=document.getElementById('ov-deduction').value; const emp=state.employees.find(e=>String(e.id)===String(empId)); const idx=state.attendance.findIndex(a=>String(a.empId)===String(empId)&&a.date===d); const ded = manualLock ? (dedInput === '' ? 0 : Math.max(0, Number(dedInput) || 0)) : (emp ? computeLateDeductionForEntry(emp, cin, d, { manualOverride: false }, cout) : 0); const entry={id:Date.now(),empId,date:d,checkIn:cin,checkOut:cout,status:'حضور',deduction:ded,manualOverride:manualLock,reason,source:'تعديل يدوي'}; if(idx!==-1)state.attendance[idx]=entry; else state.attendance.unshift(entry); appendAudit('تعديل وقت بصمة',`${empId} ${d} ${cin}-${cout} (خصم ${ded} د.أ${manualLock?' - تجاوز يدوي':''})`); saveState(); closeOverrideModal(); renderMonthlyRoster(); renderPayroll(); renderLeaves(); if(typeof window.renderDailyShiftMatrix==='function')window.renderDailyShiftMatrix(); }
    function setRosterDay(empId,d,status) {
      const emp=state.employees.find(e=>e.id===empId); if(!emp)return;
      const isPublicHoliday=(state.publicHolidays||[]).some(h=>String(typeof h==='string'?h:h?.date||'').trim().slice(0,10)===String(d).slice(0,10));
      const [year, month, day] = String(d).slice(0, 10).split('-');
      const matrixCode = String(state.dailyShifts?.[`${year}-${month}`]?.[empId]?.[Number(day)] || '').trim();
      const hasScheduledShift = ['A1','A2','B1','B2','M1','M2'].includes(matrixCode);
      if(status==='No Show' && isPublicHoliday && !hasScheduledShift) {
        showToast('لا يمكن تسجيل No Show في العطلة الرسمية إلا إذا كان هناك شفت عمل محدد في المصفوفة', false);
        return;
      }
      const idx=state.attendance.findIndex(a=>String(a.empId)===String(empId)&&a.date===d);
      const entry={id:Date.now(),empId,date:d,checkIn:'',checkOut:'',status,deduction:status==='No Show'&&!isPublicHoliday?+(emp.salary/30).toFixed(2):0,source:'كشف'};
      if(idx!==-1)state.attendance[idx]=entry; else state.attendance.unshift(entry);
      saveState(); renderMonthlyRoster(); renderPayroll();
      if (typeof window.renderDailyShiftMatrix === 'function') window.renderDailyShiftMatrix();
      if (typeof renderLeaves === 'function') renderLeaves();
    }


    function parseTimeToMinutes(t) {
      if (!t || !/^\d{1,2}:\d{2}$/.test(String(t).trim())) return null;
      const [h, m] = String(t).trim().split(':').map(Number);
      return h * 60 + m;
    }
    function getScheduledShiftForDate(emp, dateStr) {
      const ds = String(dateStr || '').trim().slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(ds) && emp) {
        const mo = ds.slice(0, 7);
        const dayNum = parseInt(ds.slice(8, 10), 10);
        const code = String(state.dailyShifts?.[mo]?.[emp.id]?.[dayNum] || '').trim();
        if (code) return code;
      }
      return emp?.shift || 'A1';
    }
    function computeAttendanceVarianceMinutes(emp, checkInStr, checkOutStr, dateStr) {
      const scheduledCode = getScheduledShiftForDate(emp, dateStr);
      if (['OFF','AL','SL','UL','Public','Vacation','Sick'].includes(scheduledCode)) {
        return { lateMinutes: 0, earlyMinutes: 0, totalMinutes: 0 };
      }
      const sh = state.shifts[scheduledCode] || SHIFT_META[scheduledCode] || SHIFT_META.A1;
      const startMin = parseTimeToMinutes(sh.start);
      const endMin = parseTimeToMinutes(sh.end);
      const inMin = parseTimeToMinutes(checkInStr);
      const outMin = parseTimeToMinutes(checkOutStr);

      let lateMinutes = 0;
      if (startMin !== null && inMin !== null && inMin > startMin) {
        lateMinutes = inMin - startMin;
      }

      let earlyMinutes = 0;
      if (endMin !== null && outMin !== null) {
        // Support overnight shifts if end <= start
        const effEnd = (startMin !== null && endMin <= startMin) ? endMin + 1440 : endMin;
        const effOut = (startMin !== null && endMin <= startMin && outMin < startMin) ? outMin + 1440 : outMin;
        if (effOut < effEnd) earlyMinutes = effEnd - effOut;
      }

      return { lateMinutes, earlyMinutes, totalMinutes: lateMinutes + earlyMinutes };
    }
    function getShiftWorkMinutes(scheduledCode, emp) {
      const sh = state.shifts[scheduledCode] || SHIFT_META[scheduledCode] || SHIFT_META.A1;
      const startMin = parseTimeToMinutes(sh?.start);
      const endMin = parseTimeToMinutes(sh?.end);
      const fallbackMin = Math.max(60, getEmployeeDailyHours(emp) * 60);
      if (startMin === null || endMin === null) return fallbackMin;
      let spanMin = endMin - startMin;
      if (spanMin <= 0) spanMin += 1440;
      const breakMin = Math.max(0, Number(state.config?.breakMinutes ?? 60));
      const workMin = spanMin > breakMin ? (spanMin - breakMin) : spanMin;
      return Math.max(60, workMin);
    }
    function computeLateDeductionForEntry(emp, checkInStr, dateStr, existingRec = null, checkOutStr = null) {
      const isPublicHoliday = (state.publicHolidays || []).some(h =>
        String(typeof h === 'string' ? h : h?.date || '').trim().slice(0, 10) === String(dateStr || '').trim().slice(0, 10)
      );
      if (isPublicHoliday) return 0;
      if (existingRec && existingRec.manualOverride) {
        return Number(existingRec.deduction || 0);
      }
      const scheduledCode = getScheduledShiftForDate(emp, dateStr);
      const outVal = checkOutStr !== null ? checkOutStr : (existingRec?.checkOut || '');
      const { totalMinutes } = computeAttendanceVarianceMinutes(emp, checkInStr, outVal, dateStr);
      if (totalMinutes <= 0) return 0;
      const dailyRate = emp.salary / 30;
      // Compute minute rate directly from the scheduled shift's actual duration (end - start - break)
      const shiftWorkMinutes = getShiftWorkMinutes(scheduledCode, emp);
      const minuteRate = dailyRate / shiftWorkMinutes;
      // Deduction from the 1st minute of lateness or early departure (capped monthly by config.maxLateDeductionPct)
      const units = totalMinutes * minuteRate;
      return +units.toFixed(2);
    }
    function getMonthlyLateDeductionCapped(emp, monthStr) {
      const monthKey = monthStr || '2026-12';
      const { rows } = getRosterRowsForMonth(emp, monthKey);
      const rawSum = rows.reduce((sum, row) => sum + Number(row.lateDeduction || 0), 0);
      const capPct = Number(state.config?.maxLateDeductionPct ?? 15);
      const capAmount = +((emp.salary * capPct) / 100).toFixed(2);
      const cappedSum = Math.min(rawSum, capAmount);
      return { rawSum: +rawSum.toFixed(2), cappedSum: +cappedSum.toFixed(2), capAmount, capPct, exceeded: rawSum > capAmount };
    }

    function computeEmployeePayroll(emp) {
      const cfg = state.config;
      const overtimePay = computeApprovedOvertimePay(emp);
      const gross = emp.salary + (emp.allowances || 0) + (emp.commission || 0) + overtimePay;
      const selMonth = (document.getElementById('payroll-month')?.value || '2026-12');
      const lateDed = getMonthlyLateDeductionCapped(emp, selMonth).cappedSum;
      const rosterRows = getRosterRowsForMonth(emp, selMonth).rows;
      const ulRows = rosterRows.filter(row => row.status === 'UL' && Number(row.unpaidDeduction || 0) > 0);
      const noShowRows = rosterRows.filter(row => row.status === 'No Show' && Number(row.unpaidDeduction || 0) > 0);
      const ulDeduction = +ulRows.reduce((sum, row) => sum + Number(row.unpaidDeduction || 0), 0).toFixed(2);
      const noShowDeduction = +noShowRows.reduce((sum, row) => sum + Number(row.unpaidDeduction || 0), 0).toFixed(2);
      const unpaidDeduction = +(ulDeduction + noShowDeduction).toFixed(2);
      const loanDed = state.loans.filter(l => l.empId === emp.id && l.remaining > 0).reduce((s, l) => s + Math.min(l.installment, l.remaining), 0);
      const insBase = Math.min(emp.salary, cfg.sscCap || 3000);
      const sscEmp = emp.sscStatus === 'مسجل' ? +(insBase * (cfg.sscEmp / 100)).toFixed(2) : 0;
      const sscComp = emp.sscStatus === 'مسجل' ? +(insBase * (cfg.sscComp / 100)).toFixed(2) : 0;
      const ins = emp.insurance === 'A' ? cfg.insA : (emp.insurance === 'B' ? cfg.insB : 0);
      const net = Math.max(0, +(gross - lateDed - unpaidDeduction - loanDed - sscEmp - ins).toFixed(2));
      return {
        gross,
        overtimePay,
        lateDed,
        ulDays: ulRows.length,
        ulDeduction,
        noShowDays: noShowRows.length,
        noShowDeduction,
        unpaidDeduction,
        loanDed,
        sscEmp,
        sscComp,
        ins,
        net
      };
    }

    function openPayslip(empId) {
      const emp = state.employees.find(e => e.id === empId); if (!emp) return;
      const p = computeEmployeePayroll(emp); const selMonth = (document.getElementById('payroll-month')?.value || '2026-12'); const lv = computeLeaveEntitlement(emp, selMonth);
      document.getElementById('payslip-body').innerHTML = `
        <div class="rounded-xl bg-slate-100 dark:bg-slate-800 p-3 text-xs"><strong>${emp.name}</strong> (${emp.id})</div>
        <div class="flex justify-between"><span>الراتب الأساسي</span><strong>${emp.salary} </strong></div>
        <div class="flex justify-between text-emerald-600"><span>البدلات</span><strong>+${emp.allowances||0} </strong></div>
        <div class="flex justify-between text-emerald-600"><span>العمولات</span><strong>+${emp.commission||0} </strong></div>
        <div class="flex justify-between text-emerald-600"><span>بدل ساعات إضافي</span><strong>+${p.overtimePay.toFixed(2)} </strong></div>
        <div class="flex justify-between text-rose-600"><span>خصم التأخير</span><strong>-${p.lateDed} </strong></div>
        <div class="flex justify-between text-rose-600"><span>أيام غير مدفوعة</span><strong>-${p.noShowDeduction.toFixed(2)} </strong></div>
        <div class="flex justify-between text-rose-600"><span>قسط السلفة</span><strong>-${p.loanDed} </strong></div>
        <div class="flex justify-between text-blue-600"><span>الضمان الاجتماعي</span><strong>-${p.sscEmp.toFixed(2)} </strong></div>
        <div class="flex justify-between"><span>التأمين الصحي</span><strong>-${p.ins} </strong></div>
        <div class="rounded-lg bg-indigo-50 dark:bg-indigo-950/50 px-3 py-2.5 text-xs space-y-1.5">
          <div class="flex justify-between"><span>رصيد العطل السنوي (${lv.monthlyRate.toFixed(3)}/شهر)</span><strong>${lv.remaining.toFixed(3)} يوم</strong></div>
          <div class="flex justify-between text-slate-600 dark:text-slate-300"><span dir="rtl">رصيد Public</span><strong>${formatLeaveDays(lv.publicRemaining)} يوم</strong></div>
        </div>
        <div class="flex justify-between border-t dark:border-slate-800 pt-2 font-extrabold text-base"><span>الصافي المستحق</span><span class="text-emerald-600">${p.net.toFixed(2)} </span></div>
      `;
      const m = document.getElementById('payslip-modal'); m.classList.remove('hidden'); m.classList.add('flex');
    }
    function closePayslip() { const m = document.getElementById('payslip-modal'); m.classList.add('hidden'); m.classList.remove('flex'); }

        function getAvatarSrc(emp) {
      if (emp && emp.photo && String(emp.photo).trim()) return String(emp.photo).trim();
      const name = (emp && emp.name ? String(emp.name).trim() : 'م');
      const initials = name.split(/\s+/).slice(0, 2).map(p => p[0] || '').join('') || 'م';
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="24" fill="#1e293b"/><circle cx="48" cy="36" r="16" fill="#475569"/><path d="M20 84c2-17 15-26 28-26s26 9 28 26" fill="#475569"/><text x="48" y="88" text-anchor="middle" font-family="Cairo,sans-serif" font-size="14" fill="#e2e8f0">${initials}</text></svg>`;
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    function openProfileModal(id, fromAlumni = false) {
      const emp = (fromAlumni ? state.alumni : state.employees).find(x => x.id === id); if (!emp) return;
      emp.evaluations = emp.evaluations || { semiAnnual: 0, annual: Number(emp.rating) || 0, notes: '' };
      document.getElementById('rec-emp-id').value = emp.id;
      document.getElementById('prof-name').textContent = `${emp.name} (${emp.id})`;
      const isAlumni = fromAlumni || emp.status === 'سابق';
      document.getElementById('eval-semi').disabled = isAlumni;
      document.getElementById('eval-annual').disabled = isAlumni;
      document.getElementById('eval-notes').disabled = isAlumni;
      const suggestedGrade = !emp.grade && typeof getSuggestedJobGrade === 'function' ? getSuggestedJobGrade(emp.role, emp.dept) : '';
      const gradeLabel = emp.grade ? `الدرجة ${emp.grade}` : `الدرجة غير محددة${suggestedGrade ? ` • اقتراح غير معتمد: ${suggestedGrade}` : ''}`;
      document.getElementById('prof-meta').textContent = `${getHotelDepartmentEn(emp.dept)} • ${emp.role} • ${gradeLabel} • Direct Manager: ${getHotelManagerEn(emp.dept, emp.manager || DEPT_MANAGERS[emp.dept])} • ${emp.status}`;

      const profPhoto = document.getElementById('prof-photo');
        const fallbackSrc = getAvatarSrc(emp);
        profPhoto.src = fallbackSrc;
        profPhoto.alt = emp.name || 'صورة الموظف';
        profPhoto.classList.remove('hidden');
        profPhoto.onerror = () => { profPhoto.onerror = null; profPhoto.src = fallbackSrc; };

      document.getElementById('prof-basic').innerHTML = [['الفرع',emp.branch||'غير محدد'],['الضمان',emp.sscNumber||'قيد التسجيل'],['تاريخ التسجيل في الضمان',formatDateDisplay(emp.sscRegistrationDate)],['الوطني',emp.nationalId||'—'],['IBAN',emp.iban||'—'],['بداية التوظيف',formatDateDisplay(emp.hireDate)],['انتهاء العقد',emp.contractType==='عقد محدد المدة'?formatDateDisplay(emp.contractEndDate||computeContractEndDate(emp.hireDate,emp.contractMonths||12)):'عقد دائم'],['ساعات العمل اليومية',`${getEmployeeDailyHours(emp)} ساعة`],['السكن',emp.address||'—'],['الشهادات',emp.certs||'—'],['التأمين',emp.insurance==='NONE'?'بدون':emp.insurance],['الراتب الأساسي',`${emp.salary} د.أ`]].map(([k,v])=>`<div class="rounded-xl bg-slate-50 dark:bg-slate-800 p-2.5"><div class="text-[10px] text-slate-500">${k}</div><div class="font-bold break-all">${v}</div></div>`).join('');

      document.getElementById('eval-semi').value = emp.evaluations.semiAnnual || '';
      document.getElementById('eval-annual').value = emp.evaluations.annual || '';
      document.getElementById('eval-notes').value = emp.evaluations.notes || '';
      const rate = getRaiseRateByScore(emp.evaluations.annual);
      const incAmt = +(emp.salary * rate).toFixed(2);
      document.getElementById('eval-raise-preview').textContent = `الزيادة السنوية المستحقة: ${(rate * 100).toFixed(1)}% (+${incAmt} د.أ)`;

      const lv = computeLeaveEntitlement(emp);
      const publicWorkedDates = typeof getPublicHolidayWorkedDates === "function"
        ? getPublicHolidayWorkedDates(emp)
        : [];
      const publicDetail = lv.publicDays > 0
        ? `${lv.publicDays} يوم حضور × ${formatLeaveDays(Number(state.config?.publicHolidayRate ?? 1.5))} = مستحق ${formatLeaveDays(lv.publicEarnedDays)} يوم\nمستخدم ${formatLeaveDays(lv.publicUsed)} يوم\nمتبقي ${formatLeaveDays(lv.publicRemaining)} يوم\n${publicWorkedDates.join("، ")}`
        : `لا يوجد دوام مسجل في عطلة رسمية\nمستخدم ${formatLeaveDays(lv.publicUsed)} يوم\nمتبقي ${formatLeaveDays(lv.publicRemaining)} يوم`;
      document.getElementById('prof-leave-stats').innerHTML = `
        <div>السنوية المتبقية: <strong>${formatLeaveDays(lv.remaining)}</strong> <span class="text-[10px] text-slate-500">(${formatLeaveDays(lv.accrued)}/${lv.annualEntitlement})</span></div>
        <div>العطل الرسمية Public: مستحق <strong>${formatLeaveDays(lv.publicEarnedDays)}</strong> • مستخدم <strong>${formatLeaveDays(lv.publicUsed)}</strong> • متبقي <strong>${formatLeaveDays(lv.publicRemaining)}</strong></div>
        <div class="text-[10px] text-indigo-500">${publicDetail}</div>
        <div>المرضية المتبقية: <strong>${lv.sickRemaining}</strong> <span class="text-[10px] text-slate-500">(مستخدم ${lv.sickUsed})</span></div>
        <div>رصيد سابق: <strong>${lv.opening}</strong></div>
        <div>المعادلة: <strong class="text-indigo-600">${lv.monthlyRate}/شهر</strong></div>
      `;
      document.getElementById('prof-leave-history').innerHTML = 'الإجازات: ' + (state.leaves.filter(l=>l.empId===emp.id).map(l=>`<span class="inline-block rounded border dark:border-slate-700 px-2 py-0.5 ml-1">${l.type} (${l.days} • ${l.status})</span>`).join('') || 'لا يوجد');
      const docs = emp.docs || [];
      document.getElementById('prof-docs-list').innerHTML = docs.map(d => `<div class="flex items-center justify-between rounded-lg border dark:border-slate-800 px-3 py-2"><div><span class="font-bold text-indigo-600">[${d.category}]</span> ${d.name}</div><div class="flex gap-2"><a href="${d.dataUrl}" download="${d.name}" class="text-emerald-600 font-bold">تحميل</a><button onclick="deleteEmployeeDoc('${emp.id}',${d.id})" class="text-rose-600 font-bold">حذف</button></div></div>`).join('') || '<div class="text-slate-400">لا توجد مرفقات مرفوعة</div>';
      document.getElementById('prof-loans').innerHTML = state.loans.filter(l=>l.empId===emp.id).map(l=>`<div>متبقي ${l.remaining} / ${l.total} د.أ</div>`).join('') || 'لا يوجد';
      document.getElementById('prof-assets').innerHTML = state.assets.filter(a=>a.empId===emp.id).map(a=>`<div>${a.name} (${a.status})</div>`).join('') || 'لا يوجد';
      document.getElementById('prof-comm').innerHTML = `<div>العمولة: ${emp.commission||0} د.أ • نصف سنوي: ${emp.evaluations.semiAnnual||'—'} • سنوي: ${emp.evaluations.annual||'—'}</div>`;

      const recs = emp.records || [];
      document.getElementById('prof-records').innerHTML = recs.map((r, i) => `
        <div class="rounded-lg border dark:border-slate-800 p-2.5 flex items-start justify-between gap-2">
          <div>
            <div class="font-bold text-indigo-600 dark:text-indigo-400">${r.type}</div>
            <div class="mt-0.5">${r.title}</div>
            ${r.fileName ? `<a href="${safeUrl(r.fileData)}" download="${escapeHtml(r.fileName)}" class="mt-1 inline-block text-emerald-600 font-bold underline">📎 ${escapeHtml(r.fileName)}</a>` : ''}
          </div>
          <button onclick="deleteHRRecord('${emp.id}',${i})" class="no-print text-rose-600 font-bold">✕</button>
        </div>
      `).join('') || '<div class="text-slate-400">لا توجد سجلات أو رسائل توجيه</div>';

      const m = document.getElementById('profile-modal'); m.classList.remove('hidden'); m.classList.add('flex');
    }
    function closeProfileModal() { const m = document.getElementById('profile-modal'); m.classList.add('hidden'); m.classList.remove('flex'); }

    function saveEmployeeEvaluation() {
      if (!hasPerm('emp_write')) return showToast('لا تملك صلاحية حفظ التقييم', false);
      const empId = document.getElementById('rec-emp-id').value;
      const emp = state.employees.find(e => e.id === empId); if (!emp) return;
      const semi = Math.min(5, Math.max(1, Number(document.getElementById('eval-semi').value) || 0));
      const annual = Math.min(5, Math.max(1, Number(document.getElementById('eval-annual').value) || 0));
      const notes = document.getElementById('eval-notes').value.trim();
      emp.evaluations = { semiAnnual: semi, annual, notes };
      emp.rating = String(annual || semi || emp.rating);
      appendAudit('تحديث تقييم دوري', `${emp.name} (${emp.id}) — نصف سنوي: ${semi}, سنوي: ${annual}`);
      if (saveState()) { openProfileModal(emp.id); showToast('تم حفظ التقييم'); }
    }

    function applyAnnualRaise() {
      if (!hasPerm('payroll_approve')) return showToast('لا تملك صلاحية تطبيق الزيادة السنوية', false);
      const empId = document.getElementById('rec-emp-id').value;
      const emp = state.employees.find(e => e.id === empId); if (!emp) return;
      const annual = Number(document.getElementById('eval-annual').value) || Number(emp.evaluations?.annual) || 0;
      const rate = getRaiseRateByScore(annual);
      if (rate <= 0) return showToast('التقييم السنوي أقل من الحد المؤهل للزيادة السنوية', false);
      const oldSal = emp.salary;
      const newSal = Math.round(oldSal * (1 + rate));
      if (!confirm(`تطبيق زيادة سنوية ${(rate * 100).toFixed(1)}% على (${emp.name}) من ${oldSal} إلى ${newSal} د.أ؟`)) return;
      emp.salary = newSal;
      emp.evaluations = { ...(emp.evaluations || {}), annual, notes: document.getElementById('eval-notes').value.trim() };
      appendAudit('زيادة سنوية حسب التقييم', `${emp.name} (${emp.id}): ${oldSal} -> ${newSal} د.أ (${(rate*100).toFixed(1)}%)`);
      if (saveState()) { renderAll(); openProfileModal(emp.id); showToast(`تم تحديث الراتب إلى ${newSal} د.أ`); }
    }

    function addHRRecord(ev) {
      if (!hasPerm('emp_write')) { ev.preventDefault(); return showToast('لا تملك صلاحية إضافة سجل HR', false); }
      ev.preventDefault();
      const emp = state.employees.find(e => e.id === document.getElementById('rec-emp-id').value); if (!emp) return;
      const type = document.getElementById('rec-type').value;
      const title = document.getElementById('rec-title').value.trim();
      const fileInput = document.getElementById('rec-file');
      const file = fileInput.files?.[0];
      emp.records = emp.records || [];
      const pushRecord = (fileName = '', fileData = '') => {
        emp.records.unshift({ type, title, fileName, fileData, date: '2026-12-21' });
        appendAudit('إضافة سجل HR', `${emp.name} (${emp.id}) — ${type}: ${title}`);
        if (saveState()) {
          document.getElementById('rec-title').value = '';
          fileInput.value = '';
          openProfileModal(emp.id);
          showToast('تمت إضافة السجل');
        }
      };
      if (file) {
        const reader = new FileReader();
        reader.onload = () => pushRecord(file.name, String(reader.result || ''));
        reader.readAsDataURL(file);
      } else {
        pushRecord();
      }
    }
    function deleteHRRecord(empId, idx) {
      if (!hasPerm('emp_write')) return showToast('لا تملك صلاحية حذف سجل HR', false);
      const emp = state.employees.find(e => e.id === empId); if (!emp) return;
      emp.records.splice(idx, 1);
      saveState(); openProfileModal(emp.id);
    }

    function computeSettlementPreview(emp, lastDayStr, reason, manualAdj, includeGratuity) {
      const lastStr = /^\d{4}-\d{2}-\d{2}$/.test(String(lastDayStr || '').trim().slice(0, 10))
        ? String(lastDayStr).trim().slice(0, 10)
        : '2026-12-21';
      const lastMonth = lastStr.slice(0, 7);
      const lastDayNum = Number(lastStr.slice(8, 10));
      const hireStr = /^\d{4}-\d{2}-\d{2}$/.test(String(emp?.hireDate || '').trim().slice(0, 10))
        ? String(emp.hireDate).trim().slice(0, 10)
        : '';
      let dayOfMonth = Math.min(30, Math.max(1, lastDayNum || 21));
      if (hireStr && hireStr.slice(0, 7) === lastMonth) {
        const hireDayNum = Number(hireStr.slice(8, 10));
        dayOfMonth = Math.max(0, lastDayNum - hireDayNum + 1);
      } else if (hireStr && hireStr > lastStr) {
        dayOfMonth = 0;
      }
      const workDaysPay = +((emp.salary / 30) * dayOfMonth).toFixed(2);
      const empForLeave = { ...emp, exitDate: lastStr };
      const lv = computeLeaveEntitlement(empForLeave, lastMonth);
      const leavePay = lv.encashmentValue;
      const overtimePay = computeApprovedOvertimePay(emp);
      const commPay = Number(emp.commission || 0);
      const years = getTenureYears(emp.hireDate);
      const gratuity = (includeGratuity && emp.sscStatus !== 'مسجل') ? +(emp.salary * Math.max(1, years)).toFixed(2) : 0;

      // Social Security 16-day rule: deduct employee share only if registered AND worked >= 16 days in exit month
      const sscEmpPct = Number(state.config?.sscEmp ?? 7.5);
      const sscCap = Number(state.config?.sscCap ?? 3000);
      const sscEligible = emp.sscStatus === 'مسجل' && dayOfMonth >= 16;
      const sscDeduction = sscEligible ? +(Math.min(Number(emp.salary || 0), sscCap) * (sscEmpPct / 100)).toFixed(2) : 0;

      // Probation check (Art. 35: first 90 days)
      let serviceDays = 0;
      if (hireStr) {
        serviceDays = Math.max(0, Math.floor((new Date(`${lastStr}T00:00:00`) - new Date(`${hireStr}T00:00:00`)) / 86400000) + 1);
      }
      const inProbation = hireStr ? serviceDays <= 90 : (emp.status !== 'مثبّت');

      // Payment deadline (Art. 46: within 7 days of exit date)
      const dueDateObj = new Date(`${lastStr}T00:00:00`);
      dueDateObj.setDate(dueDateObj.getDate() + 7);
      const payDueDate = `${dueDateObj.getFullYear()}-${String(dueDateObj.getMonth() + 1).padStart(2, '0')}-${String(dueDateObj.getDate()).padStart(2, '0')}`;

      const remainingLoans = state.loans.filter(l => l.empId === emp.id && l.remaining > 0).reduce((s, l) => s + Number(l.remaining || 0), 0);
      const openAssets = state.assets.filter(a => a.empId === emp.id && a.status === 'في العهدة');
      const grossEntitlement = +(workDaysPay + leavePay + overtimePay + commPay + gratuity + Number(manualAdj || 0)).toFixed(2);
      const netSettlement = +(grossEntitlement - sscDeduction - remainingLoans).toFixed(2);
      const uncoveredDebt = netSettlement < 0 ? Math.abs(netSettlement) : 0;
      return { dayOfMonth, workDaysPay, leavePay, overtimePay, commPay, gratuity, sscEligible, sscDeduction, sscEmpPct, inProbation, serviceDays, payDueDate, remainingLoans, openAssets, grossEntitlement, netSettlement, uncoveredDebt };
    }
    function renderSettlementPreview() {
      const id = document.getElementById('off-emp-id').value;
      const fromAlumni = document.getElementById('off-from-alumni').value === '1';
      const emp = (fromAlumni ? state.alumni : state.employees).find(x => x.id === id);
      if (!emp) return;
      const lastDay = document.getElementById('off-last-day').value || '2026-12-21';
      const reason = document.getElementById('off-reason').value;
      const adj = Number(document.getElementById('off-manual-adj').value) || 0;
      const incGrat = document.getElementById('off-gratuity-chk').checked;
      const targetMonth = document.getElementById('off-month').value || '2026-12';
      const isLocked = (state.config.lockedMonths || []).includes(targetMonth);
      const p = computeSettlementPreview(emp, lastDay, reason, adj, incGrat);
      const lastStr = /^\d{4}-\d{2}-\d{2}$/.test(String(lastDay || '').trim().slice(0, 10)) ? String(lastDay).trim().slice(0, 10) : '2026-12-21';
      const empForLeave = { ...emp, exitDate: lastStr };
      const lv = computeLeaveEntitlement(empForLeave, lastStr.slice(0, 7));
      const dailyRate = (Number(emp.salary || 0) / 30);
      document.getElementById('off-preview-box').innerHTML = `
        <div class="rounded-lg bg-white dark:bg-slate-900/80 border dark:border-slate-700/70 px-3 py-2 mb-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
          <div>الراتب الأساسي: <strong class="text-slate-900 dark:text-white">${Number(emp.salary || 0).toFixed(2)} د.أ</strong></div>
          <div>الأجر اليومي: <strong class="text-slate-900 dark:text-white">${dailyRate.toFixed(2)} د.أ</strong></div>
          <div>تاريخ التعيين: <strong class="font-mono date-ltr text-slate-900 dark:text-white" dir="ltr">${escapeHtml(formatDateDisplay(emp.hireDate))}</strong></div>
        </div>
        <div class="flex justify-between"><span>راتب أيام العمل (${p.dayOfMonth}/30)</span><strong>${p.workDaysPay.toFixed(2)} د.أ</strong></div>
        <div class="flex justify-between"><span>بدل رصيد الإجازات (${formatLeaveDays(lv.remaining)} يوم)</span><strong>${p.leavePay.toFixed(2)} د.أ</strong></div>
        <div class="flex justify-between"><span>بدل ساعات إضافي</span><strong>${p.overtimePay.toFixed(2)} د.أ</strong></div>
        <div class="flex justify-between"><span>العمولات</span><strong>${p.commPay.toFixed(2)} د.أ</strong></div>
        <div class="flex justify-between"><span>مكافأة نهاية الخدمة (غير مشمول بالضمان)</span><strong>${p.gratuity.toFixed(2)} د.أ</strong></div>
        <div class="flex justify-between"><span>تعديل يدوي / بدل إنذار</span><strong>${adj >= 0 ? '+' : ''}${adj.toFixed(2)} د.أ</strong></div>
        <div class="flex justify-between ${p.sscEligible ? 'text-blue-600' : 'text-slate-500'}"><span>اقتطاع الضمان الاجتماعي (${p.sscEligible ? `${p.sscEmpPct}% • ≥16 يوم` : (emp.sscStatus === 'مسجل' ? 'معفى — ≤15 يوم' : 'غير مسجل')})</span><strong>-${p.sscDeduction.toFixed(2)} د.أ</strong></div>
        <div class="flex justify-between text-rose-600"><span>إجمالي السلف المتبقية</span><strong>-${p.remainingLoans.toFixed(2)} د.أ</strong></div>
        <div class="flex justify-between border-t dark:border-slate-700 pt-1.5 font-extrabold text-sm"><span>صافي التسوية</span><span class="${p.netSettlement>=0?'text-emerald-600':'text-rose-600'}">${p.netSettlement.toFixed(2)} د.أ</span></div>
        <div class="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] flex flex-wrap justify-between gap-2">
          <span>مهلة الصرف القانونية (المادة 46): <strong class="font-mono date-ltr" dir="ltr">${formatDateDisplay(p.payDueDate)}</strong> (خلال 7 أيام)</span>
          ${p.inProbation ? '<span class="text-emerald-600 font-bold">فترة تجربة (المادة 35) — بدون إشعار أو تعويض</span>' : ''}
        </div>
        ${p.uncoveredDebt > 0 ? `<div class="rounded-lg bg-rose-100 dark:bg-rose-950 px-2.5 py-1.5 font-bold text-rose-700 dark:text-rose-300">⚠️ دين غير مغطى بالمستحقات: ${p.uncoveredDebt.toFixed(2)} د.أ</div>` : ''}
        ${p.openAssets.length ? `<div class="rounded-lg bg-amber-100 dark:bg-amber-950 px-2.5 py-1.5 font-bold text-amber-800 dark:text-amber-300">📦 عهد غير مرجعة (${p.openAssets.length}): ${p.openAssets.map(a=>a.name).join('، ')}</div>` : ''}
        ${isLocked ? `<div class="rounded-lg bg-indigo-100 dark:bg-indigo-950 px-2.5 py-1.5 font-bold text-indigo-800 dark:text-indigo-300">🔒 شهر ${targetMonth} مقفل — ستُرحّل التسوية إلى أول شهر مفتوح مع تنبيه لمراجعة الأيام الزائدة.</div>` : ''}
      `;
    }
    const RESIGNATION_NOTICE_REASON = 'استقالة (إنذار شهر)';
    const IMMEDIATE_RESIGNATION_REASON = 'استقالة فورية (مقبولة)';
    function getLocalDateValue() {
      const date = new Date();
      date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
      return date.toISOString().slice(0, 10);
    }
    function updateOffboardForm() {
      const id = document.getElementById('off-emp-id').value;
      const fromAlumni = document.getElementById('off-from-alumni').value === '1';
      const emp = (fromAlumni ? state.alumni : state.employees).find(x => x.id === id);
      if (!emp) return;
      const reason = document.getElementById('off-reason').value;
      const isNotice = reason === RESIGNATION_NOTICE_REASON;
      const isImmediateResignation = reason === IMMEDIATE_RESIGNATION_REASON;
      const noticePending = !fromAlumni && Boolean(emp.resignationNoticeDate);
      const noticeWrap = document.getElementById('off-notice-date-wrap');
      const noticeDate = document.getElementById('off-notice-start');
      const lastDayLabel = document.getElementById('off-last-day-label');
      const title = document.getElementById('off-modal-title');
      const description = document.getElementById('off-modal-desc');
      const submit = document.getElementById('off-submit-btn');

      noticeWrap.classList.toggle('hidden', !isNotice || fromAlumni);
      noticeDate.required = isNotice && !fromAlumni;
      noticeDate.disabled = noticePending;
      if (isNotice && !noticeDate.value) noticeDate.value = getLocalDateValue();
      if (isImmediateResignation && !fromAlumni && !document.getElementById('off-last-day').value) {
        document.getElementById('off-last-day').value = getLocalDateValue();
      }
      lastDayLabel.textContent = isNotice && !noticePending
        ? 'آخر يوم عمل المتوقع'
        : (isImmediateResignation ? 'آخر يوم عمل فعلي' : 'آخر يوم عمل');

      if (!fromAlumni) {
        title.textContent = noticePending && isNotice
          ? 'متابعة إنذار الاستقالة'
          : (noticePending ? 'إنهاء خدمة خلال الإنذار' : (isImmediateResignation ? 'قبول استقالة فورية' : (isNotice ? 'قبول استقالة بإنذار شهر' : 'إنهاء خدمة الموظف')));
        if (noticePending && isNotice) {
          description.textContent = `الموظف ما زال نشطًا خلال الإنذار. عند حلول آخر يوم عمل انقله للسابقين لمراجعة التسوية.`;
          submit.textContent = 'نقل للتسوية';
        } else if (isNotice) {
          description.textContent = 'بعد قبول الاستقالة، سيبقى الموظف في لوحة الموظفين حتى آخر يوم الإنذار، ثم يُنقل للتسوية.';
          submit.textContent = 'تسجيل الإنذار';
        } else if (isImmediateResignation) {
          description.textContent = 'بعد تأكيد قبول الاستقالة الفورية وتاريخ آخر دوام، سيُنقل الموظف مباشرة إلى السابقين للتسوية.';
          submit.textContent = 'قبول الاستقالة ونقل للتسوية';
        } else {
          description.textContent = 'سيُنقل الملف إلى لوحة السابقين مباشرة، ثم تُجرى التسوية النهائية من هناك.';
          submit.textContent = 'نقل الملف';
        }
      }
    }
    function openOffboardModal(id, fromAlumni = false) {
      const emp = (fromAlumni ? state.alumni : state.employees).find(x=>x.id===id); if(!emp)return;
      document.getElementById('off-emp-id').value=id;
      document.getElementById('off-from-alumni').value = fromAlumni ? '1' : '0';
      document.getElementById('off-emp-label').textContent=`${emp.name} (${emp.id}) • راتب ${emp.salary} د.أ • ضمان: ${emp.sscStatus}`;
      document.getElementById('off-reason').value = emp.resignationNoticeDate
        ? RESIGNATION_NOTICE_REASON
        : (emp.exitReason || RESIGNATION_NOTICE_REASON);
      document.getElementById('off-notice-start').value = emp.resignationNoticeDate || getLocalDateValue();
      document.getElementById('off-last-day').value = fromAlumni
        ? (emp.exitDate || emp.plannedExitDate || '')
        : (emp.resignationNoticeDate ? (emp.plannedExitDate || '') : (emp.exitDate || ''));
      document.getElementById('off-month').value = document.getElementById('payroll-month')?.value || getLocalDateValue().slice(0, 7);
      document.getElementById('off-manual-adj').value = 0;
      document.getElementById('off-gratuity-chk').checked = false;

      const titleEl = document.getElementById('off-modal-title');
      const descEl = document.getElementById('off-modal-desc');
      const fieldsEl = document.getElementById('off-settlement-fields');
      const previewEl = document.getElementById('off-preview-box');
      const submitBtn = document.getElementById('off-submit-btn');

      if (fromAlumni) {
        if (titleEl) titleEl.textContent = 'تسوية نهاية الخدمة';
        if (descEl) descEl.textContent = 'راجع تفاصيل التسوية النهائية واضغط "تأكيد التسوية" لإغلاق المستحقات والسلف.';
        if (fieldsEl) fieldsEl.classList.remove('hidden');
        if (previewEl) previewEl.classList.remove('hidden');
        if (submitBtn) submitBtn.textContent = 'تأكيد التسوية';
        renderSettlementPreview();
      } else {
        if (fieldsEl) fieldsEl.classList.add('hidden');
        if (previewEl) previewEl.classList.add('hidden');
      }
      updateOffboardForm();
      const m=document.getElementById('offboard-modal'); m.classList.remove('hidden'); m.classList.add('flex');
    }
    function closeOffboardModal() { const m=document.getElementById('offboard-modal'); m.classList.add('hidden'); m.classList.remove('flex'); }
    function confirmOffboard(ev) {
      ev.preventDefault();
      if (!hasPerm('emp_archive')) return showToast('لا تملك صلاحية نقل أو تسوية الموظف', false);
      const id=document.getElementById('off-emp-id').value;
      const fromAlumni = document.getElementById('off-from-alumni').value === '1';
      if (!fromAlumni) {
        const idx=state.employees.findIndex(x=>x.id===id);
        if(idx===-1)return;
        const activeEmp = state.employees[idx];
        const reason = document.getElementById('off-reason').value;
        const lastDay = document.getElementById('off-last-day').value;
        if (reason === RESIGNATION_NOTICE_REASON && !activeEmp.resignationNoticeDate) {
          const noticeDate = document.getElementById('off-notice-start').value;
          if (!noticeDate || !lastDay) return showToast('أدخل تاريخ استلام الاستقالة وآخر يوم عمل المتوقع', false);
          if (lastDay < noticeDate) return showToast('آخر يوم عمل لا يمكن أن يسبق تاريخ استلام الاستقالة', false);
          if (!confirm(`هل تم قبول استقالة (${activeEmp.name}) مع إنذار حتى ${formatDateDisplay(lastDay)}؟`)) return;
          activeEmp.resignationNoticeDate = noticeDate;
          activeEmp.plannedExitDate = lastDay;
          appendAudit('قبول استقالة بإنذار شهر', `${activeEmp.name} (${id}) — من ${formatDateDisplay(noticeDate)} حتى ${formatDateDisplay(lastDay)}`);
          if (!saveState()) return;
          closeOffboardModal(); renderAll();
          showToast('تم تسجيل الإنذار، وبقي الموظف في لوحة الموظفين');
          return;
        }
        if (activeEmp.resignationNoticeDate && reason === RESIGNATION_NOTICE_REASON) {
          if (!lastDay || lastDay < activeEmp.resignationNoticeDate) return showToast('تحقق من تاريخ آخر يوم عمل', false);
          if (lastDay < activeEmp.plannedExitDate) return showToast('آخر يوم عمل يسبق نهاية الإنذار المسجلة؛ راجع تاريخ الإنذار أو سبب النقل', false);
          if (lastDay > getLocalDateValue()) return showToast('لا يمكن نقل الموظف قبل حلول آخر يوم عمل', false);
          if (!confirm(`هل انتهى إنذار الاستقالة للموظف (${activeEmp.name})؟ سيتم نقله إلى السابقين للتسوية.`)) return;
        }
        if (reason === IMMEDIATE_RESIGNATION_REASON) {
          if (!lastDay) return showToast('أدخل آخر يوم عمل فعلي', false);
          if (lastDay > getLocalDateValue()) return showToast('الاستقالة الفورية تتطلب تاريخ آخر دوام اليوم أو قبله', false);
          if (!confirm(`هل قُبلت الاستقالة الفورية للموظف (${activeEmp.name})؟ سيتم نقله للتسوية بتاريخ ${formatDateDisplay(lastDay)}.`)) return;
        }
        const [emp]=state.employees.splice(idx,1);
        emp.status='سابق';
        emp.exitReason=reason;
        emp.exitDate=lastDay;
        if (reason !== RESIGNATION_NOTICE_REASON) {
          delete emp.resignationNoticeDate;
          delete emp.plannedExitDate;
        }
        state.alumni = state.alumni || [];
        state.alumni.unshift(emp);
        appendAudit(reason === IMMEDIATE_RESIGNATION_REASON ? 'قبول استقالة فورية ونقل للتسوية' : 'نقل إلى السابقين', `${emp.name} (${id}) — ${emp.exitReason} (${formatDateDisplay(emp.exitDate)})`);
        saveState(); closeOffboardModal(); renderAll();
        showToast('تم نقل الملف إلى لوحة السابقين — يمكنك عمل التسوية من هناك');
        return;
      }
      const emp = state.alumni.find(x => x.id === id);
      if (!emp) return;
      emp.exitReason = document.getElementById('off-reason').value;
      emp.exitDate = document.getElementById('off-last-day').value;
      const adj = Number(document.getElementById('off-manual-adj').value) || 0;
      const incGrat = document.getElementById('off-gratuity-chk').checked;
      const targetMonth = document.getElementById('off-month').value || '2026-12';
      const p = computeSettlementPreview(emp, emp.exitDate, emp.exitReason, adj, incGrat);
      state.settlements = state.settlements || [];
      state.settlements.unshift({ empId: emp.id, month: targetMonth, netSettlement: p.netSettlement, uncoveredDebt: p.uncoveredDebt, note: document.getElementById('off-note').value.trim(), date: new Date().toISOString().slice(0,10) });
      state.loans.forEach(l => { if (l.empId === emp.id) l.remaining = 0; });
      appendAudit('تسوية نهاية خدمة', `${emp.name} (${id}) — صافي ${p.netSettlement.toFixed(2)} د.أ`);
      saveState(); closeOffboardModal(); renderAll(); showToast('تم حفظ تسوية نهاية الخدمة');
    }

    function openEmployeeAlertFilter(filter) {
      const alertFilter = document.getElementById('emp-alert-filter');
      if (!alertFilter) return switchTab('employees');
      alertFilter.value = filter;
      ['emp-search', 'emp-dept-filter', 'emp-branch-filter', 'emp-shift-filter', 'emp-status-filter'].forEach(id => {
        const control = document.getElementById(id);
        if (control) control.value = id === 'emp-search' ? '' : 'ALL';
      });
      switchTab('employees');
      renderEmployees();
    }
    function renderEmployees() {
      const gradeSelect = document.getElementById('emp-grade-filter');
      const selectedGrade = gradeSelect?.value || 'ALL';
      const grades = [...new Set([
        ...(state.jobLadder || []).map(item => item.grade),
        ...state.employees.map(employee => employee.grade).filter(Boolean)
      ])];
      if (gradeSelect) {
        gradeSelect.innerHTML = '<option value="ALL">كل الدرجات</option><option value="__unassigned__">درجة غير محددة</option>'
          + grades.map(grade => `<option value="${escapeHtml(grade)}">${escapeHtml(grade)}</option>`).join('');
        gradeSelect.value = selectedGrade === '__unassigned__' || grades.includes(selectedGrade) ? selectedGrade : 'ALL';
      }
      const gradeFilter = gradeSelect?.value || 'ALL';
      const q=(document.getElementById('emp-search').value||'').trim().toLowerCase(), d=document.getElementById('emp-dept-filter').value, branch=document.getElementById('emp-branch-filter').value, sh=document.getElementById('emp-shift-filter').value, st=document.getElementById('emp-status-filter').value, alertFilter=document.getElementById('emp-alert-filter')?.value||'ALL';
      const employees = state.employees.filter(e=>{
        const probation = getProbationState(e);
        const alertMatch = alertFilter==='ALL'
          || (alertFilter==='probation' && probation.phase!=='confirmed')
          || (alertFilter==='probation-review' && (probation.phase==='warning_2w'||probation.phase==='due'))
          || (alertFilter==='notice' && Boolean(e.resignationNoticeDate));
        const numericSearch = /^\d+$/.test(q);
        const matchesSearch = !q
          ? true
          : numericSearch
            ? (
                String(e.id || '').toLowerCase() === q
                || String(e.sscNumber || '').includes(q)
              )
            : (
                e.name.toLowerCase().includes(q)
                || String(e.id || '').toLowerCase().includes(q)
                || (e.sscNumber || '').includes(q)
                || (e.contractType || '').includes(q)
                || (e.branch || '').toLowerCase().includes(q)
                || (e.role || '').toLowerCase().includes(q)
                || (e.grade || '').toLowerCase().includes(q)
              );
        return alertMatch&&matchesSearch&&(d==='ALL'||e.dept===d)&&(branch==='ALL'||(branch==='UNASSIGNED'?!e.branch:e.branch===branch))&&(sh==='ALL'||e.shift===sh)&&(st==='ALL'||e.status===st)&&(gradeFilter==='ALL'||(gradeFilter==='__unassigned__'?!e.grade:e.grade===gradeFilter));
      }).sort((a, b) => {
        const aId = Number(String(a.id || '').replace(/\D/g, '')) || Number.MAX_SAFE_INTEGER;
        const bId = Number(String(b.id || '').replace(/\D/g, '')) || Number.MAX_SAFE_INTEGER;
        if (aId !== bId) return aId - bId;
        return String(a.id || '').localeCompare(String(b.id || ''), undefined, { numeric: true });
      });
      const unassignedBranches = state.employees.filter(e => !String(e.branch || '').trim()).length;
      document.getElementById('emp-branch-summary').textContent = `إجمالي بلا فرع: ${unassignedBranches}`;
      const unassignedGrades = state.employees.filter(e => !String(e.grade || '').trim()).length;
      const gradeSummary = document.getElementById('emp-grade-summary');
      if (gradeSummary) gradeSummary.textContent = `درجات بانتظار المراجعة: ${unassignedGrades}`;
      if (!employees.length) {
        document.getElementById('employees-tbody').innerHTML = '<tr><td colspan="10" class="px-4 py-8 text-center text-slate-400">لا يوجد موظفون مطابقون للفلاتر المحددة</td></tr>';
        return;
      }
      document.getElementById('employees-tbody').innerHTML = employees.map(e=>{
        const payrollMonth = document.getElementById('payroll-month')?.value || '2026-12';
        const lv = computeLeaveEntitlement(e, payrollMonth);
        const prob = getProbationState(e);
        const badge = prob.phase === 'due'
          ? '<span class="rounded bg-rose-100 dark:bg-rose-950 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">انتهت 3 أشهر</span>'
          : (prob.phase === 'warning_2w' ? `<span class="rounded bg-amber-100 dark:bg-amber-950 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">متبقي ${prob.daysLeft}ي للتثبيت</span>` : '');
        const probationDates = prob.phase !== 'confirmed' && prob.lastDay
          ? `<div class="text-[10px] font-bold text-slate-500">آخر يوم تجربة: <span class="font-mono date-ltr" dir="ltr">${escapeHtml(formatDateDisplay(prob.lastDay))}</span></div><div class="text-[10px] font-bold text-slate-500">موعد التثبيت: <span class="font-mono date-ltr" dir="ltr">${escapeHtml(formatDateDisplay(prob.confirmationDate))}</span></div>`
          : '';
        const noticeBadge = e.resignationNoticeDate
          ? `<div class="rounded bg-amber-100 px-1.5 py-1 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">إنذار ${escapeHtml(formatDateDisplay(e.resignationNoticeDate))} — ${escapeHtml(formatDateDisplay(e.plannedExitDate))}</div>`
          : '';
        const branchName = String(e.branch || '').trim();
        const suggestedGrade = !e.grade && typeof getSuggestedJobGrade === 'function' ? getSuggestedJobGrade(e.role, e.dept) : '';
        const gradeCell = e.grade
          ? `<span class="rounded bg-indigo-50 px-2 py-1 font-mono font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">${escapeHtml(e.grade)}</span>`
          : `<span class="text-slate-500">غير محدد</span>${suggestedGrade ? `<div class="mt-1 text-[10px] text-amber-700 dark:text-amber-300">اقتراح: ${escapeHtml(suggestedGrade)}</div>${hasPerm('emp_write') ? `<button onclick="approveSuggestedEmployeeGrade('${escapeHtml(e.id)}')" class="mt-1 rounded bg-indigo-50 px-2 py-1 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">اعتماد الاقتراح</button>` : ''}` : '<div class="mt-1 text-[10px] text-slate-400">يحتاج مراجعة يدوية</div>'}`;
        return `<tr><td class="sticky-col bg-white dark:bg-slate-900 px-4 py-3"><div class="flex items-center gap-2.5"><img src="${getAvatarSrc(e)}" alt="${e.name}" class="h-9 w-9 rounded-xl object-cover shrink-0 border dark:border-slate-700" /><div><div class="font-bold">${e.name}</div><span class="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300 font-mono" dir="ltr" title="الرقم الوظيفي">${e.id}</span><div class="mt-1 text-xs text-slate-500">${e.role}</div></div></div></td><td class="px-4 py-3 text-xs">${gradeCell}</td><td class="px-4 py-3"><div class="font-bold">${getHotelDepartmentEn(e.dept)}</div><div class="text-xs text-slate-500">Manager: ${getHotelManagerEn(e.dept, e.manager || DEPT_MANAGERS[e.dept])}</div></td><td class="px-4 py-3 text-xs">${branchName?escapeHtml(branchName):'<span title="لم يُحدّد الفرع" class="text-slate-400">—</span>'}</td><td class="px-4 py-3 text-xs">${e.contractType||'دائم'}${e.contractType==='عقد محدد المدة' && (e.contractEndDate||e.hireDate)?`<div class="text-[11px] text-slate-500 font-mono date-ltr" dir="ltr">ينتهي: ${escapeHtml(formatDateDisplay(e.contractEndDate||computeContractEndDate(e.hireDate,e.contractMonths||12)))}</div>`:``}</td><td class="px-4 py-3 font-mono text-xs">${e.sscNumber||'<span class="text-amber-600 font-sans font-bold">قيد التسجيل</span>'}</td><td class="px-4 py-3 text-xs"><div class="flex flex-wrap gap-1.5 tabular-nums"><span title="الإجازة السنوية المتبقية" class="rounded bg-slate-100 px-1.5 py-1 dark:bg-slate-800">سنوية <b>${formatLeaveDays(lv.remaining)}</b></span><span title="الرصيد المتبقي من العطل الرسمية" class="rounded bg-indigo-50 px-1.5 py-1 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">رسمية <b>${formatLeaveDays(lv.publicRemaining)}</b></span><span title="الإجازة المرضية المتبقية" class="rounded bg-emerald-50 px-1.5 py-1 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">مرضية <b>${formatLeaveDays(lv.sickRemaining)}</b></span></div></td><td class="px-4 py-3 font-bold tabular-nums">${e.salary} د.أ</td><td class="px-4 py-3 text-xs space-y-1"><div>${e.status}</div>${badge}${probationDates}${noticeBadge}</td><td class="px-4 py-3 text-center whitespace-nowrap"><select aria-label="إجراءات ${escapeHtml(e.name)}" onchange="handleEmployeeAction(this,'${escapeHtml(e.id)}')" class="rounded-lg border dark:border-slate-700 dark:bg-slate-800 px-2 py-1.5 text-xs font-bold"><option value="">إجراءات</option><option value="profile">عرض الملف</option><option value="edit">تعديل الملف</option>${e.status!=='مثبّت'?'<option value="confirm">تثبيت الموظف</option>':''}<option value="offboard">${e.resignationNoticeDate?'متابعة الإنذار':'استقالة'}</option></select></td></tr>`;
      }).join('');
    }
    function handleEmployeeAction(select, id) {
      const action = select.value;
      select.value = '';
      if (action === 'profile') openProfileModal(id);
      else if (action === 'edit') openEmployeeModal(id);
      else if (action === 'confirm') confirmEmployee(id);
      else if (action === 'offboard') openOffboardModal(id);
    }
    function renderAlumni() {
      const q=(document.getElementById('alumni-search')?.value||'').trim().toLowerCase(), rf=document.getElementById('alumni-reason-filter')?.value||'ALL';
      document.getElementById('alumni-tbody').innerHTML=(state.alumni||[]).filter(e=>(!q||e.name.toLowerCase().includes(q))&&(rf==='ALL'||e.exitReason===rf)).map(e=>{
        const settled = (state.settlements||[]).some(s=>s.empId===e.id);
        return `<tr><td class="sticky-col bg-white dark:bg-slate-900 px-4 py-3 font-bold"><div class="flex items-center gap-2.5"><img src="${getAvatarSrc(e)}" alt="${escapeHtml(e.name)}" class="h-8 w-8 rounded-xl object-cover shrink-0 border dark:border-slate-700" /><div><span>${escapeHtml(e.name)}</span><span class="mt-1 block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300 font-mono" dir="ltr">${escapeHtml(e.id)}</span></div></div></td><td class="px-4 py-3">${escapeHtml(e.dept)}</td><td class="px-4 py-3 font-mono text-xs">${escapeHtml(e.sscNumber||'—')}</td><td class="px-4 py-3 text-xs font-mono date-ltr" dir="ltr">${formatDateDisplay(e.hireDate)}</td><td class="px-4 py-3 text-xs font-bold text-rose-600 font-mono date-ltr" dir="ltr">${formatDateDisplay(e.exitDate)}</td><td class="px-4 py-3 text-xs">${escapeHtml(e.exitReason)}</td><td class="px-4 py-3 text-center whitespace-nowrap"><button onclick="openEmployeeArchive('${escapeHtml(e.id)}')" class="rounded bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white">الأرشيف الكامل</button> ${settled?'<span class="rounded bg-emerald-50 dark:bg-emerald-950/60 px-2 py-1 text-[11px] font-bold text-emerald-600">تمت التسوية</span>':`<button onclick="openOffboardModal('${escapeHtml(e.id)}',true)" class="rounded bg-slate-100 dark:bg-slate-800 px-2 py-1 text-xs font-bold">تسوية</button>`}</td></tr>`;
      }).join('')||'<tr><td colspan="7" class="px-4 py-6 text-center text-slate-400">لا يوجد</td></tr>';
    }
    function getEmployeeArchiveDate(value) {
      const date = String(value || '').trim().slice(0, 10);
      return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '';
    }
    function isEmployeeArchiveDateInRange(emp, date) {
      const hireDate = getEmployeeArchiveDate(emp.hireDate);
      const exitDate = getEmployeeArchiveDate(emp.exitDate);
      return Boolean(date && (!hireDate || date >= hireDate) && (!exitDate || date <= exitDate));
    }
    function isEmployeeArchiveMonthInRange(emp, month) {
      const hireDate = getEmployeeArchiveDate(emp.hireDate);
      const exitDate = getEmployeeArchiveDate(emp.exitDate);
      return /^\d{4}-\d{2}$/.test(month)
        && (!hireDate || month >= hireDate.slice(0, 7))
        && (!exitDate || month <= exitDate.slice(0, 7));
    }
    function getEmployeeArchiveMonths(emp) {
      const empId = String(emp.id);
      const months = new Set();
      const addDate = value => {
        const date = getEmployeeArchiveDate(value);
        if (isEmployeeArchiveDateInRange(emp, date)) months.add(date.slice(0, 7));
      };
      (state.attendance || []).filter(a => String(a.empId) === empId).forEach(a => addDate(a.date));
      (state.leaves || []).filter(l => String(l.empId) === empId).forEach(l => addDate(l.date));
      Object.entries(state.dailyShifts || {}).forEach(([month, employees]) => {
        const days = employees?.[empId] || employees?.[emp.id];
        if (days && Object.values(days).some(code => String(code || '').trim()) && isEmployeeArchiveMonthInRange(emp, month)) {
          months.add(month);
        }
      });
      const exitDate = getEmployeeArchiveDate(emp.exitDate);
      if (exitDate) months.add(exitDate.slice(0, 7));
      return [...months].sort().reverse();
    }
    function getEmployeeArchiveAttendanceEntries(emp, month) {
      if (!/^\d{4}-\d{2}$/.test(String(month || ''))) return [];
      const empId = String(emp.id);
      const attendance = (state.attendance || []).filter(a =>
        String(a.empId) === empId && getEmployeeArchiveDate(a.date).startsWith(month)
      );
      const leaves = (state.leaves || []).filter(l =>
        String(l.empId) === empId && getEmployeeArchiveDate(l.date).startsWith(month)
      );
      const monthEmployees = state.dailyShifts?.[month] || {};
      const matrix = monthEmployees[empId] || monthEmployees[emp.id] || {};
      const dates = new Set([
        ...attendance.map(a => getEmployeeArchiveDate(a.date)),
        ...leaves.map(l => getEmployeeArchiveDate(l.date)),
        ...Object.entries(matrix)
          .filter(([, code]) => String(code || '').trim())
          .map(([day]) => `${month}-${String(day).padStart(2, '0')}`)
      ]);
      return [...dates].filter(date => isEmployeeArchiveDateInRange(emp, date)).sort().map(date => {
        const day = String(Number(date.slice(8, 10)));
        const record = attendance.find(a => getEmployeeArchiveDate(a.date) === date);
        const leave = leaves.find(l => getEmployeeArchiveDate(l.date) === date);
        const shift = String(matrix[day] || matrix[date.slice(8, 10)] || record?.shift || '').trim();
        const dateObj = new Date(`${date}T00:00:00`);
        const shiftLabel = shift || '—';
        const status = record?.status || (leave
          ? `${leave.type || '—'} — ${leave.status || '—'}`
          : (shift || '—'));
        const deduction = record && record.deduction !== undefined && record.deduction !== null && record.deduction !== ''
          ? `${Number(record.deduction || 0).toFixed(2)} د.أ`
          : '—';
        return {
          date,
          day: ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'][dateObj.getDay()],
          shift: shiftLabel,
          checkIn: formatTime12h(record?.checkIn),
          checkOut: formatTime12h(record?.checkOut),
          status,
          deduction
        };
      });
    }
    function openEmployeeArchive(empId) {
      const emp = (state.alumni || []).find(e => String(e.id) === String(empId));
      if (!emp) return;
      document.getElementById('employee-archive-id').value = String(emp.id);
      const months = getEmployeeArchiveMonths(emp);
      const monthSelect = document.getElementById('employee-archive-month');
      const fallbackMonth = getEmployeeArchiveDate(emp.exitDate).slice(0, 7) || (document.getElementById('payroll-month')?.value || '2026-12');
      const availableMonths = months.length ? months : [fallbackMonth];
      monthSelect.innerHTML = availableMonths.map(month => `<option value="${month}">${month}</option>`).join('');
      monthSelect.value = availableMonths[0];
      renderEmployeeArchive();
      const modal = document.getElementById('employee-archive-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
    function closeEmployeeArchive() {
      const modal = document.getElementById('employee-archive-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
    function renderEmployeeArchive() {
      const empId = document.getElementById('employee-archive-id').value;
      const emp = (state.alumni || []).find(e => String(e.id) === String(empId));
      if (!emp) return;
      const money = value => `${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} د.أ`;
      document.getElementById('employee-archive-title').textContent = `أرشيف الموظف — ${emp.name} (${emp.id})`;
      document.getElementById('employee-archive-subtitle').textContent = `${emp.exitReason || 'سبب الخروج غير محدد'} • آخر يوم عمل: ${formatDateDisplay(emp.exitDate)}`;
      const fieldGroups = [
        {
          title: 'العمل والعقد',
          fields: [
            ['الاسم', emp.name], ['الرقم الوظيفي', emp.id], ['القسم', emp.dept], ['المسمى الوظيفي', emp.role],
            ['المدير المباشر', emp.manager || DEPT_MANAGERS[emp.dept] || '—'], ['الفرع', emp.branch || 'غير محدد'],
            ['تاريخ التعيين', formatDateDisplay(emp.hireDate)], ['آخر يوم عمل', formatDateDisplay(emp.exitDate)],
            ['نوع العقد', emp.contractType || '—'],
            ['نهاية العقد', emp.contractType === 'عقد محدد المدة' ? formatDateDisplay(emp.contractEndDate || computeContractEndDate(emp.hireDate, emp.contractMonths || 12)) : 'عقد دائم'],
            ['حالة الموظف', emp.status || 'سابق'], ['ساعات العمل اليومية', `${getEmployeeDailyHours(emp)} ساعة`]
          ]
        },
        {
          title: 'الراتب والبيانات المسجلة',
          fields: [
            ['الراتب الأساسي المسجل', money(emp.salary)], ['البدلات المسجلة', money(emp.allowances)],
            ['رقم الضمان', emp.sscNumber || '—'], ['حالة الضمان', emp.sscStatus || '—'],
            ['التأمين', emp.insurance === 'NONE' ? 'بدون' : (emp.insurance || '—')],
            ['الرقم الوطني', emp.nationalId || '—'], ['الهاتف', emp.phone || '—'],
            ['IBAN', emp.iban || '—'], ['السكن', emp.address || '—'], ['الشهادات', emp.certs || '—']
          ]
        }
      ];
      document.getElementById('employee-archive-basic').innerHTML = fieldGroups.map(group =>
        `<div class="space-y-2"><h5 class="text-sm font-bold text-indigo-600 dark:text-indigo-300">${escapeHtml(group.title)}</h5><div class="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">${group.fields.map(([label, value]) =>
          `<div class="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800"><div class="text-xs text-slate-500">${escapeHtml(label)}</div><div class="mt-1 text-sm font-bold break-all">${escapeHtml(value)}</div></div>`
        ).join('')}</div></div>`
      ).join('');

      const settlements = (state.settlements || []).filter(s => String(s.empId) === String(emp.id)).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      const settlementRows = settlements.map(s =>
        `<tr><td class="px-3 py-2">${escapeHtml(s.month || '—')}</td><td class="px-3 py-2">${formatDateDisplay(s.date)}</td><td class="px-3 py-2 font-bold">${money(s.netSettlement)}</td><td class="px-3 py-2">${money(s.uncoveredDebt)}</td><td class="px-3 py-2">${escapeHtml(s.note || '—')}</td></tr>`
      ).join('');
      document.getElementById('employee-archive-payroll').innerHTML = `
        <div class="rounded-lg border border-amber-200 bg-amber-50 p-3 leading-6 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          الراتب والبدلات أعلاه هي القيم المحفوظة في ملف الموظف. قسائم الرواتب الشهرية التاريخية لم تكن تُحفظ كأرشيف، لذلك لا يعرض النظام رواتب شهرية قديمة غير موثقة.
        </div>
        <div class="overflow-x-auto rounded-lg border dark:border-slate-800">
          <table class="w-full text-left text-sm"><thead class="bg-slate-50 dark:bg-slate-800 font-bold"><tr><th class="px-3 py-2.5">شهر التسوية</th><th class="px-3 py-2.5">تاريخ الحفظ</th><th class="px-3 py-2.5">صافي التسوية المسجل</th><th class="px-3 py-2.5">دين غير مغطى</th><th class="px-3 py-2.5">ملاحظة</th></tr></thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">${settlementRows || '<tr><td colspan="5" class="px-3 py-3 text-center text-slate-400">لا توجد تسوية محفوظة</td></tr>'}</tbody></table>
        </div>`;

      const leaves = (state.leaves || []).filter(l => String(l.empId) === String(emp.id)).sort((a, b) =>
        getEmployeeArchiveDate(b.date).localeCompare(getEmployeeArchiveDate(a.date))
      );
      document.getElementById('employee-archive-leaves').innerHTML = leaves.map(l =>
        `<tr><td class="px-3 py-2 font-mono">${formatDateDisplay(l.date)}</td><td class="px-3 py-2">${escapeHtml(l.type || '—')}</td><td class="px-3 py-2">${escapeHtml(l.days ?? '—')}</td><td class="px-3 py-2">${escapeHtml(l.status || '—')}</td><td class="px-3 py-2">${escapeHtml(l.manager || '—')}</td></tr>`
      ).join('') || '<tr><td colspan="5" class="px-3 py-3 text-center text-slate-400">لا توجد طلبات إجازات محفوظة</td></tr>';

      const docs = Array.isArray(emp.docs) ? emp.docs : [];
      document.getElementById('employee-archive-docs').innerHTML = docs.map(doc => {
        const fileUrl = safeUrl(doc.dataUrl);
        const fileName = escapeHtml(doc.name || doc.fileName || 'مرفق');
        return `<div class="rounded-lg border dark:border-slate-800 p-2"><span class="font-bold text-indigo-600">${escapeHtml(doc.category || 'مرفق')}</span> — ${fileUrl ? `<a href="${fileUrl}" download="${fileName}" class="text-emerald-600 underline">${fileName}</a>` : fileName}</div>`;
      }).join('') || '<div class="text-slate-400">لا توجد مرفقات محفوظة</div>';
      renderEmployeeArchiveAttendance();
    }
    function renderEmployeeArchiveAttendance() {
      const empId = document.getElementById('employee-archive-id').value;
      const emp = (state.alumni || []).find(e => String(e.id) === String(empId));
      if (!emp) return;
      const month = document.getElementById('employee-archive-month').value;
      const rows = getEmployeeArchiveAttendanceEntries(emp, month);
      document.getElementById('employee-archive-attendance').innerHTML = rows.map(row =>
        `<tr><td class="px-3 py-2 font-mono">${formatDateDisplay(row.date)}</td><td class="px-3 py-2">${escapeHtml(row.day)}</td><td class="px-3 py-2">${escapeHtml(row.shift)}</td><td class="px-3 py-2 font-mono" dir="ltr">${escapeHtml(row.checkIn)}</td><td class="px-3 py-2 font-mono" dir="ltr">${escapeHtml(row.checkOut)}</td><td class="px-3 py-2">${escapeHtml(row.status)}</td><td class="px-3 py-2">${escapeHtml(row.deduction)}</td></tr>`
      ).join('') || '<tr><td colspan="7" class="px-3 py-3 text-center text-slate-400">لا توجد سجلات دوام محفوظة لهذا الشهر</td></tr>';
    }
    function exportEmployeeArchiveCSV() {
      const empId = document.getElementById('employee-archive-id').value;
      const emp = (state.alumni || []).find(e => String(e.id) === String(empId));
      if (!emp) return;
      const rows = [
        ['القسم', 'التاريخ', 'البيان', 'القيمة', 'الحالة'],
        ['بيانات الموظف', '', 'الاسم', emp.name || '', ''],
        ['بيانات الموظف', '', 'الرقم الوظيفي', emp.id || '', ''],
        ['بيانات الموظف', '', 'القسم', emp.dept || '', ''],
        ['بيانات الموظف', '', 'المسمى الوظيفي', emp.role || '', ''],
        ['بيانات الموظف', '', 'المدير المباشر', emp.manager || '', ''],
        ['بيانات الموظف', '', 'الفرع', emp.branch || '', ''],
        ['بيانات الموظف', '', 'تاريخ التعيين', emp.hireDate || '', ''],
        ['بيانات الموظف', '', 'آخر يوم عمل', emp.exitDate || '', ''],
        ['بيانات الموظف', '', 'سبب الخروج', emp.exitReason || '', ''],
        ['بيانات الموظف', '', 'نوع العقد', emp.contractType || '', ''],
        ['بيانات الموظف', '', 'نهاية العقد', emp.contractEndDate || '', ''],
        ['بيانات الموظف', '', 'الراتب الأساسي المسجل', emp.salary || 0, ''],
        ['بيانات الموظف', '', 'البدلات المسجلة', emp.allowances || 0, ''],
        ['بيانات الموظف', '', 'رقم الضمان', emp.sscNumber || '', ''],
        ['بيانات الموظف', '', 'حالة الضمان', emp.sscStatus || '', ''],
        ['بيانات الموظف', '', 'الرقم الوطني', emp.nationalId || '', ''],
        ['بيانات الموظف', '', 'الهاتف', emp.phone || '', ''],
        ['بيانات الموظف', '', 'IBAN', emp.iban || '', ''],
        ['بيانات الموظف', '', 'السكن', emp.address || '', ''],
        ...((Array.isArray(emp.docs) ? emp.docs : []).map(doc => ['مرفق', '', doc.category || 'مرفق', doc.name || doc.fileName || '', '']))
      ];
      (state.leaves || []).filter(l => String(l.empId) === String(emp.id)).forEach(l =>
        rows.push(['الإجازات', l.date || '', l.type || '', l.days ?? '', l.status || ''])
      );
      getEmployeeArchiveMonths(emp).forEach(month => {
        getEmployeeArchiveAttendanceEntries(emp, month).forEach(entry =>
          rows.push(['الدوام', entry.date, `${entry.day} • ${entry.shift}`, `${entry.checkIn} - ${entry.checkOut}`, `${entry.status} • خصم ${entry.deduction}`])
        );
      });
      (state.settlements || []).filter(s => String(s.empId) === String(emp.id)).forEach(s => {
        rows.push(['التسوية', s.date || '', `صافي التسوية — شهر ${s.month || ''}`, s.netSettlement ?? '', s.note || '']);
        rows.push(['التسوية', s.date || '', 'دين غير مغطى', s.uncoveredDebt ?? '', '']);
      });
      downloadCSV(`employee-archive-${emp.id}.csv`, rows);
    }
    function openAlumniAttendanceModal(empId) {
      const emp = (state.alumni || []).find(e => String(e.id) === String(empId));
      if (!emp) return;
      document.getElementById('al-att-emp-id').value = emp.id;
      const defaultMo = (emp.exitDate && /^\d{4}-\d{2}/.test(emp.exitDate))
        ? emp.exitDate.slice(0, 7)
        : (document.getElementById('payroll-month')?.value || '2026-12');
      document.getElementById('al-att-month').value = defaultMo;
      document.getElementById('al-att-title').textContent = `سجل الدوام والشفتات — ${emp.name} (${emp.id})`;
      document.getElementById('al-att-subtitle').innerHTML = `${escapeHtml(emp.dept || '')} • التعيين: <span class="font-mono date-ltr" dir="ltr">${escapeHtml(formatDateDisplay(emp.hireDate))}</span> • آخر يوم عمل: <span class="font-mono date-ltr" dir="ltr">${escapeHtml(formatDateDisplay(emp.exitDate))}</span>`;
      renderAlumniAttendanceHistory();
      const m = document.getElementById('alumni-att-modal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    }
    function closeAlumniAttendanceModal() {
      const m = document.getElementById('alumni-att-modal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }
    function renderAlumniAttendanceHistory() {
      const empId = document.getElementById('al-att-emp-id').value;
      const mo = document.getElementById('al-att-month').value || '2026-12';
      const emp = (state.alumni || []).find(e => String(e.id) === String(empId));
      if (!emp) return;
      const [y, m] = mo.split('-').map(Number);
      const days = new Date(y, m, 0).getDate();
      const empDays = state.dailyShifts?.[mo]?.[emp.id] || {};
      const colorMap = {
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
        'No Show': 'bg-red-600 text-white'
      };
      let h = '<tr>';
      for (let d = 1; d <= days; d++) h += `<th class="min-w-[30px] px-1 py-1.5 text-center font-mono">${d}</th>`;
      h += '<th class="px-1.5 py-1.5 text-center text-cyan-600">AL</th><th class="px-1.5 py-1.5 text-center text-orange-600">SL</th><th class="px-1.5 py-1.5 text-center text-rose-600">UL</th><th class="px-1.5 py-1.5 text-center text-indigo-600">Public</th><th class="px-1.5 py-1.5 text-center text-amber-600">OFF</th></tr>';
      document.getElementById('al-matrix-thead').innerHTML = h;

      let al = 0, sl = 0, ul = 0, pub = 0, off = 0, cells = '';
      for (let d = 1; d <= days; d++) {
        const ds = `${mo}-${String(d).padStart(2, '0')}`;
        const att = (state.attendance || []).find(a => String(a.empId) === String(emp.id) && a.date === ds);
        let code = empDays[d] || (att?.status === 'No Show' ? 'No Show' : '');
        if (code === 'AL') al++; else if (code === 'SL') sl++; else if (code === 'UL') ul++; else if (code === 'Public') pub++; else if (code === 'OFF') off++;
        const cls = colorMap[code] || 'bg-slate-100 dark:bg-slate-800 text-slate-400';
        const lbl = code === 'No Show' ? 'NS' : (code || '—');
        cells += `<td class="p-0.5 text-center"><span class="inline-block w-full rounded px-1 py-1 font-mono text-[10px] font-bold ${cls}">${lbl}</span></td>`;
      }
      document.getElementById('al-matrix-tbody').innerHTML = `<tr>${cells}<td class="px-1.5 py-1.5 text-center font-mono font-bold text-cyan-600">${al}</td><td class="px-1.5 py-1.5 text-center font-mono font-bold text-orange-600">${sl}</td><td class="px-1.5 py-1.5 text-center font-mono font-bold text-rose-600">${ul}</td><td class="px-1.5 py-1.5 text-center font-mono font-bold text-indigo-600">${pub}</td><td class="px-1.5 py-1.5 text-center font-mono font-bold text-amber-600">${off}</td></tr>`;

      const { rows } = getRosterRowsForMonth(emp, mo);
      const visibleRows = emp.exitDate && /^\d{4}-\d{2}-\d{2}$/.test(emp.exitDate)
        ? rows.filter(r => r.dateStr <= emp.exitDate)
        : rows;
      const presentCount = visibleRows.filter(r => r.status === 'حضور').length;
      const noShowCount = visibleRows.filter(r => r.status === 'No Show').length;
      const dedSum = visibleRows.reduce((s, r) => s + Number(r.deduction || 0), 0);
      document.getElementById('al-roster-summary').innerHTML =
        `<span class="rounded-lg bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">حضور: ${presentCount}</span>` +
        `<span class="rounded-lg bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 font-bold text-rose-700 dark:text-rose-300">No Show: ${noShowCount}</span>` +
        `<span class="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-bold">الخصم: ${dedSum.toFixed(2)} د.أ</span>`;
      document.getElementById('al-roster-tbody').innerHTML = visibleRows.map(r => {
        const badges = [];
        if (r.lateMinutes > 0) badges.push(`<span class="rounded-full bg-amber-100 dark:bg-amber-950/70 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">${r.lateMinutes} د تأخير</span>`);
        if (r.earlyMinutes > 0) badges.push(`<span class="rounded-full bg-rose-100 dark:bg-rose-950/70 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">${r.earlyMinutes} د مبكر</span>`);
        return `<tr><td class="px-3 py-2 font-mono date-ltr" dir="ltr">${formatDateDisplay(r.dateStr)}</td><td class="px-3 py-2">${r.dow}</td><td class="px-3 py-2 font-bold text-indigo-600">${r.shift}</td><td class="px-3 py-2 font-mono whitespace-nowrap" dir="ltr">${formatTime12h(r.checkIn)}</td><td class="px-3 py-2 font-mono whitespace-nowrap" dir="ltr">${formatTime12h(r.checkOut)}</td><td class="px-3 py-2">${badges.length ? badges.join(' ') : '<span class="text-slate-400">—</span>'}</td><td class="px-3 py-2"><span class="rounded-full px-2 py-0.5 text-[11px] font-bold bg-slate-100 dark:bg-slate-800">${r.status}</span></td><td class="px-3 py-2 text-rose-600 font-bold">${r.deduction} د.أ</td></tr>`;
      }).join('') || '<tr><td colspan="8" class="px-4 py-6 text-center text-slate-400">لا توجد سجلات دوام لهذا الشهر</td></tr>';
    }
    function renderPayroll() {
      const q = (document.getElementById('pay-search')?.value || '').trim().toLowerCase();
      const d = document.getElementById('pay-dept-filter')?.value || 'ALL';
      const list = (typeof window.sortEmployeesById === "function"
        ? window.sortEmployeesById(state.employees)
        : state.employees
      ).filter(e => (!q || e.name.toLowerCase().includes(q) || String(e.id || '').toLowerCase().includes(q)) && (d === 'ALL' || e.dept === d));
      let g = 0, se = 0, sc = 0, ded = 0, net = 0;
      document.getElementById('payroll-tbody').innerHTML = list.map(emp => {
        const p = computeEmployeePayroll(emp);
        g += p.gross;
        se += p.sscEmp;
        sc += p.sscComp;
        ded += p.lateDed + p.unpaidDeduction + p.loanDed;
        net += p.net;
        return `<tr><td class="sticky-col bg-white dark:bg-slate-900 px-3 py-2.5 font-bold">${emp.name}</td><td class="px-3 py-2.5 font-mono text-xs">${emp.sscNumber || '—'}</td><td class="px-3 py-2.5">${emp.salary}</td><td class="px-3 py-2.5 text-emerald-600">+${(emp.allowances || 0) + (emp.commission || 0) + p.overtimePay}</td><td class="px-3 py-2.5 text-rose-600">-${p.lateDed}</td><td class="px-3 py-2.5 text-rose-600" title="UL: ${p.ulDays} يوم • No Show: ${p.noShowDays} يوم">-${p.unpaidDeduction.toFixed(2)}</td><td class="px-3 py-2.5 text-rose-600">-${p.loanDed}</td><td class="px-3 py-2.5 text-blue-600">-${p.sscEmp.toFixed(1)}</td><td class="px-3 py-2.5">-${p.ins}</td><td class="px-3 py-2.5 font-extrabold">${p.net.toFixed(1)}</td><td class="px-3 py-2.5 text-center"><button onclick="openPayslip('${emp.id}')" class="rounded bg-indigo-50 dark:bg-indigo-950/60 px-2 py-1 text-xs font-bold text-indigo-600">قسيمة</button></td></tr>`;
      }).join('');
      document.getElementById('pay-sum-gross').textContent = `${g.toFixed(0)} د.أ`;
      document.getElementById('pay-sum-ssc-emp').textContent = `${se.toFixed(0)} د.أ`;
      document.getElementById('pay-sum-ssc-comp').textContent = `${sc.toFixed(0)} د.أ`;
      document.getElementById('pay-sum-ded').textContent = `${ded.toFixed(0)} د.أ`;
      document.getElementById('pay-sum-net').textContent = `${net.toFixed(0)} د.أ`;
    }
    function openSscPendingFilter() {
      switchTab('ssc');
      setSscStatusFilter('pending');
    }

    function setSscStatusFilter(filter) {
      const control = document.getElementById('ssc-status-filters');
      if (!control) return;
      control.dataset.filter = filter;
      control.querySelectorAll('[data-ssc-filter]').forEach(button => {
        const active = button.dataset.sscFilter === filter;
        button.className = active
          ? 'rounded-xl border border-indigo-600 bg-indigo-600 px-3 py-2 text-xs font-bold text-white'
          : 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300';
        button.setAttribute('aria-pressed', String(active));
      });
      renderSscTable();
    }
    function renderSscTable() {
      const tbody = document.getElementById('ssc-tbody');
      if (!tbody) return;
      const isRegistered = e => String(e.sscStatus || '').trim() === 'مسجل';
      const canEditEmployees = hasPerm('emp_write');
      const columnCount = canEditEmployees ? 9 : 8;
      document.getElementById('ssc-action-header')?.classList.toggle('hidden', !canEditEmployees);
      const registeredTotal = state.employees.filter(isRegistered).length;
      document.getElementById('ssc-count-all').textContent = state.employees.length;
      document.getElementById('ssc-count-registered').textContent = registeredTotal;
      document.getElementById('ssc-count-pending').textContent = state.employees.length - registeredTotal;
      const query = (document.getElementById('ssc-search')?.value || '').trim().toLocaleLowerCase();
      const filter = document.getElementById('ssc-status-filters')?.dataset.filter || 'all';
      const employees = (typeof window.sortEmployeesById === "function"
        ? window.sortEmployeesById(state.employees)
        : state.employees
      ).filter(e => !query || [
        e.name, e.id, e.sscNumber, e.sscStatus
      ].some(value => String(value || '').toLocaleLowerCase().includes(query)));
      const groups = [
        { key: 'registered', title: 'المسجلون', employees: employees.filter(isRegistered), color: 'text-emerald-700 dark:text-emerald-300' },
        { key: 'pending', title: 'غير المسجلين / قيد التسجيل', employees: employees.filter(e => !isRegistered(e)), color: 'text-amber-700 dark:text-amber-300' }
      ]
        .filter(group => filter === 'all' || group.key === filter)
        .filter(group => group.employees.length || !query);
      if (!groups.length) {
        tbody.innerHTML = `<tr><td colspan="${columnCount}" class="px-4 py-8 text-center text-slate-400">لا توجد نتائج مطابقة للبحث</td></tr>`;
        return;
      }
      tbody.innerHTML = groups.map(group => `
        <tr><th colspan="${columnCount}" class="bg-slate-100 dark:bg-slate-800 px-4 py-2 text-right font-extrabold ${group.color}">${group.title} <span class="font-normal">(${group.employees.length})</span></th></tr>
        ${group.employees.map(e => {
        const payroll = computeEmployeePayroll(e);
        const salary = Number(e.salary || 0);
        const salaryDisplay = Number.isInteger(salary) ? salary.toFixed(0) : salary.toFixed(2);
        return `<tr>
          <td class="sticky-col bg-white dark:bg-slate-900 px-4 py-3 font-bold"><div class="flex items-center gap-2.5"><img src="${getAvatarSrc(e)}" alt="${e.name}" class="h-8 w-8 rounded-xl object-cover shrink-0 border dark:border-slate-700" /><span>${e.name}</span></div></td>
          <td class="px-4 py-3 font-bold">${salaryDisplay}</td>
          <td class="px-4 py-3 font-mono text-xs">${e.sscNumber || 'قيد التسجيل'}</td>
          <td class="px-4 py-3 text-xs font-mono date-ltr" dir="ltr">${formatDateDisplay(e.hireDate)}</td>
          <td class="px-4 py-3 text-xs font-mono date-ltr" dir="ltr">${formatDateDisplay(e.sscRegistrationDate)}</td>
          <td class="px-4 py-3 text-xs">${e.sscStatus}</td>
          <td class="px-4 py-3 text-blue-600">${payroll.sscEmp.toFixed(2)}</td>
          <td class="px-4 py-3 text-indigo-600">${payroll.sscComp.toFixed(2)}</td>
          ${canEditEmployees ? `<td class="px-4 py-3 text-center"><button type="button" onclick="openSscEmployeeEdit('${e.id}')" class="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300">تعديل</button></td>` : ''}
        </tr>`;
      }).join('') || `<tr><td colspan="${columnCount}" class="px-4 py-4 text-center text-xs text-slate-400">لا يوجد موظفون في هذه المجموعة</td></tr>`}
      `).join('');
    }
    function savePayrollConfig() {
      if (!hasPerm('payroll_approve')) return showToast('لا تملك صلاحية تعديل إعدادات الرواتب', false);
      state.config.sscEmp=Number(document.getElementById('cfg-ssc-emp').value)||7.5;
      state.config.sscComp=Number(document.getElementById('cfg-ssc-comp').value)||14.25;
      state.config.sscCap=Number(document.getElementById('cfg-ssc-cap').value)||3000;
      state.config.insA=Number(document.getElementById('cfg-ins-a').value)||35;
      state.config.insB=Number(document.getElementById('cfg-ins-b').value)||20;
      const pctVal=Number(document.getElementById('cfg-max-late-pct')?.value);
      state.config.maxLateDeductionPct = Number.isFinite(pctVal) ? Math.min(100, Math.max(0, pctVal)) : 15;
      delete state.config.dailyHours;
      delete state.config.weeklyHours;
      state.config.breakMinutes = Math.min(180, Math.max(0, Number(document.getElementById('cfg-break-minutes')?.value) || 60));
      state.config.overtimeRate = Math.min(3, Math.max(1, Number(document.getElementById('cfg-overtime-rate')?.value) || 2));
      state.config.overtimeMode = document.getElementById('cfg-overtime-mode')?.value === 'auto' ? 'auto' : 'approval';
      state.config.publicHolidayRate = Math.min(3, Math.max(1, Number(document.getElementById('cfg-public-rate')?.value) || 1.5));
      state.config.maxOvertimeHoursPerDay = Math.min(4, Math.max(0, Number(document.getElementById('cfg-max-overtime-hours')?.value) || 2));
      saveState();
      renderAll();
    }
    function getDynamicShiftLabel(key, s) {
      const start = s?.start || '';
      const end = s?.end || '';
      const startMin = parseTimeToMinutes(start);
      const endMin = parseTimeToMinutes(end);
      const breakMin = Math.max(0, Number(state.config?.breakMinutes ?? 60));
      if (startMin === null || endMin === null) return s?.label || SHIFT_META[key]?.label || key;
      let totalMin = endMin - startMin;
      if (totalMin <= 0) totalMin += 24 * 60;
      const workMin = totalMin > breakMin ? totalMin - breakMin : totalMin;
      const fmtHr = (m) => {
        const h = +(m / 60).toFixed(2);
        return `${h}س`;
      };
      const period = key.startsWith('A') ? 'صباحي' : (key.startsWith('B') ? 'مسائي' : (key.startsWith('M') ? 'ميد' : ''));
      const breakText = totalMin > breakMin && breakMin > 0 ? ` + ${fmtHr(breakMin)} بريك` : '';
      const rangeText = `${formatTime12h(start)} - ${formatTime12h(end)}`;
      return `${key}${period ? ' ' + period : ''} (${fmtHr(workMin)}${breakText}) • ${rangeText}`;
    }
    let __shiftUpdateTimer = null;
    function updateShiftTime(key, field, val) {
      if (!state.shifts[key]) state.shifts[key] = { ...(SHIFT_META[key] || { start: '08:00', end: '17:00', grace: 0 }) };
      state.shifts[key][field] = val;
      // Update only the shift's label text in-place so the <input type="time"> keeps focus smoothly
      const labelEl = document.getElementById(`shift-label-${key}`);
      if (labelEl) labelEl.textContent = getDynamicShiftLabel(key, state.shifts[key]);
      if (__shiftUpdateTimer) clearTimeout(__shiftUpdateTimer);
      __shiftUpdateTimer = setTimeout(() => {
        __shiftUpdateTimer = null;
        saveState();
        renderMonthlyRoster();
        renderPayroll();
        if (typeof renderDashboard === 'function') renderDashboard();
      }, 200);
    }
    function renderShiftsConfig() {
      const grid = document.getElementById('shifts-config-grid');
      if (!grid) return;
      grid.innerHTML = Object.keys(SHIFT_META).filter(k => SHIFT_META[k].working !== false).map(k => {
        const s = state.shifts[k] || SHIFT_META[k];
        const dynLabel = getDynamicShiftLabel(k, s);
        return `<div class="rounded-xl border dark:border-slate-800 p-3"><div id="shift-label-${k}" class="font-bold text-indigo-600 mb-1">${escapeHtml(dynLabel)}</div><div class="grid grid-cols-2 gap-2"><input type="time" value="${escapeHtml(s.start)}" onchange="updateShiftTime('${k}','start',this.value)" class="rounded border dark:border-slate-700 dark:bg-slate-800 px-2 py-1"/><input type="time" value="${escapeHtml(s.end)}" onchange="updateShiftTime('${k}','end',this.value)" class="rounded border dark:border-slate-700 dark:bg-slate-800 px-2 py-1"/></div></div>`;
      }).join('');
    }
    function setEmployeeShiftInline(empId, newShift) {
      if (!hasPerm('att_write')) return showToast('لا تملك صلاحية تعديل الشفت', false);
      const emp = state.employees.find(e => e.id === empId);
      if (!emp) return;
      const oldShift = emp.shift || 'A1';
      emp.shift = newShift;
      appendAudit('تعديل شفت موظف', `${emp.name} (${emp.id}): ${oldShift} -> ${newShift}`);
      saveState();
     
      renderEmployees();
      populateSelects();
      renderMonthlyRoster();
      showToast(`تم تحديث شفت ${emp.name} إلى ${newShift}`);
    }
    function exportShiftRosterCSV() {
      const mo = document.getElementById('payroll-month')?.value || '2026-12';
      downloadCSV(`shifts-roster-${mo}.csv`, [
        ['ID','Name','Department','Manager','Shift','Start','End','Monthly_OFF_Quota'],
        ...state.employees.map(e => {
          const sh = state.shifts[e.shift || 'A1'] || SHIFT_META.A1;
          return [e.id, e.name, e.dept, e.manager || '', e.shift || 'A1', sh.start, sh.end, getMonthlyOffQuota(e, mo)];
        })
      ]);
    }
    let pendingBranchImport = null;
    function downloadBranchRosterTemplate() {
      const mo = document.getElementById('payroll-month')?.value || '2026-12';
      const header = ['emp_id', 'name', 'shift', 'off_days', 'date', 'check_in', 'check_out', 'status', 'note'];
      const dataRows = state.employees.slice(0, 10).map((e, i) => [
        e.id,
        e.name,
        e.shift || 'A1',
        getEmployeeRestDays(e).map(d => ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'][d]).join(','),
        `${mo}-${String(1 + i).padStart(2, '0')}`,
        (state.shifts[e.shift || 'A1'] || SHIFT_META.A1).start,
        (state.shifts[e.shift || 'A1'] || SHIFT_META.A1).end,
        'حضور',
        'جدول الفرع'
      ]);
      const sampleRows = [header, ...dataRows];
      if (window.XLSX) {
        const wb = XLSX.utils.book_new();
        wb.Workbook = { Views: [{ RTL: false }] };

        // Sheet 1: BranchRoster (LTR)
        const ws = XLSX.utils.aoa_to_sheet(sampleRows);
        ws['!views'] = [{ rightToLeft: false }];
        ws['!cols'] = [
          { wch: 10 }, // emp_id
          { wch: 24 }, // name
          { wch: 10 }, // shift
          { wch: 18 }, // off_days
          { wch: 14 }, // date
          { wch: 11 }, // check_in
          { wch: 11 }, // check_out
          { wch: 12 }, // status
          { wch: 22 }  // note
        ];
        ws['!autofilter'] = { ref: `A1:I${sampleRows.length}` };
        XLSX.utils.book_append_sheet(wb, ws, 'BranchRoster');

        // Sheet 2: Instructions (LTR)
        const guideRows = [
          ['Column', 'Description', 'Allowed / Example Values'],
          ['emp_id', 'Employee ID (recommended for exact match)', '1, 2, 3'],
          ['name', 'Employee Full Name (fallback match)', 'محمد العبادي'],
          ['shift', 'Shift Code', 'A1, A2, B1, B2, M1, M2'],
          ['off_days', 'Weekly OFF day(s), comma-separated', 'الجمعة or الجمعة,السبت'],
          ['date', 'Attendance date (optional)', `${mo}-01`],
          ['check_in', 'Check-in time 24h (optional)', '08:00'],
          ['check_out', 'Check-out time 24h (optional)', '17:00'],
          ['status', 'Day status (optional)', 'حضور, OFF, No Show, Vacation, Public'],
          ['note', 'Notes / Branch name (optional)', 'فرع الجبيهة']
        ];
        const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
        wsGuide['!views'] = [{ rightToLeft: false }];
        wsGuide['!cols'] = [{ wch: 14 }, { wch: 42 }, { wch: 36 }];
        XLSX.utils.book_append_sheet(wb, wsGuide, 'Instructions');

        XLSX.writeFile(wb, `branch-roster-template-${mo}.xlsx`);
        showToast('تم تحميل قالب الإكسل الاحترافي (LTR)');
      } else {
        downloadCSV(`branch-roster-template-${mo}.csv`, sampleRows);
        showToast('تم تحميل القالب بصيغة CSV');
      }
    }
    function normalizeShiftCode(val) {
      const s = String(val || '').trim().toUpperCase();
      return SHIFT_META[s] ? s : '';
    }
    function normalizeCellDate(val) {
      if (!val) return '';
      if (typeof val === 'number' && window.XLSX) {
        const dt = XLSX.SSF.parse_date_code(val);
        if (dt && dt.y && dt.m && dt.d) return `${dt.y}-${String(dt.m).padStart(2,'0')}-${String(dt.d).padStart(2,'0')}`;
      }
      const m = String(val).trim().match(/(\d{4}-\d{2}-\d{2})/);
      return m ? m[1] : '';
    }
    function normalizeCellTime(val) {
      if (val === undefined || val === null || val === '') return '';
      if (typeof val === 'number' && val >= 0 && val < 1) {
        const totalMin = Math.round(val * 24 * 60);
        return `${String(Math.floor(totalMin/60)%24).padStart(2,'0')}:${String(totalMin%60).padStart(2,'0')}`;
      }
      const m = String(val).trim().match(/(\d{1,2}:\d{2})/);
      if (!m) return '';
      const [h, min] = m[1].split(':');
      return `${String(Number(h)).padStart(2,'0')}:${min}`;
    }
    function handleBranchRosterUpload(ev) {
      const file = ev.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          let rows = [];
          if (window.XLSX && !file.name.toLowerCase().endsWith('.csv')) {
            const wb = XLSX.read(new Uint8Array(reader.result), { type: 'array' });
            const firstSheet = wb.Sheets[wb.SheetNames[0]];
            rows = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: '' });
          } else {
            const text = String(reader.result || '').replace(/^\uFEFF/, '');
            rows = text.split(/\r?\n/).filter(Boolean).map(line => line.split(/[,;\t]+/).map(c => c.replace(/^"|"$/g, '').trim()));
          }
          if (!rows.length) return showToast('الملف فارغ', false);
          const header = rows[0].map(h => String(h || '').trim().toLowerCase());
          const hasHeader = header.some(h => ['emp_id','id','الرقم','الموظف','name','shift','شفت','off_days','اوف','date','التاريخ','status','الحالة'].includes(h));
          const dataRows = hasHeader ? rows.slice(1) : rows;
          const colIdx = (names, fallback) => {
            for (const n of names) { const i = header.indexOf(n); if (i !== -1) return i; }
            return fallback;
          };
          const iId = hasHeader ? colIdx(['emp_id','id','الرقم الوظيفي','رقم الموظف','code'], 0) : 0;
          const iName = hasHeader ? colIdx(['name','employee','الاسم','الموظف'], 1) : 1;
          const iShift = hasHeader ? colIdx(['shift','الشفت','الدوام'], 2) : 2;
          const iOff = hasHeader ? colIdx(['off_days','off','اوف','أيام الاوف','الراحة'], 3) : 3;
          const iDate = hasHeader ? colIdx(['date','التاريخ','day'], 4) : 4;
          const iIn = hasHeader ? colIdx(['check_in','in','الدخول'], 5) : 5;
          const iOut = hasHeader ? colIdx(['check_out','out','الخروج'], 6) : 6;
          const iStatus = hasHeader ? colIdx(['status','الحالة'], 7) : 7;

          const parsed = [];
          let matched = 0, unmatched = 0;
          for (const r of dataRows) {
            if (!r || r.every(c => String(c ?? '').trim() === '')) continue;
            const rawId = normalizeEmployeeId(r[iId]);
            const rawName = String(r[iName] || '').trim().toLowerCase();
            const emp = state.employees.find(e => e.id === rawId) || (rawName ? state.employees.find(e => e.name.toLowerCase() === rawName) : null);
            const shift = normalizeShiftCode(r[iShift]);
            const offDays = String(r[iOff] || '').trim();
            const dateStr = normalizeCellDate(r[iDate]);
            const checkIn = normalizeCellTime(r[iIn]);
            const checkOut = normalizeCellTime(r[iOut]);
            const status = String(r[iStatus] || '').trim() || (checkIn ? 'حضور' : '');
            if (emp) matched++; else unmatched++;
            parsed.push({ empId: emp ? emp.id : rawId, empName: emp ? emp.name : (r[iName] || rawId), matched: Boolean(emp), shift, offDays, dateStr, checkIn, checkOut, status });
          }
          pendingBranchImport = { fileName: file.name, rows: parsed };
          document.getElementById('branch-import-preview').classList.remove('hidden');
          document.getElementById('branch-import-summary').textContent = `الملف: ${file.name} • إجمالي الصفوف: ${parsed.length} • مطابق: ${matched} • غير مطابق: ${unmatched}`;
          document.getElementById('branch-import-tbody').innerHTML = parsed.slice(0, 30).map(p => `
            <tr class="${p.matched ? '' : 'bg-rose-50/70 dark:bg-rose-950/40'}">
              <td class="px-2.5 py-1.5 font-bold">${escapeHtml(p.empName)} <span class="font-mono text-slate-400">(${escapeHtml(p.empId || '—')})</span></td>
              <td class="px-2.5 py-1.5 font-bold text-indigo-600">${escapeHtml(p.shift || '—')}</td>
              <td class="px-2.5 py-1.5">${escapeHtml(p.offDays || '—')}</td>
              <td class="px-2.5 py-1.5 font-mono date-ltr" dir="ltr">${escapeHtml(formatDateDisplay(p.dateStr))} ${escapeHtml(p.checkIn ? `${formatTime12h(p.checkIn)} - ${formatTime12h(p.checkOut || '')}` : '')}</td>
              <td class="px-2.5 py-1.5">${escapeHtml(p.status || 'تحديث شفت')}</td>
            </tr>
          `).join('');
          showToast(`تمت قراءة ${parsed.length} صف — راجع المعاينة ثم اعتمد`);
        } catch (err) {
          console.error(err);
          showToast('تعذر قراءة ملف الإكسل', false);
        }
      };
      if (window.XLSX && !file.name.toLowerCase().endsWith('.csv')) reader.readAsArrayBuffer(file);
      else reader.readAsText(file);
      ev.target.value = '';
    }
    function cancelBranchRosterImport() {
      pendingBranchImport = null;
      document.getElementById('branch-import-preview').classList.add('hidden');
    }
    function applyBranchRosterImport() {
      if (!hasPerm('att_write')) return showToast('لا تملك صلاحية تحديث الدوام', false);
      if (!pendingBranchImport || !pendingBranchImport.rows.length) return;
      let shiftUpdates = 0, attUpdates = 0;
      const dayMap = { 'الأحد':0,'الاحد':0,'sunday':0,'sun':0,'الإثنين':1,'الاثنين':1,'monday':1,'mon':1,'الثلاثاء':2,'tuesday':2,'tue':2,'الأربعاء':3,'الاربعاء':3,'wednesday':3,'wed':3,'الخميس':4,'thursday':4,'thu':4,'الجمعة':5,'friday':5,'fri':5,'السبت':6,'saturday':6,'sat':6 };
      const mo = document.getElementById('payroll-month')?.value || '2026-12';
      const [y, m] = mo.split('-').map(Number);
      const daysInMonth = new Date(y, m, 0).getDate();

      pendingBranchImport.rows.forEach(r => {
        if (!r.matched) return;
        const emp = state.employees.find(e => e.id === r.empId);
        if (!emp) return;
        if (r.shift && r.shift !== emp.shift) {
          emp.shift = r.shift;
          shiftUpdates++;
        }
        if (r.offDays) {
          const tokens = r.offDays.split(/[,،;\s]+/).map(t => t.trim().toLowerCase()).filter(Boolean);
          const targetDows = new Set(tokens.map(t => dayMap[t]).filter(v => v !== undefined));
          if (targetDows.size) {
            for (let d = 1; d <= daysInMonth; d++) {
              const dow = new Date(y, m - 1, d).getDay();
              if (!targetDows.has(dow)) continue;
              const dateStr = `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
              const idx = state.attendance.findIndex(a => a.empId === emp.id && a.date === dateStr);
              const rec = { id: Date.now() + Math.random(), empId: emp.id, date: dateStr, checkIn: '', checkOut: '', status: 'OFF', deduction: 0, source: 'Excel-Branch' };
              if (idx !== -1) state.attendance[idx] = rec; else state.attendance.unshift(rec);
              attUpdates++;
            }
          }
        }
        if (r.dateStr) {
          const idx = state.attendance.findIndex(a => a.empId === emp.id && a.date === r.dateStr);
          const st = r.status || (r.checkIn ? 'حضور' : 'OFF');
          const isPublicHoliday = (state.publicHolidays || []).some(h =>
            String(typeof h === 'string' ? h : h?.date || '').trim().slice(0, 10) === String(r.dateStr).trim().slice(0, 10)
          );
          const ded = isPublicHoliday ? 0 : (st === 'No Show' ? +(emp.salary / 30).toFixed(2) : ((r.checkIn || r.checkOut) ? computeLateDeductionForEntry(emp, r.checkIn, r.dateStr, null, r.checkOut) : 0));
          const rec = { id: Date.now() + Math.random(), empId: emp.id, date: r.dateStr, checkIn: r.checkIn || '', checkOut: r.checkOut || '', status: st, deduction: ded, source: 'Excel-Branch' };
          if (idx !== -1) state.attendance[idx] = rec; else state.attendance.unshift(rec);
          attUpdates++;
        }
      });
      appendAudit('استيراد جدول فرع Excel', `${pendingBranchImport.fileName}: تحديث ${shiftUpdates} شفت و ${attUpdates} سجل دوام`);
      saveState();
      cancelBranchRosterImport();
      renderAll();
      showToast(`تم اعتماد الجدول (${shiftUpdates} شفت، ${attUpdates} سجل دوام)`);
    }

    function fillZkSample() { document.getElementById('zk-raw').value=`${state.employees[0].id},2026-12-02 08:20`; }
    function importZkLogs() { const raw=(document.getElementById('zk-raw').value||'').trim(); if(!raw)return; raw.split(/\r?\n/).forEach(l=>{const p=l.split(/[,\t;]+/); if(p.length<2)return; const m=p[1].match(/(\d{4}-\d{2}-\d{2})[T\s]+(\d{2}:\d{2})/); if(!m)return; const outMatch = p[2] ? p[2].match(/(\d{2}:\d{2})/) : null; const zkEmpId = normalizeEmployeeId(p[0].trim());
        const zkEmp = state.employees.find(e => String(e.id) === String(zkEmpId));
        if (!zkEmp) return;
        const exIdx = state.attendance.findIndex(a => String(a.empId) === String(zkEmpId) && a.date === m[1]);
        const prevRec = exIdx !== -1 ? state.attendance[exIdx] : null;
        const realCheckOut = outMatch ? outMatch[1] : (prevRec?.checkOut || '');
        const autoDed = (prevRec && prevRec.manualOverride) ? Number(prevRec.deduction || 0) : computeLateDeductionForEntry(zkEmp, m[2], m[1], prevRec, realCheckOut);
        const zkRec = {id:Date.now()+Math.random(),empId:zkEmpId,date:m[1],checkIn:m[2],checkOut:realCheckOut,status:'حضور',deduction:autoDed,manualOverride:Boolean(prevRec && prevRec.manualOverride),source:'ZKTeco'};
        if (exIdx !== -1) state.attendance[exIdx] = zkRec; else state.attendance.unshift(zkRec);}); saveState(); renderMonthlyRoster(); if(typeof renderLeaves==='function')renderLeaves(); if(typeof window.renderDailyShiftMatrix==='function')window.renderDailyShiftMatrix(); showToast('تم الاستيراد'); }

    function saveLeaveAccrualMode() {
      const sel = document.getElementById('cfg-leave-accrual-mode');
      if (!sel) return;
      state.config.leaveAccrualMode = sel.value === 'year12_trueup' ? 'year12_trueup' : 'cap';
      saveState();
      renderLeaves();
      renderEmployees();
      showToast('تم تحديث طريقة احتساب الإجازات');
    }
    function renderLeaves() {
      renderPublicHolidays();
      const leaveMonth = document.getElementById('payroll-month')?.value || '2026-12';
      let sd=0,sa=0; state.employees.forEach(e=>{const lv=computeLeaveEntitlement(e, leaveMonth);sd+=lv.remaining;sa+=lv.encashmentValue;});
      document.getElementById('enc-total-days').textContent=`${sd.toFixed(1)} يوم`; document.getElementById('enc-total-amount').textContent=`${sa.toLocaleString('en-US',{maximumFractionDigits:0})} د.أ`;
      document.getElementById('kpi-leave-liability').textContent=`بدل تقديري: ${sa.toLocaleString('en-US',{maximumFractionDigits:0})} د.أ`; document.getElementById('kpi-leave-days-total').textContent=`${sd.toFixed(0)} يوم`;
      const m=Object.fromEntries(state.employees.map(e=>[e.id,e]));
      document.getElementById('leaves-tbody').innerHTML=state.leaves.map(l=>{
        const overtimeRate = Number(state.config?.overtimeRate ?? 2);
        const calc = l.type==='Public' ? `${(Number(l.days)*1.5).toFixed(1)} يوم (1.5x)` : (l.type==='Overtime' ? `${(Number(l.days)*overtimeRate).toFixed(1)} ساعة (${overtimeRate}x)` : `${l.days} يوم`);
        return `<tr><td class="sticky-col bg-white dark:bg-slate-900 px-4 py-3 font-bold">${m[l.empId]?.name||l.empId}</td><td class="px-4 py-3">${l.type}</td><td class="px-4 py-3 font-mono text-xs date-ltr" dir="ltr">${formatDateDisplay(l.date)}</td><td class="px-4 py-3">${l.days}</td><td class="px-4 py-3 font-bold text-indigo-600">${calc}</td><td class="px-4 py-3 text-xs">${l.manager||'—'}</td><td class="px-4 py-3 text-xs">${l.status}</td><td class="px-4 py-3 text-center whitespace-nowrap"><button onclick="decideLeave(${l.id},'موافق عليه')" class="rounded bg-emerald-600 px-2 py-1 text-xs text-white">موافقة المدير</button> <button onclick="decideLeave(${l.id},'مرفوض')" class="rounded bg-rose-50 px-2 py-1 text-xs text-rose-600">رفض</button></td></tr>`;
      }).join('');
    }

