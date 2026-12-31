function renderLoginGate() {
  const wsSel = document.getElementById("login-workstation");
  if (!wsSel) return;
  const esc = (v) => typeof escapeHtml === "function" ? escapeHtml(String(v ?? "")) : String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
  const base = (typeof DEFAULT_WORKSTATIONS !== "undefined" && Array.isArray(DEFAULT_WORKSTATIONS) && DEFAULT_WORKSTATIONS.length)
    ? DEFAULT_WORKSTATIONS : [{ id: "PC-HR-01", ip: "10.10.20.11", dept: "الموارد البشرية", active: true }];
  const src = (typeof state !== "undefined" && Array.isArray(state.workstations) && state.workstations.length)
    ? state.workstations : base;
  const active = src.filter(w => w && w.active !== false);
  const list = active.length ? active : base;
  wsSel.innerHTML = list.map(w => `<option value="${esc(w.id)}">${esc(w.id)} — ${esc(w.dept || "")} (${esc(w.ip || "")})</option>`).join("");
  if (!wsSel.value && list[0]) wsSel.value = String(list[0].id);
}
    async function handleLogin(ev) {
      ev.preventDefault();
      const u = document.getElementById('login-username').value.trim().toLowerCase();
      const p = document.getElementById('login-password').value;
      const selWsId = document.getElementById('login-workstation')?.value || '';
      const error = document.getElementById('login-error');
      try {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ username: u, password: p, workstationId: selWsId })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'بيانات الدخول غير صحيحة');
        const acc = { username: data.user.username, name: data.user.name, role: data.user.role };
        const activeWs = state.workstations.find(w => w.id === selWsId) || state.workstations[0];
        session = { user: acc, ws: activeWs, remainingSec: 900, locked: false, authenticated: true };
        authUsers = [acc];
        const sw = document.getElementById('role-switcher');
        if (sw) sw.innerHTML = `<option value="${escapeHtml(acc.username)}">${escapeHtml(acc.username)} (${escapeHtml(ROLES[acc.role]?.label || acc.role)})</option>`;
        document.getElementById('login-screen').classList.add('hidden');
        error.classList.add('hidden');
        if (window.JoSpaceSync) {
          await window.JoSpaceSync.loadFromServer({ allowSeedUpload: true });
        }
        renderAll();
      } catch (err) {
        error.textContent = err.message || 'تعذر تسجيل الدخول';
        error.classList.remove('hidden');
      }
    }
    async function openPasswordModal() {
      if (!session.authenticated) return showToast('سجّل الدخول أولاً', false);
      const sel = document.getElementById('pw-target-user');
      const canManageAll = hasPerm('user_mgmt');
      if (canManageAll && window.JoSpaceSync) {
        try {
          const remoteUsers = await window.JoSpaceSync.fetchUsersForModal();
          if (remoteUsers.length) authUsers = remoteUsers;
        } catch (_) {}
      }
      const list = canManageAll ? authUsers : authUsers.filter(u => u.username === session.user.username);
      sel.innerHTML = list.map(u => `<option value="${escapeHtml(u.username)}">${escapeHtml(u.username)} — ${escapeHtml(u.name)}</option>`).join('');
      sel.value = session.user.username;
      document.getElementById('pw-current').value = '';
      document.getElementById('pw-new').value = '';
      document.getElementById('pw-confirm').value = '';
      const m = document.getElementById('pw-modal'); m.classList.remove('hidden'); m.classList.add('flex');
    }
    function closePasswordModal() {
      const m = document.getElementById('pw-modal'); m.classList.add('hidden'); m.classList.remove('flex');
    }
    async function handlePasswordChange(ev) {
      ev.preventDefault();
      const targetUser = document.getElementById('pw-target-user').value;
      const curPw = document.getElementById('pw-current').value;
      const newPw = document.getElementById('pw-new').value;
      const confPw = document.getElementById('pw-confirm').value;
      if (newPw !== confPw) return showToast('تأكيد كلمة المرور غير متطابق', false);
      try {
        const response = await fetch('/api/auth/password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ username: targetUser, currentPassword: curPw, newPassword: newPw })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'تعذر تحديث كلمة المرور');
        closePasswordModal();
        showToast('تم تحديث كلمة المرور بنجاح');
      } catch (err) {
        showToast(err.message || 'تعذر تحديث كلمة المرور', false);
      }
    }

    function quickSwitchRole(u) {
      const acc = authUsers.find(x => x.username === u);
      if (acc && acc.username === session.user?.username) renderAll();
    }
    function lockSession() { session.locked = true; document.getElementById('lock-user-info').textContent = session.user?.name || ''; const m = document.getElementById('lock-screen'); m.classList.remove('hidden'); m.classList.add('flex'); }
    async function unlockSession() {
      const password = document.getElementById('unlock-password')?.value || '';
      const error = document.getElementById('unlock-error');
      if (!password) {
        if (error) { error.textContent = 'أدخل كلمة المرور'; error.classList.remove('hidden'); }
        return;
      }
      try {
        const workstationId = session.ws?.id || '';
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ username: session.user.username, password, workstationId })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'كلمة المرور غير صحيحة');
        session.locked = false;
        session.remainingSec = 900;
        document.getElementById('unlock-password').value = '';
        if (error) error.classList.add('hidden');
        const m = document.getElementById('lock-screen');
        m.classList.add('hidden');
        m.classList.remove('flex');
      } catch (err) {
        if (error) { error.textContent = err.message || 'كلمة المرور غير صحيحة'; error.classList.remove('hidden'); }
      }
    }
    async function logoutSession() {
      try {
        if (window.JoSpaceSync?.hasPending()) {
          await window.JoSpaceSync.pushNow();
        }
        await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
      } catch (_) {}
      if (window.JoSpaceSync) window.JoSpaceSync.resetSession();
      session.authenticated = false;
      document.getElementById('login-screen').classList.remove('hidden');
    }

    const PAGE_TITLES = {
      dashboard: 'لوحة التحكم التنفيذية',
      employees: 'إدارة الموظفين',
      alumni: 'الموظفون السابقون والتسويات',
      payroll: 'الرواتب',
      ssc: 'كشف الضمان الاجتماعي',
      settings: 'إعدادات الرواتب والضمان',
      attendance: 'الدوام والشفتات وكشف البصمة',
      leaves: 'الإجازات والعطل الرسمية والعمل الإضافي',
      loans: 'السلف المالية (المادة 47)',
      assets: 'العهد والتسليم',
      commissions: 'التقييم والعمولات',
      procurement: 'المشتريات والمخازن',
      policy: 'اللوائح والسياسات والسلم الوظيفي',
      audit: 'سجل التدقيق الأمني',
      admin: 'الأجهزة والمحطات المعتمدة',
      server: 'إعدادات الخادم والتشغيل الداخلي'
    };

    function switchTab(tab) {
      if (tab === 'settings' && !hasPerm('payroll_approve')) return showToast('لا تملك صلاحية عرض إعدادات الرواتب', false);
      if (tab === 'ssc' && !hasPerm('payroll_read')) return showToast('لا تملك صلاحية عرض كشف الضمان', false);
      if (tab === 'procurement' && !hasPerm('procurement_read')) return showToast('لا تملك صلاحية عرض المشتريات', false);
      document.querySelectorAll('main > section').forEach(s => s.classList.add('hidden'));
      document.getElementById(`view-${tab}`).classList.remove('hidden');
      document.querySelectorAll('.nav-btn').forEach(b => {
        const active = b.dataset.nav === tab;
        b.className = active
          ? 'nav-btn flex w-full items-center justify-between rounded-xl bg-indigo-600 px-3.5 py-2.5 text-left font-bold text-white'
          : 'nav-btn flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left font-medium text-slate-300 hover:bg-white/10';
      });
      const settingsNav = document.querySelector('[data-nav="settings"]');
      if (settingsNav) settingsNav.classList.toggle('hidden', !hasPerm('payroll_approve'));
      const sscNav = document.querySelector('[data-nav="ssc"]');
      if (sscNav) sscNav.classList.toggle('hidden', !hasPerm('payroll_read'));
      const procurementNav = document.querySelector('[data-nav="procurement"]');
      if (procurementNav) procurementNav.classList.remove('hidden');
      if (tab === 'ssc' && typeof setSscStatusFilter === 'function') {
        setSscStatusFilter('all');
      }
      document.getElementById('page-title').textContent = PAGE_TITLES[tab] || tab;
      if (tab === 'server') renderServer();
      if (tab === 'procurement') {
        if (typeof loadProcurementDashboard === 'function') loadProcurementDashboard();
        if (typeof renderProcurementTab === 'function') renderProcurementTab('suppliers');
      }
      toggleSidebar(false);
    }

    function computeContractEndDate(hireDate, months) {
      if (!hireDate) return '';
      const d = new Date(hireDate + 'T00:00:00');
      if (Number.isNaN(d.getTime())) return '';
      d.setMonth(d.getMonth() + (Number(months) || 12));
      return d.toISOString().slice(0, 10);
    }
    function toggleContractDuration() {
      const isFixed = document.getElementById('emp-contract-type').value === 'عقد محدد المدة';
      document.getElementById('contract-duration-wrap').classList.toggle('hidden', !isFixed);
      document.getElementById('contract-end-wrap').classList.toggle('hidden', !isFixed);
      if (isFixed) {
        const endEl = document.getElementById('emp-contract-end');
        if (endEl && !endEl.value) {
          endEl.value = computeContractEndDate(document.getElementById('emp-hire-date').value, document.getElementById('emp-contract-months').value);
        }
      }
    }

    function syncSscRegistrationDateRules() {
      const hireDate = document.getElementById('emp-hire-date')?.value || '';
      const registrationDate = document.getElementById('emp-ssc-registration-date');
      if (!registrationDate) return;
      registrationDate.min = hireDate;
      validateSscRegistrationDate();
    }

    function validateSscRegistrationDate() {
      const hireDate = document.getElementById('emp-hire-date')?.value || '';
      const sscNumber = document.getElementById('emp-ssc-num');
      const registrationDate = document.getElementById('emp-ssc-registration-date');
      if (!sscNumber || !registrationDate) return;
      const hasSscNumber = Boolean(sscNumber.value.trim());
      const hasRegistrationDate = Boolean(registrationDate.value);
      registrationDate.required = hasSscNumber;
      sscNumber.required = hasRegistrationDate;
      sscNumber.setCustomValidity(
        hasRegistrationDate && !hasSscNumber
          ? 'أدخل رقم الضمان عند إدخال تاريخ التسجيل.'
          : ''
      );
      registrationDate.setCustomValidity(
        hasSscNumber && !registrationDate.value
          ? 'أدخل تاريخ التسجيل في الضمان عند إدخال رقم الضمان.'
          : (hireDate && registrationDate.value && registrationDate.value < hireDate
            ? 'تاريخ التسجيل في الضمان لا يمكن أن يسبق تاريخ بداية التوظيف.'
            : '')
      );
    }

    function getSuggestedJobGrade(role, dept = '') {
      const title = String(role || '').trim().toLowerCase();
      const department = String(dept || '').trim();
      let grade = null;
      if (/المدير العام|مدير عام|مدير عمليات الفندق|general manager|hotel manager|\bgm\b/.test(title)) grade = 'G1';
      else if (/director of f&b|director of rooms|director of finance|financial controller|director of human resources|director of sales|executive chef|director of engineering|division head|operations director|مدير الأغذية والمشروبات|مدير الغرف|مدير المالية|مدير الموارد البشرية|مدير المبيعات والتسويق|الشيف التنفيذي|مدير الهندسة|مدير الإدارة/.test(title)) grade = 'G2';
      else if (/front office manager|executive housekeeper|restaurant manager|outlet manager|event manager|controller|maintenance manager|security manager|spa manager|deputy general manager|operations manager|مدير المكاتب الأمامية|مدير الإشراف الداخلي|مدير المطعم|مدير الحفلات|مراقب مالي|مدير الصيانة|مدير الأمن|مدير السبا|مدير الاستقبال|مدير التدبير|مدير قسم|رئيس قسم/.test(title)) grade = 'G3';
      else if (/assistant front office|assistant restaurant|sous chef|night manager|senior supervisor|hr officer|مساعد مدير|سوس شيف|مدير المناوبة الليلية|مشرف أول|أخصائي موارد بشرية/.test(title)) grade = 'G4';
      else if (/f&b supervisor|front office supervisor|floor supervisor|chef de partie|maintenance supervisor|security supervisor|senior accountant|مشرف صالة|مشرف استقبال|مشرف طوابق|شيف قسم|مشرف صيانة|مشرف أمن|محاسب أول/.test(title)) grade = 'G5';
      else if (/receptionist|front desk agent|waiter|room attendant|commis|barista|bartender|reservation agent|storekeeper|technician|security officer|spa therapist|nurse|cashier|موظف استقبال|نادل|مضيف غرف|طباخ|أمين مخازن|فني صيانة|ضابط أمن|أخصائي مساج/.test(title)) grade = 'G6';
      else if (/kitchen steward|public area cleaner|bellman|laundry attendant|busser|runner|عامل تنظيف مطبخ|عامل مناطق عامة|حامل حقائب|عامل مغسلة|مساعد نادل/.test(title)) grade = 'G7';
      else if (/محاسب|منسق|أخصائي|اخصائي|اختصاصي|محلل|متخصص/.test(title)) grade = 'G5';
      else if (/خدمة الضيوف|كونسيرج|استقبال|حجوزات/.test(title) || department === 'خدمة الضيوف') {
        if (/أخصائي|اخصائي|اختصاصي|محلل|منسق|مسؤول|مدير|متخصص/.test(title)) grade = 'G5';
        else if (/موظف|ممثل|استقبال/.test(title)) grade = 'G6';
      } else if (/موظف مبيعات|مسؤول معرض|استشاري مبيعات|مبيعات|أمين صندوق|كاشير|فني|مهندس|أمين مستودع|منسق جرد|سائق|driver|technician/.test(title)) grade = 'G6';
      else if (/عامل تحميل|تحميل|عامل خدمات|خدمات عامة|موظف خدمات|عامل/.test(title)) grade = 'G7';
      return grade && (state.jobLadder || []).some(item => item.grade === grade) ? grade : '';
    }
    function populateEmployeeGradeOptions(selectedGrade = '') {
      const select = document.getElementById('emp-grade');
      if (!select) return;
      const ladder = Array.isArray(state.jobLadder) ? state.jobLadder : [];
      select.innerHTML = '<option value="">غير محدد</option>' + ladder.map(item =>
        `<option value="${escapeHtml(item.grade)}">${escapeHtml(item.grade)} — ${Number(item.minSalary).toLocaleString('en-US')}–${Number(item.maxSalary).toLocaleString('en-US')} د.أ</option>`
      ).join('');
      if (selectedGrade && !ladder.some(item => item.grade === selectedGrade)) {
        select.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(selectedGrade)}">${escapeHtml(selectedGrade)} — غير موجودة في السلم الحالي</option>`);
      }
      select.value = selectedGrade || '';
    }
    function refreshEmployeeGradeSuggestion() {
      const role = document.getElementById('emp-role')?.value || '';
      const dept = document.getElementById('emp-dept')?.value || '';
      const suggestionEl = document.getElementById('emp-grade-suggestion');
      const acceptButton = document.getElementById('emp-grade-accept');
      const select = document.getElementById('emp-grade');
      if (!suggestionEl || !select) return;
      const grade = getSuggestedJobGrade(role, dept);
      const suggested = (state.jobLadder || []).find(item => item.grade === grade);
      suggestionEl.textContent = suggested
        ? `اقتراح مبدئي حسب المسمى: ${suggested.grade} — ${suggested.role}`
        : 'لا يوجد اقتراح واضح لهذا المسمى؛ راجع المهام واختر الدرجة يدوياً.';
      if (acceptButton) acceptButton.disabled = !suggested;
      const selected = (state.jobLadder || []).find(item => item.grade === select.value);
      const salary = Number(document.getElementById('emp-salary')?.value);
      const warning = document.getElementById('emp-grade-salary-warning');
      const outsideRange = selected && Number.isFinite(salary) && salary > 0
        && (salary < Number(selected.minSalary) || salary > Number(selected.maxSalary));
      if (warning) {
        warning.textContent = outsideRange
          ? `الراتب الحالي خارج نطاق ${selected.grade} (${selected.minSalary}–${selected.maxSalary} د.أ). لا يتغير الراتب تلقائياً.`
          : '';
        warning.classList.toggle('hidden', !outsideRange);
      }
    }
    function acceptEmployeeGradeSuggestion() {
      const grade = getSuggestedJobGrade(
        document.getElementById('emp-role')?.value,
        document.getElementById('emp-dept')?.value
      );
      if (!grade) return showToast('لا يوجد اقتراح واضح؛ اختر الدرجة المناسبة يدوياً', false);
      document.getElementById('emp-grade').value = grade;
      refreshEmployeeGradeSuggestion();
    }
    async function approveSuggestedEmployeeGrade(empId) {
      if (!hasPerm('emp_write')) return showToast('لا تملك صلاحية اعتماد درجة الموظف', false);
      const emp = state.employees.find(item => String(item.id) === String(empId));
      if (!emp) return showToast('الموظف غير موجود', false);
      if (emp.grade) return showToast('للموظف درجة معتمدة مسبقاً؛ استخدم تعديل الملف لتغييرها', false);
      const grade = getSuggestedJobGrade(emp.role, emp.dept);
      const band = (state.jobLadder || []).find(item => item.grade === grade);
      if (!band) return showToast('لا يوجد اقتراح واضح؛ راجع الملف واختر الدرجة يدوياً', false);
      const salary = Number(emp.salary);
      const salaryWarning = salary < Number(band.minSalary) || salary > Number(band.maxSalary)
        ? ` الراتب الحالي ${salary} د.أ خارج نطاقها (${band.minSalary}–${band.maxSalary} د.أ). لن يتغير الراتب.`
        : '';
      if (!confirm(`اعتماد الدرجة ${grade} للموظف ${emp.name} بناءً على مسماه (${emp.role})؟${salaryWarning}`)) return;
      const previousGrade = emp.grade;
      const previousAuditLength = state.auditLog.length;
      emp.grade = grade;
      appendAudit('اعتماد درجة موظف', `${emp.name} (${emp.id}): ${grade} — اقتراح حسب المسمى`);
      if (!saveState()) {
        emp.grade = previousGrade;
        state.auditLog.length = previousAuditLength;
        return;
      }
      renderEmployees();
      const sync = window.JoSpaceSync;
      if (sync) {
        const synced = await sync.pushNow('اعتماد درجة موظف', `${emp.name} (${emp.id}): ${grade}`);
        if (!synced) {
          if (sync.hasPending()) return showToast('تم حفظ الدرجة محلياً والمزامنة قيد التنفيذ');
          return showToast('تم الحفظ محلياً، لكن تعذرت مزامنة درجة الموظف مع قاعدة البيانات', false);
        }
      }
      showToast(`تم اعتماد الدرجة ${grade} للموظف`);
    }

    function openEmployeeModal(id = null) {
      document.getElementById('emp-form').reset();
      document.getElementById('emp-photo-preview').classList.add('hidden');
      document.getElementById('emp-photo-data').value = '';
      if (id) {
        const e = state.employees.find(x => x.id === id); if (!e) return;
        document.getElementById('emp-modal-title').textContent = `تعديل (${e.id})`;
        document.getElementById('emp-id').value = e.id;
        document.getElementById('emp-name').value = e.name;
        document.getElementById('emp-role').value = e.role;
        document.getElementById('emp-dept').value = e.dept;
        document.getElementById('emp-branch').value = e.branch || '';
        document.getElementById('emp-manager').value = e.manager || DEPT_MANAGERS[e.dept] || '';
        document.getElementById('emp-shift').value = e.shift || 'A1';
        document.getElementById('emp-contract-type').value = e.contractType || 'عقد دائم';
        document.getElementById('emp-contract-months').value = e.contractMonths || 12;
        document.getElementById('emp-contract-end').value = e.contractEndDate || computeContractEndDate(e.hireDate, e.contractMonths || 12);
        toggleContractDuration();
        document.getElementById('emp-ssc-num').value = e.sscNumber || '';
        document.getElementById('emp-ssc-registration-date').value = e.sscRegistrationDate || '';
        document.getElementById('emp-national-id').value = e.nationalId || '';
        document.getElementById('emp-iban').value = e.iban || '';
        document.getElementById('emp-phone').value = e.phone || '';
        document.getElementById('emp-address').value = e.address || '';
        document.getElementById('emp-certs').value = e.certs || '';
        document.getElementById('emp-hire-date').value = e.hireDate || '';
        document.getElementById('emp-weekly-off-days').value = String(getEmployeeWeeklyOffCount(e));
        document.getElementById('emp-daily-hours').value = e.dailyHours ?? 8;
        document.getElementById('emp-status').value = e.status || 'فترة تجربة (3 أشهر)';
        document.getElementById('emp-opening-leave').value = e.openingLeaveBalance || 0;
        document.getElementById('emp-salary').value = e.salary;
        document.getElementById('emp-allow').value = e.allowances ?? 0;
        document.getElementById('emp-ins').value = e.insurance || 'NONE';
        document.getElementById('emp-ssc').value = e.sscStatus || 'قيد التسجيل';
        document.getElementById('emp-ref-name').value = e.refName || '';
        document.getElementById('emp-ref-phone').value = e.refPhone || '';
        document.getElementById('emp-photo-data').value = e.photo || '';
        if (e.photo) {
          const p = document.getElementById('emp-photo-preview');
          p.src = e.photo;
          p.classList.remove('hidden');
        }
      } else {
        document.getElementById('emp-modal-title').textContent = 'إضافة موظف';
        document.getElementById('emp-id').value = '';
        document.getElementById('emp-hire-date').value = '2026-12-21';
        document.getElementById('emp-weekly-off-days').value = '1';
        document.getElementById('emp-daily-hours').value = 8;
        document.getElementById('emp-ins').value = 'NONE';
        document.getElementById('emp-ssc').value = 'قيد التسجيل';
        document.getElementById('emp-status').value = 'فترة تجربة (3 أشهر)';
        autoAssignManager();
        toggleContractDuration();
      }
      populateEmployeeGradeOptions(id ? state.employees.find(e => e.id === id)?.grade || '' : '');
      refreshEmployeeGradeSuggestion();
      syncSscRegistrationDateRules();
      const m = document.getElementById('emp-modal'); m.classList.remove('hidden'); m.classList.add('flex');
    }
    function closeEmployeeModal() { const m = document.getElementById('emp-modal'); m.classList.add('hidden'); m.classList.remove('flex'); }
    function openSscEmployeeEdit(id) {
      if (!hasPerm('emp_write')) return showToast('لا تملك صلاحية تعديل بيانات الموظف', false);
      if (!state.employees.some(e => e.id === id)) return showToast('الموظف غير موجود', false);
      openEmployeeModal(id);
      document.getElementById('emp-ssc-section').scrollIntoView({ block: 'center', behavior: 'smooth' });
      document.getElementById('emp-ssc-num').focus({ preventScroll: true });
    }

    function handlePhotoUpload(ev) {
      const file = ev.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 320;
          let { width, height } = img;
          if (width > height && width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else if (height >= width && height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.75);
          document.getElementById('emp-photo-data').value = compressed;
          document.getElementById('emp-photo-url').value = '';
          const preview = document.getElementById('emp-photo-preview');
          preview.src = compressed;
          preview.classList.remove('hidden');
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    }

    function handleProfilePhotoUpload(ev) {
      const file = ev.target.files?.[0];
      const empId = document.getElementById('rec-emp-id')?.value;
      if (!file || !empId) return;
      const emp = state.employees.find(e => e.id === empId) || state.alumni.find(e => e.id === empId);
      if (!emp) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 320;
          let { width, height } = img;
          if (width > height && width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else if (height >= width && height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          emp.photo = canvas.toDataURL('image/jpeg', 0.78);
          appendAudit('تحديث صورة موظف', `${emp.name} (${emp.id})`);
          if (saveState()) {
            renderEmployees();
            renderAlumni();
            renderSscTable();
            openProfileModal(emp.id, emp.status === 'سابق');
            showToast('تم تحديث صورة الملف الشخصي');
          }
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
      ev.target.value = '';
    }

    function handleEmployeeFormEnter(ev) {
      if (ev.key !== 'Enter' || ev.isComposing || ev.defaultPrevented) return;
      const target = ev.target;
      if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
      if (['button', 'submit', 'reset', 'file', 'hidden'].includes(target.type)) return;

      const form = document.getElementById('emp-form');
      const fields = Array.from(form.querySelectorAll(
        'input:not([type="hidden"]):not([type="file"]):not([type="button"]):not([type="submit"]):not([disabled]), select:not([disabled])'
      )).filter(field => !field.closest('.hidden'));
      const index = fields.indexOf(target);
      if (index < 0) return;

      ev.preventDefault();
      const next = fields[index + 1];
      if (next) next.focus();
      else form.requestSubmit();
    }

    function saveEmployee(ev) {
      ev.preventDefault();
      try {
        const id = document.getElementById('emp-id').value;
        const oldEmp = id ? state.employees.find(e => e.id === id) : null;
        const sscNum = document.getElementById('emp-ssc-num').value.trim();
        const sscRegistrationDate = document.getElementById('emp-ssc-registration-date').value;
        const hireDate = document.getElementById('emp-hire-date').value;
        if (sscNum && !sscRegistrationDate) {
          validateSscRegistrationDate();
          showToast('أدخل تاريخ التسجيل في الضمان عند إدخال رقم الضمان', false);
          return;
        }
        if (sscRegistrationDate && !sscNum) {
          validateSscRegistrationDate();
          showToast('أدخل رقم الضمان عند إدخال تاريخ التسجيل', false);
          return;
        }
        if (hireDate && sscRegistrationDate && sscRegistrationDate < hireDate) {
          validateSscRegistrationDate();
          showToast('تاريخ التسجيل في الضمان لا يمكن أن يسبق تاريخ بداية التوظيف', false);
          return;
        }
        const salaryInput = document.getElementById('emp-salary');
        if (!salaryInput.value || !salaryInput.checkValidity()) {
          showToast('أدخل الراتب الأساسي بشكل صحيح (260 د.أ على الأقل)', false);
          salaryInput.focus();
          return;
        }
        const salary = Number(salaryInput.value);
        const natId = document.getElementById('emp-national-id').value.trim();
        const iban = document.getElementById('emp-iban').value.trim();
        if (oldEmp && (oldEmp.sscNumber !== sscNum || String(oldEmp.sscRegistrationDate || '') !== sscRegistrationDate || oldEmp.nationalId !== natId || oldEmp.iban !== iban)) {
          if (!confirm(`تنبيه أمني: تعديل حقول حساسة للموظف (${oldEmp.name}) — الضمان/الوطني/IBAN. متابعة؟`)) return;
          appendAudit('تعديل حقول حساسة', `${oldEmp.name} (${id})`);
        }
        const contractType = document.getElementById('emp-contract-type').value;
        const dept = document.getElementById('emp-dept').value;
        const photoData = document.getElementById('emp-photo-data').value.trim();
        const photoUrl = document.getElementById('emp-photo-url').value.trim();
        const photo = photoData || photoUrl || (oldEmp ? oldEmp.photo : '') || '';
        const payload = {
          name: document.getElementById('emp-name').value.trim(),
          role: document.getElementById('emp-role').value.trim(),
          dept,
          grade: document.getElementById('emp-grade').value,
          branch: document.getElementById('emp-branch').value,
          manager: document.getElementById('emp-manager').value.trim() || DEPT_MANAGERS[dept] || 'المدير العام (GM)',
          shift: document.getElementById('emp-shift').value,
          contractType,
          contractMonths: contractType === 'عقد محدد المدة' ? Number(document.getElementById('emp-contract-months').value) : null,
          contractEndDate: contractType === 'عقد محدد المدة' ? (document.getElementById('emp-contract-end').value || computeContractEndDate(document.getElementById('emp-hire-date').value, document.getElementById('emp-contract-months').value)) : '',
          sscNumber: sscNum,
          sscRegistrationDate,
          nationalId: natId,
          iban,
          phone: document.getElementById('emp-phone').value.trim(),
          address: document.getElementById('emp-address').value.trim(),
          certs: document.getElementById('emp-certs').value.trim(),
          hireDate,
          weeklyOffDays: Number(document.getElementById('emp-weekly-off-days').value) === 2 ? 2 : 1,
          dailyHours: Math.min(12, Math.max(1, Number(document.getElementById('emp-daily-hours').value) || 8)),
          restDays: Number(document.getElementById('emp-weekly-off-days').value) === 2 ? [5, 6] : [5],
          status: document.getElementById('emp-status').value,
          openingLeaveBalance: Number(document.getElementById('emp-opening-leave').value) || 0,
          salary,
          allowances: Number(document.getElementById('emp-allow').value) || 0,
          insurance: document.getElementById('emp-ins').value,
          sscStatus: document.getElementById('emp-ssc').value,
          refName: document.getElementById('emp-ref-name').value.trim(),
          refPhone: document.getElementById('emp-ref-phone').value.trim(),
          photo
        };
        if (oldEmp && String(oldEmp.grade || '') !== payload.grade) {
          appendAudit('تعديل درجة موظف', `${oldEmp.name} (${id}): ${oldEmp.grade || 'غير محدد'} ← ${payload.grade || 'غير محدد'}`);
        }
        if (id) {
          const idx = state.employees.findIndex(e => e.id === id);
          if (idx !== -1) state.employees[idx] = { ...state.employees[idx], ...payload };
        } else {
          if (!confirm(`تأكيد إضافة الموظف الجديد (${payload.name})؟`)) return;
          const usedNums = [...state.employees, ...(state.alumni || [])]
            .map(e => Number(String(e.id || '').replace(/\D+/g, '')))
            .filter(n => !Number.isNaN(n));
          const nextNum = (usedNums.length ? Math.max(...usedNums) : 0) + 1;
          const nid = String(nextNum);
          state.employees.unshift({
            id: nid, ...payload, target: 0, achieved: 0, commission: 0, rating: '4.5',
            evaluations: { semiAnnual: 0, annual: 0, notes: '' }, records: [], docs: []
          });
          appendAudit('إضافة موظف', `${payload.name} (${nid}) • الدرجة ${payload.grade || 'غير محددة'}`);
        }
        document.getElementById('emp-search').value = '';
        document.getElementById('emp-dept-filter').value = 'ALL';
        document.getElementById('emp-branch-filter').value = 'ALL';
        document.getElementById('emp-shift-filter').value = 'ALL';
        document.getElementById('emp-status-filter').value = 'ALL';

        if (!saveState()) return;
        closeEmployeeModal();
        renderAll();
        showToast('تم حفظ الموظف بنجاح');
      } catch (err) {
        console.error(err);
        showToast('تعذر الحفظ: تحقق من مساحة التخزين أو Console', false);
      }
    }

    function confirmEmployee(id) {
      if (!hasPerm('emp_write')) return showToast('لا تملك صلاحية تثبيت الموظف', false);
      const emp = state.employees.find(e => e.id === id); if (!emp) return;
      if (!confirm(`تأكيد تثبيت الموظف (${emp.name}) بعد انتهاء فترة التجربة؟`)) return;
      if (!confirm(`تأكيد تثبيت الموظف (${emp.name} — ${emp.id}) وإنهاء فترة التجربة؟`)) return;
      emp.status = 'مثبّت';
      appendAudit('تثبيت موظف', `${emp.name} (${id}) بعد تقييم فترة التجربة`);
      saveState(); renderAll(); showToast(`تم تثبيت ${emp.name}`);
    }
    function endProbationEmployee(id) {
      if (!hasPerm('emp_archive')) return showToast('لا تملك صلاحية إنهاء فترة التجربة', false);
      const emp = state.employees.find(e => e.id === id); if (!emp) return;
      if (!confirm(`تأكيد إنهاء فترة التجربة ونقل (${emp.name}) إلى الموظفين السابقين؟`)) return;
      const idx = state.employees.findIndex(e => e.id === id);
      if (idx === -1) return;
      const [removed] = state.employees.splice(idx, 1);
      removed.status = 'سابق';
      removed.exitReason = 'إنهاء فترة التجربة';
      removed.exitDate = '2026-12-21';
      state.alumni.unshift(removed);
      appendAudit('إنهاء فترة التجربة', `${removed.name} (${id})`);
      saveState(); renderAll(); showToast('تم إنهاء فترة التجربة');
    }

    function uploadEmployeeDoc(ev) {
      const f = ev.target.files?.[0]; const empId = document.getElementById('rec-emp-id').value;
      const emp = state.employees.find(e => e.id === empId) || state.alumni.find(e => e.id === empId);
      if (!f || !emp) return;
      const cat = document.getElementById('doc-category').value;
      const r = new FileReader();
      r.onload = () => {
        emp.docs = emp.docs || [];
        emp.docs.unshift({ id: Date.now(), category: cat, name: f.name, dataUrl: String(r.result || '') });
        if (saveState()) { openProfileModal(emp.id, emp.status === 'سابق'); showToast('تم رفع المرفق'); }
      };
      r.readAsDataURL(f);
    }
    function deleteEmployeeDoc(empId, docId) {
      const emp = state.employees.find(e => e.id === empId) || state.alumni.find(e => e.id === empId);
      if (!emp) return;
      emp.docs = (emp.docs || []).filter(d => d.id !== docId);
      saveState(); openProfileModal(emp.id, emp.status === 'سابق');
    }

    let editingJobLadder = false;
    function renderJobLadderRow(j, editable) {
      if (!editable) {
        return `<tr><td class="px-3 py-2 font-mono font-bold text-indigo-600">${escapeHtml(j.grade)}</td><td class="px-3 py-2 font-bold">${escapeHtml(j.role)}</td><td class="px-3 py-2">${escapeHtml(j.dept)}</td><td class="px-3 py-2 text-xs">${escapeHtml(j.manager)}</td><td class="px-3 py-2 font-bold text-emerald-600" dir="ltr">${Number(j.minSalary).toLocaleString('en-US')} – ${Number(j.maxSalary).toLocaleString('en-US')}</td></tr>`;
      }
      const inputClass = 'rounded-lg border dark:border-slate-700 dark:bg-slate-900 px-2 py-1.5 text-xs';
      return `<tr data-job-ladder-row>
        <td class="px-2 py-2"><input data-field="grade" aria-label="الدرجة" class="${inputClass} w-full min-w-20 font-mono" value="${escapeHtml(j.grade)}" /></td>
        <td class="px-2 py-2"><input data-field="role" aria-label="المسمى الوظيفي" class="${inputClass} w-full min-w-64 font-bold" value="${escapeHtml(j.role)}" /></td>
        <td class="px-2 py-2"><input data-field="dept" aria-label="القسم" class="${inputClass} w-full min-w-40" value="${escapeHtml(j.dept)}" /></td>
        <td class="px-2 py-2"><input data-field="manager" aria-label="المدير المباشر" class="${inputClass} w-full min-w-40" value="${escapeHtml(j.manager)}" /></td>
        <td class="px-2 py-2"><div class="flex items-center gap-1" dir="ltr"><input data-field="minSalary" type="number" min="0" step="0.01" aria-label="الحد الأدنى للراتب" class="${inputClass} w-24 text-center font-bold" value="${escapeHtml(j.minSalary)}" /><span>–</span><input data-field="maxSalary" type="number" min="0" step="0.01" aria-label="الحد الأعلى للراتب" class="${inputClass} w-24 text-center font-bold" value="${escapeHtml(j.maxSalary)}" /></div></td>
        <td class="no-print px-2 py-2 text-center"><button type="button" onclick="removeJobLadderRow(this)" class="rounded-lg bg-rose-50 dark:bg-rose-950/60 px-2 py-1 text-xs font-bold text-rose-600">حذف</button></td>
      </tr>`;
    }
    function renderJobLadder() {
      const ladder = Array.isArray(state.jobLadder) ? state.jobLadder : [];
      const canEdit = hasPerm('emp_write');
      const actions = document.getElementById('job-ladder-actions');
      if (actions) {
        actions.innerHTML = !canEdit
          ? ''
          : editingJobLadder
            ? '<button onclick="addJobLadderRow()" class="rounded-xl border dark:border-slate-700 px-3 py-1.5 text-xs font-bold">+ إضافة درجة</button><button onclick="cancelJobLadderEdit()" class="rounded-xl border dark:border-slate-700 px-3 py-1.5 text-xs">إلغاء</button><button onclick="saveJobLadder()" class="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">حفظ السلم</button>'
            : '<button onclick="startJobLadderEdit()" class="rounded-xl border border-emerald-600 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">تعديل السلم</button>';
      }
      const tbody = document.getElementById('job-ladder-tbody');
      if (tbody) tbody.innerHTML = ladder.map(j => renderJobLadderRow(j, canEdit && editingJobLadder)).join('');
    }
    function startJobLadderEdit() {
      if (!hasPerm('emp_write')) return showToast('لا تملك صلاحية تعديل السلم الوظيفي', false);
      editingJobLadder = true;
      renderJobLadder();
    }
    function cancelJobLadderEdit() {
      editingJobLadder = false;
      renderJobLadder();
    }
    function addJobLadderRow() {
      if (!hasPerm('emp_write') || !editingJobLadder) return;
      const tbody = document.getElementById('job-ladder-tbody');
      const usedGrades = new Set(Array.from(tbody.querySelectorAll('[data-field="grade"]'), input => input.value.trim().toUpperCase()));
      let nextNumber = 1;
      while (usedGrades.has(`G${nextNumber}`)) nextNumber++;
      tbody.insertAdjacentHTML('beforeend', renderJobLadderRow({
        grade: `G${nextNumber}`, role: '', dept: '', manager: '', minSalary: '', maxSalary: ''
      }, true));
    }
    function removeJobLadderRow(button) {
      if (!hasPerm('emp_write') || !editingJobLadder) return;
      button.closest('tr')?.remove();
    }
    async function saveJobLadder() {
      if (!hasPerm('emp_write') || !editingJobLadder) return showToast('لا تملك صلاحية تعديل السلم الوظيفي', false);
      const rows = Array.from(document.querySelectorAll('#job-ladder-tbody tr[data-job-ladder-row]'));
      if (!rows.length) return showToast('يجب أن يحتوي السلم على درجة واحدة على الأقل', false);
      const ladder = [];
      for (const row of rows) {
        const values = Object.fromEntries(Array.from(row.querySelectorAll('[data-field]'), input => [input.dataset.field, input.value.trim()]));
        const minSalary = Number(values.minSalary);
        const maxSalary = Number(values.maxSalary);
        if (!values.grade || !values.role || !values.dept || !values.manager || values.minSalary === '' || values.maxSalary === ''
            || !Number.isFinite(minSalary) || !Number.isFinite(maxSalary) || minSalary < 0 || maxSalary < minSalary) {
          return showToast('أكمل بيانات كل درجة وتأكد أن نطاق الراتب صحيح', false);
        }
        ladder.push({ grade: values.grade.toUpperCase(), role: values.role, dept: values.dept, manager: values.manager, minSalary, maxSalary });
      }
      const grades = ladder.map(j => j.grade.toLocaleLowerCase());
      if (new Set(grades).size !== grades.length) return showToast('رمز الدرجة يجب أن يكون فريداً', false);
      for (let i = 0; i < ladder.length - 1; i++) {
        if (ladder[i].minSalary <= ladder[i + 1].maxSalary) {
          return showToast(`نطاق ${ladder[i].grade} يجب أن يكون أعلى من سقف ${ladder[i + 1].grade} لمنع تداخل الدرجات`, false);
        }
      }
      const previousLadder = state.jobLadder;
      const previousAuditLength = state.auditLog.length;
      state.jobLadder = ladder;
      appendAudit('تعديل السلم الوظيفي', ladder.map(j => `${j.grade} ${j.minSalary}-${j.maxSalary} د.أ`).join(' | '));
      if (!saveState()) {
        state.jobLadder = previousLadder;
        state.auditLog.length = previousAuditLength;
        return;
      }
      editingJobLadder = false;
      renderJobLadder();
      const summary = `حفظ ${ladder.length} درجات وظيفية`;
      if (window.JoSpaceSync) {
        const sync = window.JoSpaceSync;
        const synced = await sync.pushNow('تعديل السلم الوظيفي', summary);
        if (!synced) {
          if (sync.hasPending()) return showToast('تم حفظ السلم محلياً والمزامنة قيد التنفيذ');
          return showToast('تم الحفظ محلياً، لكن تعذرت مزامنة السلم مع قاعدة البيانات', false);
        }
      }
      showToast('تم حفظ السلم الوظيفي');
    }

    function renderPolicy() {
      renderJobLadder();
      state.policies = state.policies || DEFAULT_POLICIES;
      document.getElementById('policy-sections').innerHTML = state.policies.map((p, idx) => `
        <div class="rounded-xl border dark:border-slate-800 p-4 flex items-start justify-between gap-3">
          <div>
            <h3 class="font-bold text-slate-900 dark:text-white">${escapeHtml(p.title)}</h3>
            <div class="mt-1.5 space-y-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              ${String(p.body || '').split(' | ').map(line => `<div>• ${escapeHtml(line)}</div>`).join('')}
            </div>
          </div>
          <div class="no-print flex shrink-0 gap-1.5">
            <button onclick="editPolicyRule(${idx})" class="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-bold">تعديل</button>
            <button onclick="deletePolicyRule(${idx})" class="rounded-lg bg-rose-50 dark:bg-rose-950/60 px-2.5 py-1 text-xs font-bold text-rose-600">حذف</button>
          </div>
        </div>
      `).join('');
    }
    function savePolicyRule(ev) {
      ev.preventDefault();
      const idx = Number(document.getElementById('policy-edit-idx').value);
      const item = { title: document.getElementById('policy-title').value.trim(), body: document.getElementById('policy-body').value.trim() };
      if (idx >= 0) state.policies[idx] = item; else state.policies.unshift(item);
      saveState(); resetPolicyForm(); renderPolicy(); showToast('تم حفظ اللائحة');
    }
    function editPolicyRule(idx) {
      const p = state.policies[idx]; if (!p) return;
      document.getElementById('policy-edit-idx').value = idx;
      document.getElementById('policy-title').value = p.title;
      document.getElementById('policy-body').value = p.body;
    }
    function deletePolicyRule(idx) { if (!confirm('حذف هذه اللائحة؟')) return; state.policies.splice(idx, 1); saveState(); renderPolicy(); }
    function resetPolicyForm() { document.getElementById('policy-edit-idx').value = -1; document.getElementById('policy-title').value = ''; document.getElementById('policy-body').value = ''; }

