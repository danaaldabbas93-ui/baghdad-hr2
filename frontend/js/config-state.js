    const STORAGE_KEY = 'jo_space_hr_system_rbac_v11_ltr';
    const REF_DATE = new Date('2026-12-21');
    const SHIFT_META = {
      A1: { label: 'A1 صباحي (8س + 1س بريك)', start: '08:00', end: '17:00', grace: 0, working: true },
      A2: { label: 'A2 صباحي (8س + 1س بريك)', start: '09:00', end: '18:00', grace: 0, working: true },
      B1: { label: 'B1 مسائي (8س + 1س بريك)', start: '13:00', end: '22:00', grace: 0, working: true },
      B2: { label: 'B2 مسائي (8س + 1س بريك)', start: '14:00', end: '23:00', grace: 0, working: true },
      M1: { label: 'M1 ميد (8س + 1س بريك)', start: '10:00', end: '19:00', grace: 0, working: true },
      M2: { label: 'M2 ميد (8س + 1س بريك)', start: '11:00', end: '20:00', grace: 0, working: true },
      N1: { label: 'N1 ليلي (8س + 1س بريك)', start: '22:00', end: '07:00', grace: 0, working: true },
      N2: { label: 'N2 ليلي متأخر (8س + 1س بريك)', start: '23:00', end: '08:00', grace: 0, working: true },
      OFF: { label: 'إجازة / أوف', start: '', end: '', grace: 0, working: false },
      AL: { label: 'إجازة سنوية', start: '', end: '', grace: 0, working: false },
      SL: { label: 'إجازة مرضية', start: '', end: '', grace: 0, working: false }
    };
    const DEFAULT_JOB_LADDER = [
      { grade: 'G1', role: 'Top Executive - General Manager / Hotel Manager', dept: 'Executive Management', manager: 'Owner / Board of Directors', minSalary: 2200, maxSalary: 3500 },
      { grade: 'G2', role: 'Division Heads - F&B, Rooms, Finance, Human Resources, Sales & Marketing, Engineering, Executive Chef', dept: 'Executive Management', manager: 'General Manager', minSalary: 1400, maxSalary: 2200 },
      { grade: 'G3', role: 'Department Heads - Front Office, Housekeeping, Restaurant, Events, Finance, Engineering, Security, Spa', dept: 'All Operational Departments', manager: 'Division Head', minSalary: 900, maxSalary: 1350 },
      { grade: 'G4', role: 'Assistant Managers & Senior Supervisors - Assistant Front Office Manager, Assistant Restaurant Manager, Sous Chef, Night Manager, HR Officer', dept: 'Front Office / Rooms / F&B / Kitchen / HR', manager: 'Department Head', minSalary: 650, maxSalary: 900 },
      { grade: 'G5', role: 'Supervisors & Team Leaders - F&B Supervisor, Front Office Supervisor, Floor Supervisor, Chef de Partie, Maintenance Supervisor, Security Supervisor, Senior Accountant', dept: 'All Operational Departments', manager: 'Assistant Manager / Department Head', minSalary: 500, maxSalary: 700 },
      { grade: 'G6', role: 'Skilled Staff & Specialists - Receptionist, Waiter, Room Attendant, Commis Chef, Barista/Bartender, Reservation Agent, Storekeeper, Technician, Security Officer, Spa Therapist', dept: 'Front Office / F&B / Rooms / Kitchen / Stores / Engineering / Security / Spa', manager: 'Supervisor / Team Leader', minSalary: 390, maxSalary: 520 },
      { grade: 'G7', role: 'Entry-Level & Support - Kitchen Steward, Public Area Cleaner, Bellman, Laundry Attendant, Busser / Runner', dept: 'Rooms / Kitchen / Front Office / Engineering / Security', manager: 'Assigned Supervisor', minSalary: 320, maxSalary: 400 }
    ];
    const DEPT_MANAGERS = {
      'الإدارة التنفيذية': 'المدير العام',
      'الاستقبال والحجوزات': 'مدير الاستقبال',
      'الغرف والتدبير الفندقي': 'مدير التدبير الفندقي',
      'الأغذية والمشروبات': 'مدير الأغذية والمشروبات',
      'المطبخ': 'كبير الطهاة',
      'المالية والمحاسبة': 'المدير المالي',
      'الموارد البشرية': 'مدير الموارد البشرية',
      'المشتريات والمخازن': 'مدير المشتريات',
      'الصيانة والأعمال الفنية': 'مدير الصيانة',
      'الأمن والسلامة': 'مدير الأمن والسلامة',
      'المبيعات والتسويق': 'مدير المبيعات والتسويق',
      'تقنية المعلومات': 'مدير تقنية المعلومات',
      'الفعاليات والقاعات': 'مدير الفعاليات',
      'خدمة الضيوف': 'مدير خدمة الضيوف'
    };
    const ROLES = {
      hr_manager: { label: 'مدير الموارد البشرية والفندق', permissions: ['emp_read','emp_write','emp_archive','att_write','att_override','leave_write','leave_approve','loan_write','asset_write','comm_write','payroll_read','payroll_approve','export_csv','export_json','reset_data','audit_read','admin_ws','user_mgmt','procurement_read','procurement_write','procurement_approve','procurement_receive','accounting_post'] },
      hr_specialist: { label: 'أخصائي الموارد البشرية', permissions: ['emp_read','emp_write','att_write','leave_write','asset_write'] },
      accountant: { label: 'المالية والمحاسبة', permissions: ['emp_read','payroll_read','payroll_approve','loan_write','export_csv','audit_read','procurement_read','procurement_approve','accounting_post'] },
      executive: { label: 'الإدارة التنفيذية', permissions: ['emp_read','payroll_read','leave_approve','audit_read'] },
      it_admin: { label: 'مدير تقنية المعلومات', permissions: ['emp_read','admin_ws','export_json','reset_data','audit_read'] }
    };
    const DEFAULT_WORKSTATIONS = [{ id: 'PC-HR-01', ip: '10.10.20.11', dept: 'الموارد البشرية', active: true }, { id: 'PC-FO-01', ip: '10.10.20.21', dept: 'الاستقبال والحجوزات', active: true }, { id: 'PC-FIN-01', ip: '10.10.20.22', dept: 'المالية والمحاسبة', active: true }];
    const DEFAULT_POLICIES = [
      {
        title: 'سياسة السلف المالية للموظفين (Salary Advance & Loan Policy)',
        body: [
          '1. الهدف: تنظيم منح السلف المالية لتغطية الالتزامات الطارئة مع الحفاظ على التدفق النقدي والالتزام بقانون العمل الأردني.',
          '2. السلفة الشهرية (Advance Salary): السقف الأعلى 30% إلى 40% من الراتب الإجمالي (وبما لا يتجاوز أجر أيام العمل الفعلية المنجزة حتى تاريخ الطلب)، وتُخصم بالكامل دفعة واحدة من راتب نفس الشهر.',
          '3. السلفة الطارئة / المقسطة (Emergency Loan): السقف الأعلى راتب شهر واحد للحالات الإنسانية والطارئة المثبتة بموافقة المدير العام، وتُقسط على دفعات شهرية متساوية بحيث لا يتجاوز القسط 10% من الأجر الشهري التزاماً بالمادة (47) من قانون العمل الأردني.',
          '4. شروط الاستحقاق: إتمام فترة التجربة (3 أشهر) للسلفة الشهرية، وإتمام سنة خدمة كاملة للسلفة الطارئة؛ عدم وجود سلفة قائمة أو ذمم سابقة؛ عدم الإيقاف أو فترة الإشعار أو الإنذارات التأديبية الجسيمة خلال آخر 3 أشهر.',
          '5. مواعيد وإجراءات التقديم: تُستقبل طلبات السلف الشهرية حصراً بين 15 و20 من كل شهر (إلا لحالات طارئة جداً). الاعتماد: (1) تعبئة النموذج ورفعه للمدير المباشر، (2) مراجعة HR للاستحقاق وأيام الدوام، (3) اعتماد المدير المالي (ويُضاف اعتماد المدير العام للسلف الطارئة).',
          '6. أحكام عامة وإنهاء الخدمة: السلفة منحة تقديرية تخضع للسيولة وليست حقاً مكتسباً. عند انتهاء الخدمة يُفوض الموظف الشركة خطياً بخصم المتبقي من مستحقاته النهائية.'
        ].join(' | ')
      },
      {
        title: 'العقود، فترة التجربة، والإشعار (قانون العمل الأردني)',
        body: 'فترة التجربة 3 أشهر ويُنبّه النظام قبل 14 يوماً من نهايتها للتثبيت أو إنهاء التجربة. عند الاستقالة أو إنهاء العقود غير محددة المدة يُطبق شهر إنذار (30 يوماً) ما لم يُتفق على خلاف ذلك وفق القانون، وتُحتسب تسوية نهاية الخدمة شاملاً أيام العمل، بدل الإجازات، الإضافي/العمولات، مكافأة نهاية الخدمة لغير المشمولين بالضمان، وخصم السلف المتبقية والعهد.'
      },
      {
        title: 'الدوام، الشفتات، والأوفات الأسبوعية',
        body: 'الدوام المعتمد للفندق 8 ساعات عمل + ساعة بريك ضمن شفتات الصباح والمسائي والمتوسط والليلي (A1/A2 وB1/B2 وM1/M2 وN1/N2). تتنوع أيام الأوف حسب المناوبة والأقسام التشغيلية، ويُطبق الحظر على العمل المتعارض مع استراحات الراحة وتُوثّق التعديلات اليدوية في سجل التدقيق.'
      },
      {
        title: 'الإجازات، العطل الرسمية (1.5x)، والعمل الإضافي (1.25x)',
        body: 'الاستحقاق السنوي 14 يوماً (ويرتفع إلى 21 يوماً بعد 5 سنوات خدمة). العمل في العطل الرسمية الحكومية يُحتسب بواقع 1.5 يوم، والعمل الإضافي في الأيام العادية بواقع 1.25 يوم، ويُشترط اعتماد المدير المباشر قبل احتسابه في كشف الرواتب.'
      },
      {
        title: 'الضمان الاجتماعي، التأمين الصحي، والحوكمة',
        body: 'يُطبق الضمان الاجتماعي وفق النسب والسقف المعتمدين في النظام، ويُراجع كشف SSC شهرياً. التعديلات على الحقول الحساسة (الضمان، الرقم الوطني، IBAN) تتطلب تأكيداً وتُسجّل في سجل التدقيق مع صلاحيات RBAC.'
      }
    ];

    function formatTime12h(t) {
      const s = String(t ?? '').trim();
      if (!s || s === '—' || s === '-') return '—';
      const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
      if (!m) return s;
      let h = Number(m[1]);
      const min = m[2];
      if (!Number.isFinite(h) || h < 0 || h > 23) return s;
      const period = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return `${h}:${min} ${period}`;
    }
    window.formatTime12h = formatTime12h;
    function escapeHtml(v) {
      return String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }
    function safeUrl(u) {
      const s = String(u || '').trim();
      if (/^(https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,|data:application\/pdf;base64,)/i.test(s)) return s;
      return '';
    }
    function printElement(elementId) {
      const src = document.getElementById(elementId);
      const portal = document.getElementById('print-portal');
      if (!src || !portal) return window.print();
      const clone = src.cloneNode(true);
      clone.querySelectorAll('.no-print').forEach(n => n.remove());
      portal.innerHTML = '';
      portal.appendChild(clone);
      portal.classList.remove('hidden');
      document.body.classList.add('printing-modal');
      const cleanup = () => {
        document.body.classList.remove('printing-modal');
        portal.classList.add('hidden');
        portal.innerHTML = '';
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      window.print();
      setTimeout(cleanup, 1200);
    }

    function toggleDarkMode() {
      const isDark = document.documentElement.classList.toggle('dark');
      localStorage.setItem('jo_space_dark_mode', isDark ? '1' : '0');
      document.getElementById('dark-mode-label').textContent = isDark ? '☀️ الوضع النهاري' : '🌙 الوضع الليلي';
      renderDashboard();
    }
    function initDarkMode() {
      const isDark = localStorage.getItem('jo_space_dark_mode') === '1';
      document.documentElement.classList.toggle('dark', isDark);
      document.getElementById('dark-mode-label').textContent = isDark ? '☀️ الوضع النهاري' : '🌙 الوضع الليلي';
    }

    function isAdminStaff(emp) { return emp.dept === 'الإدارة' || emp.dept === 'المحاسبة'; }
    function getFridaysInMonth(monthStr) {
      const [y, m] = (monthStr || '2026-12').split('-').map(Number);
      const days = new Date(y, m, 0).getDate();
      let fridays = 0;
      for (let d = 1; d <= days; d++) if (new Date(y, m - 1, d).getDay() === 5) fridays++;
      return fridays;
    }
    function getEmployeeWeeklyOffCount(emp) {
      const w = Number(emp?.weeklyOffDays);
      if (w === 1 || w === 2) return w;
      const raw = emp?.restDays ?? emp?.weeklyRestDays;
      if (Array.isArray(raw)) {
        const clean = [...new Set(raw.map(Number).filter(n => n >= 0 && n <= 6))];
        if (clean.length >= 2) return 2;
        if (clean.length === 1) return 1;
      } else if (typeof raw === 'string' && raw.trim()) {
        const clean = [...new Set(raw.split(',').map(v => Number(v.trim())).filter(n => n >= 0 && n <= 6))];
        if (clean.length >= 2) return 2;
        if (clean.length === 1) return 1;
      }
      return 1;
    }
    window.getEmployeeWeeklyOffCount = getEmployeeWeeklyOffCount;
    function getEmployeeDailyHours(emp) {
      const hours = Number(emp?.dailyHours ?? 8);
      return Number.isFinite(hours) && hours >= 1 && hours <= 12 ? hours : 8;
    }
    window.getEmployeeDailyHours = getEmployeeDailyHours;
    function formatDateDisplay(value) {
      const text = String(value ?? '').trim();
      const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (!match) return text || '—';
      return `${match[3]}/${match[2]}/${match[1]}`;
    }
    window.formatDateDisplay = formatDateDisplay;
    function formatDatesInText(value) {
      return String(value ?? '').replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3/$2/$1');
    }
    window.formatDatesInText = formatDatesInText;
    function getEmployeeRestDays(emp) {
      return getEmployeeWeeklyOffCount(emp) === 2 ? [5, 6] : [5];
    }
    function getMonthlyOffQuota(emp, monthStr) {
      const [y, m] = (monthStr || '2026-12').split('-').map(Number);
      const days = new Date(y, m, 0).getDate();
      const restDays = getEmployeeRestDays(emp);
      let count = 0;
      for (let d = 1; d <= days; d++) {
        if (restDays.includes(new Date(y, m - 1, d).getDay())) count++;
      }
      return count;
    }
    function getTenureDays(hireDate) {
      if (!hireDate) return 0;
      return Math.max(0, Math.floor((REF_DATE - new Date(hireDate)) / (1000 * 60 * 60 * 24)));
    }
    function getTenureMonths(hireDate) { return +(getTenureDays(hireDate) / 30.4375).toFixed(1); }
    function getTenureYears(hireDate) { return +(getTenureMonths(hireDate) / 12).toFixed(1); }
    function formatLeaveDays(value) {
      const number = Number(value);
      if (!Number.isFinite(number)) return '0';
      return number.toFixed(3).replace(/\.?0+$/, '');
    }
    function normalizeLeaveType(value) {
      const type = String(value || '').trim().toUpperCase();
      if (type === 'AL' || type === 'VACATION' || type === 'ANNUAL' || type.includes('سنوي')) return 'AL';
      if (type === 'SL' || type === 'SICK' || type.includes('مرض')) return 'SL';
      if (type === 'UL' || type === 'UNPAID' || type.includes('بدون راتب')) return 'UL';
      if (type === 'PUBLIC') return 'Public';
      if (type === 'OVERTIME') return 'Overtime';
      return type;
    }
    function leaveRequestMatchesMonth(leave, monthStr) {
      if (!monthStr) return true;
      const date = String(leave?.date || '').trim();
      if (!date) return true;
      return date.startsWith(monthStr);
    }
    function getAccruedMonths(hireDate, monthStr = null) {
      if (!hireDate) return 0;
      const hire = new Date(`${String(hireDate).slice(0, 10)}T00:00:00`);
      if (Number.isNaN(hire.getTime())) return 0;

      const selected = monthStr && /^\d{4}-\d{2}$/.test(monthStr)
        ? new Date(`${monthStr}-01T00:00:00`)
        : new Date(REF_DATE.getFullYear(), REF_DATE.getMonth(), 1);
      if (selected < new Date(hire.getFullYear(), hire.getMonth(), 1)) return 0;

      const elapsed = ((selected.getFullYear() - hire.getFullYear()) * 12)
        + (selected.getMonth() - hire.getMonth()) + 1;
      return Math.max(0, Math.min(12, elapsed));
    }

    function getProbationState(emp) {
      if (emp.status === 'مثبّت') return { phase: 'confirmed', daysLeft: 0, lastDay: '', confirmationDate: '' };
      const hireDate = String(emp.hireDate || '').slice(0, 10);
      const hire = new Date(`${hireDate}T00:00:00`);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const days = hireDate && !Number.isNaN(hire.getTime())
        ? Math.max(0, Math.floor((today - hire) / (1000 * 60 * 60 * 24)))
        : 0;
      const probationDays = 90;
      const daysLeft = probationDays - days;
      const lastDayDate = hireDate && !Number.isNaN(hire.getTime()) ? new Date(hire) : null;
      const confirmationDate = hireDate && !Number.isNaN(hire.getTime()) ? new Date(hire) : null;
      if (lastDayDate) lastDayDate.setDate(lastDayDate.getDate() + probationDays - 1);
      if (confirmationDate) confirmationDate.setDate(confirmationDate.getDate() + probationDays);
      const toDateValue = date => date
        ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
        : '';
      const dates = { lastDay: toDateValue(lastDayDate), confirmationDate: toDateValue(confirmationDate) };
      if (daysLeft <= 0) return { phase: 'due', daysLeft: 0, ...dates };
      if (daysLeft <= 14) return { phase: 'warning_2w', daysLeft, ...dates };
      return { phase: 'active', daysLeft, ...dates };
    }

    function getRaiseRateByScore(score) {
      const s = Number(score) || 0;
      if (s >= 4.5) return 0.08;
      if (s >= 3.5) return 0.05;
      if (s >= 2.5) return 0.025;
      return 0;
    }

    function autoAssignManager() {
      const dept = document.getElementById('emp-dept').value;
      const mgrInput = document.getElementById('emp-manager');
      if (DEPT_MANAGERS[dept]) mgrInput.value = DEPT_MANAGERS[dept];
    }

    function getPublicHolidayAttendanceDays(emp, monthStr = null) {
      const holidays = Array.isArray(state.publicHolidays) ? state.publicHolidays : [];
      if (!holidays.length) return 0;
      const holidayDates = new Set(
        holidays
          .map(h => (typeof h === 'string' ? h : h && h.date))
          .filter(Boolean)
          .map(d => String(d).trim().slice(0, 10))
      );
      if (!holidayDates.size) return 0;

      const monthKey = monthStr && /^\d{4}-\d{2}$/.test(monthStr) ? monthStr : null;
      const attendedDates = new Set();
      (state.attendance || []).forEach(a => {
        const aDate = String(a.date || '').trim().slice(0, 10);
        if (monthStr && !aDate.startsWith(monthStr)) return;
        if (String(a.empId) !== String(emp.id) || !holidayDates.has(aDate)) return;
        const aMonth = aDate.slice(0, 7);
        const aDay = Number(aDate.slice(-2));
        const matrixCode = String(state.dailyShifts?.[aMonth]?.[emp.id]?.[aDay] || '').trim().toUpperCase();
        if (matrixCode === 'PUBLIC' && !a.checkIn) return;
        const isPresent = a.status === 'حضور' || Boolean(a.checkIn);
        if (isPresent && a.status !== 'No Show' && a.status !== 'OFF' && a.status !== 'Public') {
          attendedDates.add(aDate);
        }
      });

      if (monthKey && state.dailyShifts?.[monthKey]?.[emp.id]) {
        Object.entries(state.dailyShifts[monthKey][emp.id]).forEach(([day, code]) => {
          const date = `${monthKey}-${String(day).padStart(2, '0')}`;
          const normalized = String(code || '').toUpperCase();
          // 'PUBLIC' means the employee took the official holiday off (paid, no 1.5x earned)
          if (['A1','A2','B1','B2','M1','M2'].includes(normalized) && holidayDates.has(date)) {
            attendedDates.add(date);
          }
        });
      }

      holidayDates.forEach(date => {
        if (monthKey && !date.startsWith(monthKey)) return;
        if (attendedDates.has(date)) return;
        const dayPart = Number(date.slice(-2));
        const dayOfWeek = new Date(`${date}T00:00:00`).getDay();
        if (!dayPart) return;
        const storeCode = state.dailyShifts?.[monthKey]?.[emp.id]?.[dayPart];
        if (storeCode) return;
        if (getEmployeeRestDays(emp).includes(dayOfWeek)) return;
        const hireDate = String(emp.hireDate || emp.hire_date || emp.startDate || emp.start_date || '').slice(0, 10);
        if (hireDate && date < hireDate) return;
        attendedDates.add(date);
      });

      return attendedDates.size;
    }

    function getPublicHolidayWorkedDates(emp, monthStr = null) {
      const holidays = new Set(
        (state.publicHolidays || [])
          .map(h => typeof h === 'string' ? h : h?.date)
          .filter(Boolean)
          .map(d => String(d).trim().slice(0, 10))
      );
      const dates = (state.attendance || [])
        .filter(a => {
          const aDate = String(a.date || '').trim().slice(0, 10);
          if (String(a.empId) !== String(emp.id)) return false;
          if (monthStr && !aDate.startsWith(monthStr)) return false;
          if (!holidays.has(aDate)) return false;
          const aMonth = aDate.slice(0, 7);
          const aDay = Number(aDate.slice(-2));
          const matrixCode = String(state.dailyShifts?.[aMonth]?.[emp.id]?.[aDay] || '').trim().toUpperCase();
          if (matrixCode === 'PUBLIC' && !a.checkIn) return false;
          return (a.status === 'حضور' || Boolean(a.checkIn)) &&
            a.status !== 'No Show' &&
            a.status !== 'OFF' &&
            a.status !== 'Public';
        })
        .map(a => String(a.date))
        .filter((date, index, dates) => dates.indexOf(date) === index)
        .sort();

      const monthKey = monthStr && /^\d{4}-\d{2}$/.test(monthStr) ? monthStr : null;
      if (monthKey && state.dailyShifts?.[monthKey]?.[emp.id]) {
        Object.entries(state.dailyShifts[monthKey][emp.id]).forEach(([day, code]) => {
          const date = `${monthKey}-${String(day).padStart(2, '0')}`;
          const normalized = String(code || '').toUpperCase();
          // 'PUBLIC' means the employee took the official holiday off (paid, no 1.5x earned)
          if (['A1','A2','B1','B2','M1','M2'].includes(normalized) && holidays.has(date) && !dates.includes(date)) {
            dates.push(date);
          }
        });
        dates.sort();
      }
      if (monthKey) {
        holidays.forEach(date => {
          if (!date.startsWith(monthKey) || dates.includes(date)) return;
          const dayPart = Number(date.slice(-2));
          const dayOfWeek = new Date(`${date}T00:00:00`).getDay();
          const storeCode = state.dailyShifts?.[monthKey]?.[emp.id]?.[dayPart];
          if (storeCode) return;
          if (getEmployeeRestDays(emp).includes(dayOfWeek)) return;
          const hireDate = String(emp.hireDate || emp.hire_date || emp.startDate || emp.start_date || '').slice(0, 10);
          if (hireDate && date < hireDate) return;
          dates.push(date);
        });
        dates.sort();
      }
      return dates;
    }

    function getPublicHolidayWorkPay(emp, monthStr = null) {
      const holidays = new Set(
        (state.publicHolidays || [])
          .map(h => typeof h === 'string' ? h : h?.date)
          .filter(Boolean)
          .map(d => String(d).trim().slice(0, 10))
      );
      if (!holidays.size) return { pay: 0, normalHours: 0, excessHours: 0, pendingApproval: [] };

      const dailyRate = Number(emp.salary || 0) / 30;
      const dailyHours = getEmployeeDailyHours(emp);
      const hourlyRate = dailyRate / dailyHours;
      const breakMinutes = Number(state.config?.breakMinutes ?? 60);
      const publicHolidayRate = Number(state.config?.publicHolidayRate ?? 1.5);
      const overtimeRate = Number(state.config?.overtimeRate ?? 2);
      const maxOvertimeHoursPerDay = Number(state.config?.maxOvertimeHoursPerDay ?? 2);
      let pay = 0;
      let normalHours = 0;
      let excessHours = 0;
      const pendingApproval = [];
      (state.attendance || []).forEach(a => {
        const date = String(a.date || '').trim().slice(0, 10);
        if (String(a.empId) !== String(emp.id) || !holidays.has(date)) return;
        if (monthStr && !date.startsWith(monthStr)) return;
        if (a.status !== 'حضور' && !a.checkIn) return;

        const checkIn = String(a.checkIn || '').trim();
        const checkOut = String(a.checkOut || '').trim();
        const inMinutes = parseTimeToMinutes(checkIn);
        const outMinutes = parseTimeToMinutes(checkOut);
        if (inMinutes === null || outMinutes === null) return;

        let workedMinutes = outMinutes - inMinutes;
        if (workedMinutes < 0) workedMinutes += 24 * 60;
        if (workedMinutes >= (dailyHours * 60 + breakMinutes)) workedMinutes -= breakMinutes;
        const workedHours = +(workedMinutes / 60).toFixed(2);
        const regularHours = Math.min(dailyHours, workedHours);
        const extraHours = Math.max(0, +(workedHours - regularHours).toFixed(2));
        const approvedExtraHours = Math.min(extraHours, maxOvertimeHoursPerDay);
        normalHours += regularHours;
        excessHours += extraHours;
        pay += regularHours * hourlyRate * publicHolidayRate;

        if (extraHours > 0 && extraHours > approvedExtraHours) {
          pendingApproval.push({ date, extraHours: extraHours - approvedExtraHours, reason: 'تجاوز الحد اليومي للإضافي المعتمد' });
        }
      });

      return {
        pay: +pay.toFixed(2),
        normalHours: +normalHours.toFixed(2),
        excessHours: +excessHours.toFixed(2),
        pendingApproval
      };
    }
    function computeLeaveEntitlement(emp, monthStr = null) {
      const monthKey = monthStr && /^\d{4}-\d{2}$/.test(monthStr)
        ? monthStr
        : `${REF_DATE.getFullYear()}-${String(REF_DATE.getMonth() + 1).padStart(2, '0')}`;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
      const isCurrentMonth = monthKey === currentMonthKey;
      const monthDate = new Date(`${monthKey}-01T00:00:00`);
      let years = getTenureYears(emp.hireDate);
      if (emp.hireDate && !Number.isNaN(monthDate.getTime())) {
        const hire = new Date(`${String(emp.hireDate).slice(0, 10)}T00:00:00`);
        if (!Number.isNaN(hire.getTime())) {
          const days = Math.floor((monthDate - hire) / (1000 * 60 * 60 * 24));
          years = +(Math.max(0, days / 365.25)).toFixed(1);
        }
      }
      const annualEntitlement = years >= 5 ? 21 : 14;
      const months = getAccruedMonths(emp.hireDate, monthKey);
      const mode = state.config?.leaveAccrualMode || 'cap';
      const exactMonthly = annualEntitlement / 12; // 14/12 = 1.166666... (1.167), 21/12 = 1.75
      const monthlyRate = +exactMonthly.toFixed(3);
      let accrued = 0;
      let formulaLabel = `معدل شهري (${monthlyRate}/شهر • إغلاق ${annualEntitlement})`;

      // Jordanian Labor Law Art. 61/b pro-rata calculation for partial hire month (and exit month)
      const hireStr = String(emp.hireDate || '').trim().slice(0, 10);
      const exitStr = String(emp.exitDate || '').trim().slice(0, 10);
      const hasHire = /^\d{4}-\d{2}-\d{2}$/.test(hireStr);
      const hasExit = /^\d{4}-\d{2}-\d{2}$/.test(exitStr);
      const [selY, selM] = monthKey.split('-').map(Number);
      const selDaysInMonth = new Date(selY, selM, 0).getDate();
      const currentMonthExitDay = hasExit && exitStr.startsWith(monthKey)
        ? Math.min(selDaysInMonth, Number(exitStr.slice(8, 10)))
        : selDaysInMonth;
      const currentMonthThroughDay = isCurrentMonth
        ? Math.min(today.getDate(), currentMonthExitDay)
        : selDaysInMonth;

      if (hasHire) {
        const [hY, hM, hD] = hireStr.split('-').map(Number);
        const startMonthIdx = hY * 12 + (hM - 1);
        const selMonthIdx = selY * 12 + (selM - 1);
        if (selMonthIdx < startMonthIdx) {
          accrued = 0;
        } else {
          const hireDaysInMonth = new Date(hY, hM, 0).getDate();
          const isCurrentHireMonth = isCurrentMonth && selMonthIdx === startMonthIdx;
          const isPartialHireMonth = hD > 1 || (isCurrentHireMonth && currentMonthThroughDay < selDaysInMonth);
          let firstMonthAccrual = exactMonthly;
          let fullMonthsCount = Math.max(0, months - (isPartialHireMonth ? 1 : 0));
          const isPartialCurrentMonth = isCurrentMonth
            && selMonthIdx > startMonthIdx
            && currentMonthThroughDay < selDaysInMonth;

          if (isPartialHireMonth) {
            let firstMonthEndDay = (hasExit && exitStr.startsWith(`${hY}-${String(hM).padStart(2, '0')}`))
              ? Math.min(hireDaysInMonth, Number(exitStr.slice(8, 10)))
              : hireDaysInMonth;
            if (isCurrentHireMonth) firstMonthEndDay = Math.min(firstMonthEndDay, currentMonthThroughDay);
            const firstMonthWorkedDays = Math.max(0, firstMonthEndDay - hD + 1);
            firstMonthAccrual = (firstMonthWorkedDays / 365) * annualEntitlement;
            if (selMonthIdx === startMonthIdx) {
              formulaLabel = `نسبة وتناسب (${firstMonthWorkedDays} ÷ 365 × ${annualEntitlement})`;
            }
          }

          if (isPartialCurrentMonth) fullMonthsCount = Math.max(0, fullMonthsCount - 1);
          let rawAccrued = (isPartialHireMonth ? firstMonthAccrual : 0) + (exactMonthly * fullMonthsCount);
          if (isPartialCurrentMonth) {
            rawAccrued += (currentMonthThroughDay / 365) * annualEntitlement;
            formulaLabel = `استحقاق حتى اليوم (${currentMonthThroughDay} ÷ 365 × ${annualEntitlement} للشهر الجاري)`;
          }
          if (hasExit && exitStr.startsWith(monthKey) && !isCurrentMonth && !(isPartialHireMonth && selMonthIdx === startMonthIdx)) {
            const exitDay = Math.min(selDaysInMonth, Number(exitStr.slice(8, 10)));
            if (exitDay < selDaysInMonth) {
              rawAccrued = Math.max(0, rawAccrued - exactMonthly + (exitDay / 365) * annualEntitlement);
              formulaLabel = `نسبة وتناسب حتى ${exitStr}`;
            }
          }
          accrued = months >= 12 && !isPartialHireMonth && !isPartialCurrentMonth
            ? annualEntitlement
            : Math.min(annualEntitlement, +rawAccrued.toFixed(3));
        }
      } else if (mode === 'year12_trueup') {
        accrued = months >= 12 ? annualEntitlement : Math.min(annualEntitlement, +(monthlyRate * months).toFixed(3));
        formulaLabel = `تسوية الشهر 12 (${monthlyRate}/شهر، إغلاق ${annualEntitlement})`;
      } else {
        const rawAccrued = exactMonthly * months;
        accrued = months >= 12 ? annualEntitlement : Math.min(annualEntitlement, +rawAccrued.toFixed(3));
      }
      const opening = Number(emp.openingLeaveBalance || 0);
      const approvedLeaves = state.leaves.filter(l => l.empId === emp.id && l.status === 'موافق عليه');
      const used = approvedLeaves
        .filter(l => normalizeLeaveType(l.type) === 'AL' && leaveRequestMatchesMonth(l, monthKey))
        .reduce((s, l) => s + Number(l.days || 0), 0);
      const attendedHolidayDays = getPublicHolidayAttendanceDays(emp, monthKey);
      const publicDays = attendedHolidayDays;
      const publicEarnedDays = +(publicDays * Number(state.config?.publicHolidayRate ?? 1.5)).toFixed(3);
      const workedPublicDates = new Set(
        (state.attendance || [])
          .filter(a =>
            String(a.empId) === String(emp.id) &&
            (!monthKey || String(a.date || '').startsWith(monthKey)) &&
            (a.status === 'حضور' || Boolean(a.checkIn)) &&
            a.status !== 'No Show' &&
            a.status !== 'OFF'
          )
          .map(a => String(a.date || '').trim().slice(0, 10))
          .filter(date => {
            const holidays = (state.publicHolidays || []).map(h =>
              String(typeof h === 'string' ? h : h?.date || '').trim().slice(0, 10)
            );
            return holidays.includes(date);
          })
      );
      const publicUsed = 0;
      const publicRemaining = +(Math.max(0, publicEarnedDays - publicUsed)).toFixed(3);
      const sickUsed = approvedLeaves
        .filter(l => normalizeLeaveType(l.type) === 'SL' && leaveRequestMatchesMonth(l, monthKey))
        .reduce((s, l) => s + Number(l.days || 0), 0);
      const sickQuota = 14;
      const sickRemaining = +(sickQuota - sickUsed).toFixed(3);
      const remaining = +(opening + accrued - used).toFixed(3);
      const encashmentValue = +(remaining * (emp.salary / 30)).toFixed(2);
      return {
        years, months, mode, monthlyRate, formulaLabel,
        annualEntitlement, opening, accrued, used, remaining,
        publicDays, publicEarnedDays, publicUsed, publicRemaining,
        sickQuota, sickUsed, sickRemaining,
        encashmentValue
      };
    }

    function computeApprovedOvertimePay(emp) {
      const dailyRate = emp.salary / 30;
      const dailyHours = getEmployeeDailyHours(emp);
      const hourlyRate = dailyRate / dailyHours;
      const overtimeRate = Number(state.config?.overtimeRate ?? 2);
      const maxOvertimeHoursPerDay = Number(state.config?.maxOvertimeHoursPerDay ?? 2);
      let total = 0;
      if (state.config?.overtimeMode === 'auto' && typeof getRosterRowsForMonth === 'function') {
        const monthStr = document.getElementById('payroll-month')?.value || null;
        const { rows } = getRosterRowsForMonth(emp, monthStr);
        rows.forEach(row => {
          const hours = Math.min(Number(row.overtimeHours || 0), maxOvertimeHoursPerDay);
          total += hours * overtimeRate * hourlyRate;
        });
        return +total.toFixed(2);
      }
      state.leaves.filter(l => String(l.empId) === String(emp.id) && l.status === 'موافق عليه').forEach(l => {
        if (normalizeLeaveType(l.type) === 'Overtime' && leaveRequestMatchesMonth(l, document.getElementById('payroll-month')?.value)) {
          const approvedHours = Math.min(Number(l.hours || l.days || 0), maxOvertimeHoursPerDay);
          total += approvedHours * overtimeRate * hourlyRate;
        }
      });
      // Working on a Public holiday is compensated solely via Public leave balance (no extra cash added to salary)
      return +total.toFixed(2);
    }

    function generateSeedData() {
      const firstNames = ['محمد','أحمد','عمر','محمود','زيد','طارق','سامر','ليث','خالد','يوسف','سارة','نور','هدى','دعاء','رنا'];
      const lastNames = ['العبادي','الخطيب','العوران','الزعبي','المجالي','الحسن','الدوري','البغدادي','التميمي','الشامي'];
      const shiftKeys = ['A1','A2','B1','B2','M1','M2','N1','N2'];
      const deptSpecs = [
          { dept: 'الاستقبال والحجوزات', roles: ['Front Desk Agent','Reservation Agent','Assistant Front Office Manager'], base: [420,850], count: 18 },
          { dept: 'الغرف والتدبير الفندقي', roles: ['Room Attendant','Floor Supervisor','Room Inspector'], base: [360,650], count: 24 },
          { dept: 'الأغذية والمشروبات', roles: ['Waiter','Senior Waiter','Cashier'], base: [380,700], count: 16 },
          { dept: 'المطبخ', roles: ['Commis Chef','Commis 2','Pastry Chef'], base: [420,900], count: 12 },
          { dept: 'المالية والمحاسبة', roles: ['Guest Accountant','Payroll Accountant','Cost Accountant'], base: [550,950], count: 7 },
          { dept: 'الموارد البشرية', roles: ['HR Officer','Training Coordinator'], base: [650,1100], count: 4 },
          { dept: 'المشتريات والمخازن', roles: ['Storekeeper','Purchasing Coordinator'], base: [420,850], count: 5 },
          { dept: 'الصيانة والأعمال الفنية', roles: ['Electrician','HVAC Technician','Plumber'], base: [480,900], count: 8 },
          { dept: 'خدمة الضيوف', roles: ['Guest Service Agent','Concierge Coordinator'], base: [400,750], count: 6 },
          { dept: 'الإدارة التنفيذية', roles: ['General Manager','Hotel Manager'], base: [1600,2800], count: 3 }
      ];
      const employees = [];
      let seq = 1;
      deptSpecs.forEach(spec => {
        for (let i = 0; i < spec.count; i++) {
          const isComm = spec.dept === 'الأغذية والمشروبات' || spec.dept === 'المبيعات والتسويق' || spec.dept === 'الفعاليات والقاعات';
          const target = isComm ? 5000 : 0;
          const achieved = isComm ? 5600 : 0;
          const isWarning2w = seq === 2;
          const isDue = seq === 14;
          const hireDate = isWarning2w ? '2026-10-03' : (isDue ? '2026-08-15' : `${2020 + (seq % 7)}-02-01`);
          const status = (isWarning2w || isDue) ? 'فترة تجربة (3 أشهر)' : 'مثبّت';
          employees.push({
            id: String(seq),
            name: `${firstNames[seq % firstNames.length]} ${lastNames[seq % lastNames.length]}`,
            role: spec.roles[i % spec.roles.length], dept: spec.dept,
            manager: DEPT_MANAGERS[spec.dept] || 'المدير العام (GM)',
            shift: shiftKeys[seq % shiftKeys.length],
            contractType: seq % 5 === 0 ? 'عقد محدد المدة' : 'عقد دائم',
            contractMonths: seq % 5 === 0 ? 12 : null,
            phone: `079${String(1000000 + seq * 7919).slice(0,7)}`,
            sscNumber: seq % 6 === 0 ? '' : `2026${String(100000 + seq * 317).slice(0,6)}`,
            nationalId: `99${String(10000000 + seq * 1337).slice(0,8)}`,
            iban: `JO${String(100000000000000000 + seq * 918273).slice(0,22)}`,
            address: 'عمّان', certs: 'بكالوريوس / دبلوم', refName: 'معرّف', refPhone: '0780000000',
            hireDate, openingLeaveBalance: 0, photo: '', docs: [],
            salary: spec.base[0] + (i % 5) * 30,
            allowances: 0, insurance: 'NONE', sscStatus: seq % 6 === 0 ? 'قيد التسجيل' : 'مسجل',
            status, target, achieved, commission: isComm ? 24 : 0, rating: '4.5',
            evaluations: { semiAnnual: 4.2, annual: 4.5, notes: 'أداء منتظم' },
            records: []
          });
          seq++;
        }
      });
      return {
        config: { sscEmp: 7.5, sscComp: 14.25, sscCap: 3000, insA: 35, insB: 20, maxLateDeductionPct: 15, breakMinutes: 60, overtimeRate: 2, overtimeMode: 'approval', publicHolidayRate: 1.5, maxOvertimeHoursPerDay: 2, leaveAccrualMode: 'cap', advancePct: 35, loanMaxMonths: 1, loanInstallmentPct: 10, lockedMonths: [] },
        policies: JSON.parse(JSON.stringify(DEFAULT_POLICIES)),
        jobLadder: JSON.parse(JSON.stringify(DEFAULT_JOB_LADDER)),
        publicHolidays: [{ date: '2026-12-25', name: 'عيد الميلاد المجيد' }],
        shifts: JSON.parse(JSON.stringify(SHIFT_META)),
        workstations: DEFAULT_WORKSTATIONS,
        auditLog: [{ time: new Date().toLocaleString('en-GB'), user: 'النظام', role: 'IT', ws: 'SERVER-LOCAL', action: 'تهيئة', summary: 'تحميل النسخة المحدثة v9' }],
        employees, alumni: [],
        attendance: [{ id: 1, empId: employees[0].id, shift: employees[0].shift, date: '2026-12-10', checkIn: '', checkOut: '', status: 'No Show', deduction: +(employees[0].salary / 30).toFixed(2), source: 'نظام' }],
        leaves: [
          { id: 1, empId: employees[0].id, type: 'Vacation', date: '2026-11-12', days: 2, manager: 'مدير الاستقبال', reason: 'إجازة سنوية', status: 'موافق عليه' },
          { id: 2, empId: employees[1].id, type: 'Overtime', date: '2026-12-14', days: 3, hours: 3, manager: 'مدير التدبير الفندقي', reason: 'تغطية ذروة الإشغال', status: 'معلق' }
        ],
        loans: [{ id: 1, empId: employees[0].id, type: 'Emergency', total: 300, installment: 50, remaining: 200, note: 'سلفة سابقة' }],
        loanRequests: [],
        assets: [{ id: 1, empId: employees[0].id, name: 'لابتوب', serial: 'BG-01', handoverDate: '2026-03-01', returnDate: '', status: 'في العهدة' }], settlements: [], expectedRosters: {}
      };
    }

    
    function normalizeEmployeeId(val) {
      const digits = String(val ?? '').replace(/\D+/g, '');
      return digits ? String(Number(digits)) : '';
    }
    function normalizeStateIds(st) {
      if (!st) return st;
      const mapId = (id) => {
        const d = String(id ?? '').replace(/\D+/g, '');
        return d ? String(Number(d)) : String(id ?? '');
      };
      (st.employees || []).forEach(e => { e.id = mapId(e.id); });
      (st.alumni || []).forEach(e => { e.id = mapId(e.id); });
      (st.attendance || []).forEach(a => { a.empId = mapId(a.empId); });
      if (Array.isArray(st.leaves)) {
        st.leaves = st.leaves.filter(l => normalizeLeaveType(l?.type) !== 'Public');
        st.leaves.forEach(l => { l.empId = mapId(l.empId); });
      }
      (st.loans || []).forEach(l => { l.empId = mapId(l.empId); });
      (st.loanRequests || []).forEach(r => { r.empId = mapId(r.empId); });
      (st.assets || []).forEach(a => { a.empId = mapId(a.empId); });
      (st.settlements || []).forEach(s => { s.empId = mapId(s.empId); });
      if (!Array.isArray(st.loanRequests)) st.loanRequests = [];
      return st;
    }

    function sortEmployeesById(employees) {
      if (!Array.isArray(employees)) return [];
      return [...employees].sort((a, b) => {
        const aMatch = String(a?.id || '').match(/\d+/);
        const bMatch = String(b?.id || '').match(/\d+/);
        const aNum = aMatch ? Number(aMatch[0]) : Number.MAX_SAFE_INTEGER;
        const bNum = bMatch ? Number(bMatch[0]) : Number.MAX_SAFE_INTEGER;
        if (aNum !== bNum) return aNum - bNum;
        return String(a?.id || '').localeCompare(String(b?.id || ''), undefined, { numeric: true });
      });
    }
    window.sortEmployeesById = sortEmployeesById;

    function loadState() {
      const seed = generateSeedData();
      try {
        const r = localStorage.getItem(STORAGE_KEY);
        if (!r) return seed;
        const parsed = JSON.parse(r);
        const deptMap = {
          'الإدارة': 'الإدارة التنفيذية',
          'المحاسبة': 'المالية والمحاسبة',
          'المبيعات': 'الاستقبال والحجوزات',
          'الصيانة الفنية': 'الصيانة والأعمال الفنية',
          'المستودعات': 'المشتريات والمخازن',
          'خدمة العملاء': 'خدمة الضيوف'
        };
        const loaded = normalizeStateIds({
          ...seed,
          ...parsed,
          config: { ...seed.config, ...(parsed.config || {}) },
          shifts: { ...seed.shifts, ...(parsed.shifts || {}) },
          jobLadder: (Array.isArray(parsed.jobLadder) && parsed.jobLadder.some(item => /Top Executive|Division Heads|Department Heads/i.test(item.role || '')))
            ? parsed.jobLadder
            : seed.jobLadder,
          employees: Array.isArray(parsed.employees) ? parsed.employees : seed.employees,
          alumni: Array.isArray(parsed.alumni) ? parsed.alumni : seed.alumni,
          attendance: Array.isArray(parsed.attendance) ? parsed.attendance : seed.attendance,
          leaves: Array.isArray(parsed.leaves) ? parsed.leaves : seed.leaves,
          loans: Array.isArray(parsed.loans) ? parsed.loans : seed.loans,
          loanRequests: Array.isArray(parsed.loanRequests) ? parsed.loanRequests : [],
          assets: Array.isArray(parsed.assets) ? parsed.assets : seed.assets,
          workstations: Array.isArray(parsed.workstations) && parsed.workstations.length ? parsed.workstations : seed.workstations,
          auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : seed.auditLog,
          expectedRosters: (parsed.expectedRosters && typeof parsed.expectedRosters === 'object') ? parsed.expectedRosters : seed.expectedRosters
        });
        const migrateDept = (emp) => {
          if (!emp || typeof emp !== 'object') return emp;
          emp.dept = deptMap[emp.dept] || emp.dept;
          if (emp.manager === 'مدير العمليات والمبيعات' || emp.manager === 'مدير الفرع / مدير المشتريات') {
            emp.manager = DEPT_MANAGERS[emp.dept] || emp.manager;
          }
          return emp;
        };
        if (Array.isArray(loaded.employees)) loaded.employees = loaded.employees.map(migrateDept);
        if (Array.isArray(loaded.employees)) loaded.employees = sortEmployeesById(loaded.employees);
        if (Array.isArray(loaded.alumni)) loaded.alumni = sortEmployeesById(loaded.alumni);
        if (Array.isArray(loaded.alumni)) loaded.alumni = loaded.alumni.map(migrateDept);
        const hasLegacyWorkstations = (loaded.workstations || []).some(ws => ['PC-HR-01','PC-ACC-01'].includes(ws?.id));
        loaded.workstations = hasLegacyWorkstations
          ? seed.workstations
          : (loaded.workstations || seed.workstations);
        return loaded;
      } catch { return seed; }
    }
    
function syncExpectedRosters(nextMap) {
  if (nextMap && typeof nextMap === 'object') {
    state.expectedRosters = nextMap;
  }
  try {
    if (typeof EXPECTED_ROSTERS_KEY !== 'undefined') {
      localStorage.setItem(EXPECTED_ROSTERS_KEY, JSON.stringify(state.expectedRosters || {}));
    }
  } catch (e) {}
  saveState();
}

function saveState() {
      let ok = false;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        ok = true;
      } catch (err) {
        console.error('saveState failed:', err);
        if (Array.isArray(state.auditLog) && state.auditLog.length > 50) {
          state.auditLog = state.auditLog.slice(0, 50);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
            showToast('تم الحفظ بعد تقليص سجل التدقيق (المساحة شبه ممتلئة)', false);
            ok = true;
          } catch (_) {}
        }
        if (!ok) showToast('مساحة localStorage ممتلئة — صدّر JSON ثم احذف مرفقات كبيرة', false);
      }
      if (window.JoSpaceSync) window.JoSpaceSync.schedulePush();
      return ok;
    }
    let authUsers = [];
    async function ensureAuthUsers() {
      authUsers = session.authenticated
        ? [{ username: session.user.username, name: session.user.name, role: session.user.role }]
        : [];
    }

    let state = loadState();
    let session = { user: null, ws: DEFAULT_WORKSTATIONS[0], remainingSec: 900, locked: false, authenticated: false };
    let deptChartInstance = null, costChartInstance = null;

    function showToast(msg, ok = true) { const el = document.getElementById('toast'); document.getElementById('toast-text').textContent = msg; document.getElementById('toast-icon').textContent = ok ? '✓' : '!'; el.classList.remove('hidden'); el.classList.add('flex'); clearTimeout(window.__t); window.__t = setTimeout(() => { el.classList.add('hidden'); el.classList.remove('flex'); }, 2800); }
    function toggleSidebar(o) { const sb = document.getElementById('sidebar'), bd = document.getElementById('sidebar-backdrop'); if (o) { sb.classList.remove('-translate-x-full'); bd.classList.remove('hidden'); } else { sb.classList.add('-translate-x-full'); bd.classList.add('hidden'); } }
    function hasPerm(p) { return !!(session.authenticated && session.user && (ROLES[session.user.role]?.permissions || []).includes(p)); }
    function appendAudit(action, summary) { state.auditLog.unshift({ time: new Date().toLocaleString('en-GB'), user: session.user?.name || 'غير مسجل', role: session.user ? ROLES[session.user.role].label : '-', ws: session.ws?.id || '-', action, summary }); }

