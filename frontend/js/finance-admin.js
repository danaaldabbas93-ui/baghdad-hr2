    function saveLoanPolicyConfig() {
      if (!hasPerm('payroll_approve')) return showToast('لا تملك صلاحية تعديل سياسة السلف', false);
      state.config.advancePct = Math.min(50, Math.max(10, Number(document.getElementById('cfg-adv-pct')?.value) || 35));
      state.config.loanInstallmentPct = Math.min(25, Math.max(5, Number(document.getElementById('cfg-loan-inst-pct')?.value) || 10));
      const advanceOption = document.querySelector('#loan-type option[value="Advance"]'); if (advanceOption) advanceOption.textContent = `سلفة شهرية (${state.config.advancePct}%)`;
      saveState(); renderLoanEligibility(); showToast('تم تحديث سياسة السلف');
    }
    function getLoanEligibility(emp, loanType) {
      const advPct = Number(state.config.advancePct ?? 35);
      const instPct = Number(state.config.loanInstallmentPct ?? 10);
      const tenureMonths = getTenureMonths(emp.hireDate);
      const activeLoan = state.loans.find(l => l.empId === emp.id && l.remaining > 0);
      const maxAdv = +((emp.salary * advPct) / 100).toFixed(2);
      const maxEmerg = +emp.salary.toFixed(2);
      const maxInst = +((emp.salary * instPct) / 100).toFixed(2);
      const dayOfRef = REF_DATE.getDate();
      const inWindow = dayOfRef >= 15 && dayOfRef <= 20;
      const reasons = [];
      if (loanType === 'Advance') { if (emp.status !== 'مثبّت' && tenureMonths < 3) { reasons.push('لم يكمل فترة التجربة (3 أشهر)'); } } else {
        if (tenureMonths < 12) reasons.push('يتطلب سنة خدمة كاملة');
      }
      if (activeLoan) reasons.push(`لديه سلفة قائمة (${activeLoan.remaining} د.أ)`);
      const maxAmount = loanType === 'Advance' ? maxAdv : maxEmerg;
      return { eligible: reasons.length === 0, reasons, maxAmount, maxInst, activeLoan, inWindow, tenureMonths };
    }
    function renderLoanEligibility() {
      const empId = document.getElementById('loan-emp')?.value;
      const emp = state.employees.find(e => e.id === empId) || state.employees[0];
      if (!emp) return;
      const loanType = document.getElementById('loan-type')?.value || 'Advance';
      const el = getLoanEligibility(emp, loanType);
      const reqAmt = Number(document.getElementById('loan-amount')?.value) || 0;
      const instInput = document.getElementById('loan-installment');
      if (instInput && loanType === 'Advance') instInput.value = reqAmt || el.maxInst;
      else if (instInput && Number(instInput.value) > el.maxInst) instInput.value = el.maxInst;
      const card = document.getElementById('loan-eligibility-card');
      if (!card) return;
      card.innerHTML = `
        <div>الراتب الأساسي: <strong>${emp.salary} د.أ</strong></div>
        <div>الحد الأقصى للسلفة: <strong class="text-indigo-600">${el.maxAmount.toFixed(2)} د.أ</strong></div>
        <div>سقف القسط (مادة 47): <strong class="text-emerald-600">${el.maxInst.toFixed(2)} د.أ</strong></div>
        <div>فترة التقديم (15–20): <strong>${el.inWindow?'ضمن الفترة':'خارج الفترة'}</strong></div>
        <div>الحالة: <strong class="${el.eligible?'text-emerald-600':'text-rose-600'}">${el.eligible?'مؤهل':el.reasons.join(' • ')}</strong></div>
      `;
    }
    function canApproveLoanFinance() {
      if (!session.authenticated || !session.user) return false;
      return session.user.role === 'accountant' || session.user.role === 'executive';
    }
    function addLoan() {
      if (!hasPerm('loan_write')) return showToast('لا تملك صلاحية تقديم طلب سلفة', false);
      const empId = normalizeEmployeeId(document.getElementById('loan-emp').value);
      const emp = state.employees.find(e => e.id === empId); if (!emp) return;
      const loanType = document.getElementById('loan-type').value;
      const t = Number(document.getElementById('loan-amount').value) || 0;
      const inst = Number(document.getElementById('loan-installment').value) || 0;
      const bypass = document.getElementById('loan-bypass-window')?.checked;
      const el = getLoanEligibility(emp, loanType);
      if (t <= 0 || inst <= 0) return showToast('أدخل مبلغاً وقسطاً صحيحين', false);
      if (!el.eligible && !bypass) return showToast(`غير مؤهل: ${el.reasons.join('، ')}`, false);
      if (t > el.maxAmount && !bypass) return showToast(`المبلغ يتجاوز السقف المسموح (${el.maxAmount} د.أ)`, false);
      if (loanType === 'Emergency' && inst > el.maxInst && !bypass) return showToast(`القسط يتجاوز 10% من الأجر (${el.maxInst} د.أ)`, false);
      const finalInst = loanType === 'Advance' ? t : inst;
      const note = document.getElementById('loan-note')?.value.trim() || '';
      const reqId = Date.now();
      state.loanRequests = state.loanRequests || [];
      state.loanRequests.unshift({
        id: reqId,
        empId,
        type: loanType,
        total: t,
        installment: finalInst,
        note,
        date: new Date().toISOString().slice(0, 10),
        requestedBy: session.user?.name || 'مستخدم',
        status: 'بانتظار المدير المالي'
      });
      appendAudit('طلب سلفة', `تنبيه للمدير المالي: طلب سلفة ${loanType === 'Emergency' ? 'طارئة' : 'شهرية'} للموظف ${emp.name} (${emp.id}) بمبلغ ${t} د.أ`);
      saveState();
      renderAll();
      showToast('تم إضافة طلب السلفة وإرسال تنبيه للمدير المالي للاعتماد');
    }
    function decideLoanRequest(reqId, decision) {
      if (!canApproveLoanFinance()) {
        return showToast('قبول أو رفض طلب السلفة متاح للمدير المالي أو الإدارة التنفيذية فقط', false);
      }
      const req = (state.loanRequests || []).find(r => r.id === reqId);
      if (!req || req.status !== 'بانتظار المدير المالي') return;
      const emp = state.employees.find(e => e.id === req.empId);
      if (decision === 'approved') {
        req.status = 'موافق عليه';
        req.decidedBy = session.user?.name || 'المدير المالي';
        req.decidedAt = new Date().toLocaleString('en-GB');
        state.loans.unshift({
          id: Date.now(),
          empId: req.empId,
          type: req.type,
          total: req.total,
          installment: req.installment,
          remaining: req.total,
          note: req.note || `معتمد من المدير المالي (طلب #${req.id})`
        });
        appendAudit('اعتماد سلفة (مالي)', `تم قبول وصرف السلفة للموظف ${emp?.name || req.empId} بمبلغ ${req.total} د.أ`);
        showToast('تم قبول طلب السلفة وصرفها');
      } else {
        req.status = 'مرفوض';
        req.decidedBy = session.user?.name || 'المدير المالي';
        req.decidedAt = new Date().toLocaleString('en-GB');
        appendAudit('رفض سلفة (مالي)', `تم رفض طلب السلفة للموظف ${emp?.name || req.empId} بمبلغ ${req.total} د.أ`);
        showToast('تم رفض طلب السلفة');
      }
      saveState();
      renderAll();
    }
    function renderLoanRequests() {
      const tbody = document.getElementById('loan-requests-tbody');
      if (!tbody) return;
      const reqs = state.loanRequests || [];
      const pendingCount = reqs.filter(r => r.status === 'بانتظار المدير المالي').length;
      const badge = document.getElementById('loan-pending-badge');
      if (badge) badge.textContent = `${pendingCount} معلق`;
      const m = Object.fromEntries(state.employees.map(e => [e.id, e]));
      const canDecide = canApproveLoanFinance();
      tbody.innerHTML = reqs.map(r => {
        const emp = m[r.empId];
        const statusCls = r.status === 'موافق عليه'
          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
          : (r.status === 'مرفوض' ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300');
        const actions = r.status === 'بانتظار المدير المالي'
          ? (canDecide
              ? `<button onclick="decideLoanRequest(${r.id},'approved')" class="rounded bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white">قبول</button> <button onclick="decideLoanRequest(${r.id},'rejected')" class="rounded bg-rose-600 px-2.5 py-1 text-xs font-bold text-white">رفض</button>`
              : `<span class="text-[11px] text-slate-400">بانتظار المدير المالي</span>`)
          : `<span class="text-[11px] text-slate-500">${escapeHtml(r.decidedBy || '')}</span>`;
        return `<tr>
          <td class="px-4 py-3 font-bold">${escapeHtml(emp?.name || r.empId)} <span class="font-mono text-xs text-slate-400">(${escapeHtml(r.empId)})</span></td>
          <td class="px-4 py-3 text-xs">${r.type === 'Emergency' ? 'طارئة مقسطة' : 'شهرية'}</td>
          <td class="px-4 py-3 font-bold">${r.total} د.أ</td>
          <td class="px-4 py-3">${r.installment} د.أ</td>
          <td class="px-4 py-3 font-mono text-xs date-ltr" dir="ltr">${escapeHtml(formatDateDisplay(r.date))}</td>
          <td class="px-4 py-3"><span class="rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusCls}">${escapeHtml(r.status)}</span></td>
          <td class="px-4 py-3 text-center whitespace-nowrap">${actions}</td>
        </tr>`;
      }).join('') || '<tr><td colspan="7" class="px-4 py-5 text-center text-slate-400">لا توجد طلبات سلف</td></tr>';
    }
    function payLoan(id) {
      if (!hasPerm('loan_write')) return showToast('لا تملك صلاحية خصم القسط', false); const l=state.loans.find(x=>x.id===id); if(l)l.remaining=Math.max(0,l.remaining-l.installment); saveState(); renderAll(); }
    function renderLoans() {
      const m=Object.fromEntries(state.employees.map(e=>[e.id,e]));
      document.getElementById('loans-tbody').innerHTML=state.loans.map(l=>{
        const emp = m[l.empId];
        const maxInst = emp ? +((emp.salary * (Number(state.config.loanInstallmentPct||10)/100)).toFixed(2)) : l.installment;
        const ok = l.remaining === 0 || (l.type === 'Advance' ? l.installment >= l.remaining : l.installment <= maxInst);
        return `<tr><td class="px-4 py-3 font-bold">${emp?.name||l.empId}</td><td class="px-4 py-3 text-xs">${l.type==='Emergency'?'طارئة مقسطة':'شهرية'}</td><td class="px-4 py-3">${l.total}</td><td class="px-4 py-3">${l.installment}</td><td class="px-4 py-3 text-rose-600 font-bold">${l.remaining}</td><td class="px-4 py-3 text-xs">${ok?'<span class="text-emerald-600 font-bold">متوافق</span>':'<span class="text-amber-600 font-bold">راجع القسط</span>'}</td><td class="px-4 py-3 text-center"><button onclick="payLoan(${l.id})" class="rounded bg-slate-900 px-3 py-1 text-xs text-white">خصم قسط</button></td></tr>`;
      }).join('');
      renderLoanEligibility();
      renderLoanRequests();
    }

    function addAsset() {
      if (!hasPerm('asset_write')) return showToast('لا تملك صلاحية تسليم العهد', false);
      const n = document.getElementById('asset-name').value.trim(); if (!n) return;
      const empId = document.getElementById('asset-emp').value;
      const emp = state.employees.find(e => e.id === empId);
      const handoverDate = document.getElementById('asset-handover-date').value || '2026-12-21';
      if (!confirm(`تأكيد تسليم العهدة (${n}) للموظف (${emp?.name || empId}) بتاريخ ${formatDateDisplay(handoverDate)}؟`)) return;
      state.assets.unshift({ id: Date.now(), empId, name: n, serial: document.getElementById('asset-serial').value.trim() || 'BG', handoverDate, returnDate: '', status: 'في العهدة' });
      appendAudit('تسليم عهدة', `${n} -> ${emp?.name} (${formatDateDisplay(handoverDate)})`);
      saveState(); renderAll(); showToast('تم تسليم العهدة');
    }
    function returnAsset(id) {
      if (!hasPerm('asset_write')) return showToast('لا تملك صلاحية إرجاع العهد', false);
      const a = state.assets.find(x => x.id === id); if (!a) return;
      const retDate = prompt('أدخل تاريخ إرجاع العهدة (YYYY-MM-DD):', '2026-12-21');
      if (!retDate) return;
      if (!confirm(`تأكيد إرجاع العهدة (${a.name}) بتاريخ ${formatDateDisplay(retDate)}؟`)) return;
      a.status = 'تم الإرجاع'; a.returnDate = retDate;
      appendAudit('إرجاع عهدة', `${a.name} (${formatDateDisplay(retDate)})`);
      saveState(); renderAll(); showToast('تم إرجاع العهدة');
    }
    function renderAssets() {
      const m = Object.fromEntries(state.employees.map(e => [e.id, e]));
      document.getElementById('assets-tbody').innerHTML = state.assets.map(a => `<tr><td class="px-4 py-3 font-bold">${m[a.empId]?.name||a.empId}</td><td class="px-4 py-3">${a.name}</td><td class="px-4 py-3 font-mono text-xs">${a.serial}</td><td class="px-4 py-3 font-mono text-xs date-ltr" dir="ltr">${formatDateDisplay(a.handoverDate)}</td><td class="px-4 py-3 font-mono text-xs date-ltr" dir="ltr">${formatDateDisplay(a.returnDate)}</td><td class="px-4 py-3">${a.status}</td><td class="px-4 py-3 text-center">${a.status==='في العهدة'?`<button onclick="returnAsset(${a.id})" class="rounded bg-amber-50 dark:bg-amber-950/60 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">إرجاع</button>`:'—'}</td></tr>`).join('');
    }

    function renderCommissions() {
      const q = (document.getElementById('comm-search')?.value || '').trim().toLowerCase();
      const list = (typeof window.sortEmployeesById === "function"
       ? window.sortEmployeesById(state.employees)
       : state.employees
      ).filter(e => (['الأغذية والمشروبات','المبيعات والتسويق','الفعاليات والقاعات'].includes(e.dept)) && (!q || e.name.toLowerCase().includes(q) || String(e.id || '').toLowerCase().includes(q))).slice(0, 20);
      document.getElementById('commissions-tbody').innerHTML = list.map(e => `<tr><td class="px-4 py-2 font-bold">${e.name}</td><td class="px-4 py-2">${e.dept}</td><td class="px-4 py-2">${e.target}</td><td class="px-4 py-2"><input data-comm-id="${e.id}" type="number" value="${e.achieved}" class="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-2.5 py-1 font-bold tabular-nums"/></td><td class="px-4 py-2 text-emerald-600 dark:text-emerald-400 font-bold">${e.commission||0}</td></tr>`).join('');
    }
    function saveCommissions() {
      if (!hasPerm('comm_write')) return showToast('لا تملك صلاحية حفظ العمولات', false); document.querySelectorAll('[data-comm-id]').forEach(i=>{const e=state.employees.find(x=>x.id===i.dataset.commId);if(!e)return;e.achieved=Number(i.value)||0;e.commission=e.achieved>e.target?Math.round((e.achieved-e.target)*0.04):Math.round(e.achieved*0.01);}); saveState(); renderAll(); showToast('تم الحفظ'); }

    function renderAudit() { document.getElementById('audit-tbody').innerHTML=(state.auditLog||[]).slice(0,60).map(a=>`<tr><td class="px-4 py-2 text-slate-500 date-ltr" dir="ltr">${escapeHtml(a.time)}</td><td class="px-4 py-2 font-bold">${escapeHtml(a.user)}</td><td class="px-4 py-2 font-mono">${escapeHtml(a.ws)}</td><td class="px-4 py-2 font-bold">${escapeHtml(a.action)}</td><td class="px-4 py-2">${escapeHtml(formatDatesInText(a.summary))}</td></tr>`).join(''); }
    function renderWorkstations() {
      document.getElementById('ws-tbody').innerHTML = state.workstations.map((w, idx) => `<tr><td class="py-2 font-bold">${escapeHtml(w.id)}</td><td class="py-2">${escapeHtml(w.ip)}</td><td class="py-2 font-sans">${escapeHtml(w.dept)}</td><td class="py-2 text-right font-sans">${idx >= 2 ? `<button onclick="removeWorkstation(${idx})" class="rounded bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 text-xs font-bold text-rose-600">حذف</button>` : '<span class="text-slate-400 text-xs">أساسي</span>'}</td></tr>`).join('');
    }
    function addWorkstation() {
      if (!hasPerm('admin_ws')) return showToast('لا تملك صلاحية إدارة الأجهزة', false);
      const id = document.getElementById('ws-new-id').value.trim(), ip = document.getElementById('ws-new-ip').value.trim(), dept = document.getElementById('ws-new-dept').value.trim() || 'داخلي';
      if (!id || !ip) return;
      state.workstations.push({ id, ip, dept, active: true });
      appendAudit('إضافة جهاز', `${id} (${ip})`);
      saveState(); renderWorkstations(); renderServer(); renderLoginGate(); showToast('تمت إضافة الجهاز');
    }
    function removeWorkstation(idx) {
      if (!hasPerm('admin_ws')) return showToast('لا تملك صلاحية إدارة الأجهزة', false);
      const removed = state.workstations[idx];
      state.workstations.splice(idx, 1);
      appendAudit('حذف جهاز', removed?.id || '');
      saveState(); renderWorkstations(); renderLoginGate(); showToast('تم حذف الجهاز');
    }

    function downloadCSV(filename, rows) {
      const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g,'""')}"`).join(',')).join('\n');
      const b = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = filename; a.click(); URL.revokeObjectURL(u);
    }
    function exportEmployeesCSV() { downloadCSV('jo_space-employees-ltr.csv',[['ID','Name','Department','Grade','Branch','Manager','Shift','Contract','SSC_Number','National_ID','IBAN','Status','Salary'],...state.employees.map(e=>[e.id,e.name,e.dept,e.grade||'',e.branch||'',e.manager||'',e.shift,e.contractType||'',e.sscNumber||'',e.nationalId||'',e.iban||'',e.status,e.salary])]); }
    function exportAlumniCSV() { downloadCSV('jo_space-alumni-ltr.csv',[['ID','Name','Department','SSC_Number','Hire_Date','Exit_Date','Reason'],...(state.alumni||[]).map(e=>[e.id,e.name,e.dept,e.sscNumber||'',e.hireDate||'',e.exitDate||'',e.exitReason||''])]); }
    function exportPayrollCSV() { downloadCSV('jo_space-payroll-ltr.csv',[['ID','Name','SSC_Number','Gross','Overtime_Pay','SSC_Emp','SSC_Comp','Net'],...state.employees.map(e=>{const p=computeEmployeePayroll(e);return[e.id,e.name,e.sscNumber||'',p.gross,p.overtimePay,p.sscEmp.toFixed(2),p.sscComp.toFixed(2),p.net.toFixed(2)];})]); }
    function exportSscCSV() { downloadCSV('jo_space-ssc-ltr.csv',[['ID','Name','Base_Salary','SSC_Number','SSC_Emp','SSC_Comp'],...state.employees.map(e=>{const p=computeEmployeePayroll(e);return[e.id,e.name,Number(e.salary||0).toFixed(2),e.sscNumber||'',p.sscEmp.toFixed(2),p.sscComp.toFixed(2)];})]); }
    function exportRosterCSV() { const emp=state.employees.find(e=>e.id===document.getElementById('roster-emp').value)||state.employees[0]; const mo=document.getElementById('payroll-month').value; const {rows}=getRosterRowsForMonth(emp,mo); downloadCSV(`roster-${emp.id}-${mo}-ltr.csv`,[['Date','Day','Shift','CheckIn','CheckOut','Status','Deduction'],...rows.map(r=>[r.dateStr,r.dow,r.shift,r.checkIn,r.checkOut,r.status,r.deduction])]); }
    function exportEncashmentCSV() { downloadCSV('leave-encashment-ltr.csv',[['ID','Name','Tenure_Years','Annual_Quota','Remaining_Days','Encashment_JOD'],...state.employees.map(e=>{const lv=computeLeaveEntitlement(e);return[e.id,e.name,lv.years,lv.annualEntitlement,lv.remaining,lv.encashmentValue];})]); }
    function exportFullBackup() { const b=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}); const u=URL.createObjectURL(b); const a=document.createElement('a'); a.href=u; a.download='jo-space-backup.json'; a.click(); URL.revokeObjectURL(u); }
    function importFullBackup(ev) {
      if (!hasPerm('export_json')) return showToast('لا تملك صلاحية استيراد النسخة الاحتياطية', false);
      const f = ev.target.files?.[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const data = JSON.parse(String(r.result || '{}'));
          if (!Array.isArray(data.employees)) return showToast('ملف JSON غير صالح', false);
          if (!confirm('سيتم استبدال البيانات الحالية بمحتوى النسخة الاحتياطية. متابعة؟')) return;
          const seed = generateSeedData();
          state = { ...seed, ...data, config: { ...seed.config, ...(data.config || {}) } };
          appendAudit('استيراد نسخة JSON', f.name);
          saveState(); populateSelects(); renderAll(); showToast('تم استيراد النسخة الاحتياطية');
        } catch { showToast('تعذر قراءة ملف JSON', false); }
      };
      r.readAsText(f);
      ev.target.value = '';
    }
    function confirmResetData() {
      if (!hasPerm('reset_data')) return showToast('لا تملك صلاحية إعادة الضبط', false);
      if (!confirm('تحذير: سيتم مسح جميع البيانات الحالية وإعادة تحميل البيانات التجريبية. هل أنت متأكد؟')) return;
      state = generateSeedData();
      appendAudit('إعادة ضبط البيانات', 'استعادة البيانات التجريبية');
      saveState();
      renderAll();
      showToast('تمت إعادة الضبط');
    }
    function lockPayrollRun() {
      if (!hasPerm('payroll_approve')) return showToast('لا تملك صلاحية اعتماد وقفل الرواتب', false);
      const mo = document.getElementById('payroll-month')?.value || new Date().toISOString().slice(0, 7);
      state.config.lockedMonths = state.config.lockedMonths || [];
      if (state.config.lockedMonths.includes(mo)) return showToast(`شهر ${mo} مقفل مسبقاً`, false);
      state.loanPayments = state.loanPayments || [];
      let deductedCount = 0;
      let totalDeducted = 0;
      const today = new Date().toISOString().slice(0, 10);
      state.loans.forEach(l => {
        const rem = Number(l.remaining || 0);
        if (rem <= 0) return;
        const alreadyRecorded = state.loanPayments.some(p => p.loanId === l.id && p.month === mo);
        if (alreadyRecorded) return;
        const amt = +Math.min(Number(l.installment || 0), rem).toFixed(2);
        if (amt <= 0) return;
        l.remaining = +(rem - amt).toFixed(2);
        state.loanPayments.unshift({ id: Date.now() + Math.random(), loanId: l.id, empId: l.empId, amount: amt, method: 'PAYROLL', month: mo, date: today });
        deductedCount++;
        totalDeducted = +(totalDeducted + amt).toFixed(2);
      });
      state.config.lockedMonths.push(mo);
      appendAudit('اعتماد وقفل رواتب', `قفل ${mo} — أقساط سلف مسجلة: ${deductedCount} بإجمالي ${totalDeducted.toFixed(2)} د.أ`);
      saveState();
      renderAll();
      showToast(`تم قفل ${mo}`);
    }

    function renderDashboard() {
      const emps = Array.isArray(state.employees) ? state.employees : [];
      const expiringContracts = [].filter(x => x && x.daysLeft <= 30);
      const expBanner = document.getElementById('contract-expiry-banner');
      if (expBanner) {
        if (expiringContracts.length) {
          expBanner.classList.remove('hidden');
          const expList = document.getElementById('contract-expiry-list');
          if (expList) {
            expList.innerHTML = expiringContracts.map(({ emp: e, daysLeft }) => `
              <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs">
                <div><strong>${escapeHtml(e.name)}</strong> <span class="text-slate-500">(${daysLeft <= 0 ? `منتهي منذ ${Math.abs(daysLeft)} يوم` : `ينتهي خلال ${daysLeft} يوم`})</span></div>
                <button onclick="openEmployeeModal('${e.id}')" class="rounded-lg bg-indigo-600 px-2.5 py-1 font-bold text-white">تجديد / مراجعة</button>
              </div>
            `).join('');
          }
        } else {
          expBanner.classList.add('hidden');
        }
      }
      const probationEmployees = emps
        .map(emp => ({ emp, prob: getProbationState(emp) }))
        .filter(({ prob }) => prob.phase !== 'confirmed');
      const probationAlerts = probationEmployees
        .filter(({ prob }) => prob.phase === 'warning_2w' || prob.phase === 'due');
      const noticeAlerts = emps.filter(emp => Boolean(emp.resignationNoticeDate));
      const banner = document.getElementById('probation-alert-banner');
      if (banner) {
        if (probationAlerts.length) {
          banner.classList.remove('hidden');
          const probList = document.getElementById('probation-ready-list');
          if (probList) {
            probList.innerHTML = probationAlerts.map(({ emp: e, prob }) => `
              <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs">
                <div><strong>${escapeHtml(e.name)}</strong> <span class="text-slate-500">(${prob.daysLeft <= 0 ? 'أكمل 3 أشهر' : `متبقي ${prob.daysLeft} يوم`})</span></div>
                <div class="flex gap-1.5">
                  ${hasPerm('emp_write') ? `<button onclick="confirmEmployee('${e.id}')" class="rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white">تثبيت</button>` : ''}
                  ${hasPerm('emp_archive') ? `<button onclick="endProbationEmployee('${e.id}')" class="rounded-lg bg-rose-600 px-2.5 py-1 font-bold text-white">إنهاء تجربة</button>` : ''}
                </div>
              </div>
            `).join('');
          }
        } else {
          banner.classList.add('hidden');
        }
      }

let g=0,n=0,se=0,sc=0,ins=0,ded=0,ot=0;
      emps.forEach(e=>{const p=computeEmployeePayroll(e);g+=p.gross;n+=p.net;se+=p.sscEmp;sc+=p.sscComp;ins+=p.ins;ded+=p.lateDed+p.unpaidDeduction+p.loanDed;ot+=p.overtimePay;});
      document.getElementById('kpi-employees').textContent=emps.length; document.getElementById('kpi-contracts').textContent=`${emps.length} عقد ساري`;
      document.getElementById('kpi-net-payroll').textContent=`${n.toLocaleString('en-US',{maximumFractionDigits:0})} د.أ`; document.getElementById('kpi-gross-payroll').textContent=`الإجمالي: ${g.toLocaleString('en-US',{maximumFractionDigits:0})} د.أ`;
      document.getElementById('kpi-overtime-total').textContent=`${ot.toFixed(0)} د.أ`; document.getElementById('kpi-pending-leaves-text').textContent=`${state.leaves.filter(l=>l.status==='معلق').length} طلب معلق`;
      document.getElementById('kpi-ssc-pending').textContent=emps.filter(e=>e.sscStatus!=='مسجل').length;
      document.getElementById('kpi-fixed-contracts').textContent=emps.filter(e=>e.contractType==='عقد محدد المدة').length;
      document.getElementById('kpi-active-assets').textContent=state.assets.filter(a=>a.status==='في العهدة').length;

      const m=Object.fromEntries(emps.map(e=>[e.id,e]));
      { const __el = document.getElementById('dash-leaves-list'); if (__el) __el.innerHTML = state.leaves.slice(0,5).map(l=>`<div class="flex justify-between py-2"><div><strong>${m[l.empId]?.name||l.empId}</strong> • ${l.type} (${l.days})</div><span class="text-xs font-bold text-amber-600">${l.status}</span></div>`).join(''); }
      const pendingLeavesCount = state.leaves.filter(l=>l.status==='معلق').length;
      const sscPendingCount = emps.filter(e=>e.sscStatus!=='مسجل').length;
      const noShowCount = state.attendance.filter(a => {
        if (a.status !== 'No Show') return false;
        const date = String(a.date || '').trim().slice(0, 10);
        return !(state.publicHolidays || []).some(h =>
          String(typeof h === 'string' ? h : h?.date || '').trim().slice(0, 10) === date
        );
      }).length;
      const activeAssetsCount = state.assets.filter(a=>a.status==='في العهدة').length;
      const pendingLoanReqsCount = (state.loanRequests || []).filter(r=>r.status==='بانتظار المدير المالي').length;
      const heroL = document.getElementById('hero-pending-leaves'); if (heroL) heroL.textContent = pendingLeavesCount;
      const heroP = document.getElementById('hero-prob-count'); if (heroP) heroP.textContent = probationEmployees.length;
      const heroS = document.getElementById('hero-ssc-count'); if (heroS) heroS.textContent = sscPendingCount;
      const priorityItems = [
        pendingLeavesCount > 0 ? { prio: 1, label: `طلبات إجازات وإضافي معلقة (${pendingLeavesCount})`, sub: 'بانتظار اعتماد المدير المباشر', tab: 'leaves', color: 'border-amber-300 bg-amber-50/70 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200' } : null,
        pendingLoanReqsCount > 0 ? { prio: 1, label: `طلبات سلف بانتظار المدير المالي (${pendingLoanReqsCount})`, sub: 'تنبيه: مراجعة وقبول أو رفض طلبات السلف', tab: 'loans', color: 'border-rose-300 bg-rose-50/70 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200' } : null,
        probationEmployees.length > 0 ? { prio: 2, label: `موظفون في فترة التجربة (${probationEmployees.length})`, sub: probationAlerts.length ? `${probationAlerts.length} بحاجة إلى تقييم أو تثبيت خلال أسبوعين` : 'متابعة مدة التجربة والتجهيز للتقييم', tab: 'employees', filter: 'probation', color: 'border-rose-300 bg-rose-50/70 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200' } : null,
        noticeAlerts.length > 0 ? { prio: 2, label: `موظفون خلال إنذار الاستقالة (${noticeAlerts.length})`, sub: 'متابعة آخر يوم عمل وإجراءات التسوية', tab: 'employees', filter: 'notice', color: 'border-amber-300 bg-amber-50/70 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200' } : null,
        expiringContracts.length > 0 ? { prio: 2, label: `عقود محددة المدة قريبة الانتهاء (${expiringContracts.length})`, sub: 'خلال 30 يوماً أو منتهية — مراجعة التجديد', tab: 'employees', color: 'border-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200' } : null,
        sscPendingCount > 0 ? { prio: 3, label: `موظفون بانتظار تسجيل الضمان (${sscPendingCount})`, sub: 'مراجعة أرقام الضمان وكشف SSC', tab: 'ssc', filter: 'ssc_pending', color: 'border-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200' } : null,
        noShowCount > 0 ? { prio: 4, label: `حالات غياب بدون عذر No Show (${noShowCount})`, sub: 'مراجعة كشف الدوام الشهري والخصومات', tab: 'attendance', color: 'border-slate-300 bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200' } : null,
        activeAssetsCount > 0 ? { prio: 5, label: `عهد قيد الاستخدام (${activeAssetsCount})`, sub: 'متابعة تسليم وإرجاع العهد', tab: 'assets', color: 'border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200' } : null
      ].filter(Boolean);
      const badgeEl = document.getElementById('dash-alerts-badge'); if (badgeEl) badgeEl.textContent = `${priorityItems.length} تنبيه`;
      const prioBox = document.getElementById('dash-priority-alerts');
      if (prioBox) prioBox.innerHTML = priorityItems.map(it => `<button type="button" onclick="${it.filter === 'ssc_pending' ? `openSscPendingFilter()` : (it.filter ? `openEmployeeAlertFilter('${it.filter}')` : `switchTab('${it.tab}')`)}" aria-label="مراجعة ${it.label}" class="flex min-h-[92px] items-center justify-between gap-4 rounded-xl border ${it.color} px-5 py-4 text-right transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"><div><div class="text-sm font-extrabold">${it.prio}. ${it.label}</div><div class="mt-1 text-xs leading-5 opacity-80">${it.sub}</div></div><span class="shrink-0 text-sm font-extrabold">مراجعة ⬅</span></button>`).join('') || '<div class="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500 dark:border-slate-700">لا توجد تنبيهات معلقة</div>';
      { const __el = document.getElementById('dash-alerts-list'); if (__el) __el.innerHTML = `<div class="rounded-xl bg-amber-50 dark:bg-amber-950/50 p-3">موظفون في فترة التجربة: <strong>${probationEmployees.length}</strong> • بحاجة إلى التقييم: <strong>${probationAlerts.length}</strong></div><div class="rounded-xl bg-rose-50 dark:bg-rose-950/50 p-3">No Show: <strong>${noShowCount}</strong></div>`; }
      const depts=['الإدارة التنفيذية','الاستقبال والحجوزات','الغرف والتدبير الفندقي','الأغذية والمشروبات','المطبخ','المالية والمحاسبة','الموارد البشرية','المشتريات والمخازن','الصيانة والأعمال الفنية','الأمن والسلامة','المبيعات والتسويق','تقنية المعلومات','الفعاليات والقاعات','خدمة الضيوف'];
      const dashboardTextColor = document.documentElement.classList.contains('dark') ? '#cbd5e1' : '#475569';
      const dashboardGridColor = document.documentElement.classList.contains('dark') ? 'rgba(148, 163, 184, 0.16)' : 'rgba(100, 116, 139, 0.18)';
      if(deptChartInstance)deptChartInstance.destroy();
      deptChartInstance=new Chart(document.getElementById('deptChart'),{type:'bar',data:{labels:depts,datasets:[{label:'الموظفون',data:depts.map(d=>emps.filter(e=>e.dept===d).length),backgroundColor:'#4f46e5',borderRadius:8}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:dashboardTextColor,font:{size:13},padding:16,boxWidth:14}}},scales:{x:{ticks:{color:dashboardTextColor,font:{size:12}},grid:{color:dashboardGridColor}},y:{beginAtZero:true,ticks:{color:dashboardTextColor,font:{size:12},precision:0},grid:{color:dashboardGridColor}}}}});
      if(costChartInstance)costChartInstance.destroy();
      const costLabels = ['الصافي', 'الضمان', 'التأمين', 'خصومات'];
      const formatCostAmount = value => `${(Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} د.أ`;
      const formatCostPercent = (value, values) => {
        const total = values.reduce((sum, amount) => sum + amount, 0);
        return `${total ? ((value / total) * 100).toFixed(1) : '0.0'}%`;
      };
      costChartInstance = new Chart(document.getElementById('costChart'), {
        type: 'doughnut',
        data: {
          labels: costLabels,
          datasets: [{ data: [n, se + sc, ins, ded], backgroundColor: ['#10b981', '#4f46e5', '#f59e0b', '#f43f5e'] }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                color: dashboardTextColor,
                font: { size: 13 },
                padding: 16,
                boxWidth: 14,
                generateLabels(chart) {
                  const dataset = chart.data.datasets[0];
                  const values = dataset.data.map(value => Number(value) || 0);
                  return chart.data.labels.map((label, index) => {
                    const color = Array.isArray(dataset.backgroundColor) ? dataset.backgroundColor[index] : dataset.backgroundColor;
                    const value = values[index];
                    return {
                      text: `${label}: ${formatCostAmount(value)} (${formatCostPercent(value, values)})`,
                      fillStyle: color,
                      strokeStyle: color,
                      fontColor: dashboardTextColor,
                      lineWidth: 1,
                      hidden: !chart.getDataVisibility(index),
                      index
                    };
                  });
                }
              }
            },
            tooltip: {
              callbacks: {
                label(context) {
                  const values = context.dataset.data.map(value => Number(value) || 0);
                  const value = Number(context.raw) || 0;
                  return `${context.label}: ${formatCostAmount(value)} (${formatCostPercent(value, values)})`;
                }
              }
            }
          }
        }
      });
    }
        function normalizeDocTypes() {
      if (!Array.isArray(state.employees)) return;
      let changed = false;
      state.employees.forEach(e => {
        if (Array.isArray(e.docs)) {
          e.docs.forEach(d => {
            if (!d) return;
            if (!d.category && d.type) { d.category = d.type; changed = true; }
            if (d.type === 'عقد / أخرى') { d.type = 'عقد عمل'; changed = true; }
            if (d.category === 'عقد / أخرى') { d.category = 'عقد عمل'; changed = true; }
          });
        }
      });
      if (changed) saveState();
    }

    function renderServer() {
      const grid = document.getElementById('server-overview-grid');
      const box = document.getElementById('server-details-box');
      if (!grid || !box) return;
      const ws = session.ws || state.workstations?.[0] || { id: 'SERVER-LOCAL', ip: '127.0.0.1', dept: 'داخلي' };
      const rawJson = JSON.stringify(state || {});
      const sizeKb = (new Blob([rawJson]).size / 1024).toFixed(1);
      const lockedMonths = (state.config?.lockedMonths || []).join('، ') || 'لا يوجد';
      const activeCount = (state.employees || []).length;
      const alumniCount = (state.alumni || []).length;

      grid.innerHTML = [
        ['المحطة / الجهاز', `${ws.id} (${ws.ip || '—'})`],
        ['المستخدم الحالي', session.user ? `${session.user.name} (${ROLES[session.user.role]?.label || session.user.role})` : 'غير مسجل'],
        ['حجم البيانات المحفوظة', `${sizeKb} KB`],
        ['السجلات النشطة / السابقة', `${activeCount} نشط • ${alumniCount} سابق`]
      ].map(([k, v]) => `<div class="rounded-xl border dark:border-slate-800 p-3.5"><div class="text-[11px] text-slate-500">${escapeHtml(k)}</div><div class="mt-1 font-extrabold text-slate-900 dark:text-white">${escapeHtml(v)}</div></div>`).join('');

      box.innerHTML = `
        <div><strong>مفتاح التخزين المحلي:</strong> <span class="font-mono">${escapeHtml(STORAGE_KEY)}</span></div>
        <div><strong>الأشهر المقفلة:</strong> ${escapeHtml(lockedMonths)}</div>
        <div><strong>المتصفح / المنصة:</strong> <span class="font-mono">${escapeHtml(navigator.userAgent || '—')}</span></div>
      `;
    }
    function renderAll() {
      if (typeof window.sortEmployeesById === "function") {
        state.employees = window.sortEmployeesById(state.employees);
        state.alumni = window.sortEmployeesById(state.alumni);
      }
      syncPublicHolidayAttendance();
      const cfgEmp = document.getElementById('cfg-ssc-emp'); if (cfgEmp) cfgEmp.value = state.config.sscEmp ?? 7.5;
      const cfgComp = document.getElementById('cfg-ssc-comp'); if (cfgComp) cfgComp.value = state.config.sscComp ?? 14.25;
      const cfgCap = document.getElementById('cfg-ssc-cap'); if (cfgCap) cfgCap.value = state.config.sscCap ?? 3000;
      const cfgInsA = document.getElementById('cfg-ins-a'); if (cfgInsA) cfgInsA.value = state.config.insA ?? 35;
      const cfgInsB = document.getElementById('cfg-ins-b'); if (cfgInsB) cfgInsB.value = state.config.insB ?? 20;
      const cfgLate = document.getElementById('cfg-max-late-pct'); if (cfgLate) cfgLate.value = state.config.maxLateDeductionPct ?? 15;
      const cfgBreak = document.getElementById('cfg-break-minutes'); if (cfgBreak) cfgBreak.value = state.config.breakMinutes ?? 60;
      const cfgOvertime = document.getElementById('cfg-overtime-rate'); if (cfgOvertime) cfgOvertime.value = state.config.overtimeRate ?? 2;
      const cfgOvertimeMode = document.getElementById('cfg-overtime-mode'); if (cfgOvertimeMode) cfgOvertimeMode.value = state.config.overtimeMode ?? 'approval';
      const cfgPublic = document.getElementById('cfg-public-rate'); if (cfgPublic) cfgPublic.value = state.config.publicHolidayRate ?? 1.5;
      const cfgMaxOvertime = document.getElementById('cfg-max-overtime-hours'); if (cfgMaxOvertime) cfgMaxOvertime.value = state.config.maxOvertimeHoursPerDay ?? 2;
      const cfgAdv = document.getElementById('cfg-adv-pct'); if (cfgAdv) cfgAdv.value = state.config.advancePct ?? 35;
      const cfgInstPct = document.getElementById('cfg-loan-inst-pct'); if (cfgInstPct) cfgInstPct.value = state.config.loanInstallmentPct ?? 10;
      const advanceOption = document.querySelector('#loan-type option[value="Advance"]'); if (advanceOption) advanceOption.textContent = `سلفة شهرية (${state.config.advancePct ?? 35}%)`;
      const cfgLeaveMode = document.getElementById('cfg-leave-accrual-mode'); if (cfgLeaveMode) cfgLeaveMode.value = state.config.leaveAccrualMode || 'cap';
      document.getElementById('nav-emp-count').textContent=state.employees.length; document.getElementById('nav-alumni-count').textContent=(state.alumni||[]).length; document.getElementById('nav-pending-leaves').textContent=state.leaves.filter(l=>l.status==='معلق').length;
      populateSelects(); renderShiftsConfig(); renderDashboard(); renderEmployees(); renderAlumni(); renderPayroll(); renderSscTable(); renderMonthlyRoster(); renderLeaves(); renderLoans(); renderAssets(); renderCommissions(); renderPolicy(); renderAudit(); renderWorkstations();
    }
    setInterval(()=>{if(!session.authenticated||session.locked)return;session.remainingSec=Math.max(0,session.remainingSec-1);const m=String(Math.floor(session.remainingSec/60)).padStart(2,'0'),s=String(session.remainingSec%60).padStart(2,'0');document.getElementById('session-timeout-badge').textContent=`انتهاء الجلسة بعد ${m}:${s}`;if(session.remainingSec===0)lockSession();},1000);
    window.addEventListener('DOMContentLoaded',async()=>{
      initDarkMode();
      try {
        const response = await fetch('/api/auth/me', { credentials: 'same-origin' });
        if (response.ok) {
          const data = await response.json();
          const acc = { username: data.user.username, name: data.user.name, role: data.user.role };
          session = { user: acc, ws: state.workstations[0] || DEFAULT_WORKSTATIONS[0], remainingSec: 900, locked: false, authenticated: true };
          const sw = document.getElementById('role-switcher');
          if (sw) sw.innerHTML = `<option value="${escapeHtml(acc.username)}">${escapeHtml(acc.username)} (${escapeHtml(ROLES[acc.role]?.label || acc.role)})</option>`;
          document.getElementById('login-screen').classList.add('hidden');
          if (window.JoSpaceSync) {
            await window.JoSpaceSync.loadFromServer({ allowSeedUpload: true });
          }
        }
      } catch (_) {}
      await ensureAuthUsers();
      renderLoginGate();
      switchTab('dashboard');
      syncPublicHolidayAttendance();
      renderAll();
    });
