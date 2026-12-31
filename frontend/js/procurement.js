(function () {
  let suppliers = [];
  let items = [];
  let requests = [];
  let quotations = [];
  let orders = [];
  let receipts = [];

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);
  }

  async function procurementRequest(path, options = {}) {
    const response = await fetch(path, {
      credentials: 'same-origin',
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'تعذر تنفيذ العملية');
    return data;
  }

  function setupEnterNavigation(container) {
    if (container.dataset.enterNavigation === 'true') return;
    container.dataset.enterNavigation = 'true';
    container.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      if (!(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLSelectElement)) return;
      event.preventDefault();
      const card = event.target.closest('.rounded-2xl') || container;
      const controls = Array.from(card.querySelectorAll('input, select, button'))
        .filter(control => !control.disabled && control.offsetParent !== null);
      const index = controls.indexOf(event.target);
      if (index >= 0 && index < controls.length - 1) {
        controls[index + 1].focus();
      }
    });
  }

  function statusBadge(status) {
    const labels = {
      pending_department: 'بانتظار اعتماد القسم',
      pending_finance: 'بانتظار اعتماد المالية',
      approved: 'معتمد',
      ordered: 'تم إصدار أمر شراء',
      partial_received: 'استلام جزئي',
      received: 'تم الاستلام',
      rejected: 'مرفوض',
      cancelled: 'ملغي',
      issued: 'صادر',
      partial: 'جزئي',
      submitted: 'مقدم',
      posted: 'مرحّل'
    };
    return `<span class="rounded-full bg-indigo-50 px-2 py-1 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">${escapeHtml(labels[status] || status)}</span>`;
  }

  async function loadDashboard() {
    try {
      const data = await procurementRequest('/api/procurement/dashboard');
      document.getElementById('proc-suppliers-count').textContent = data.suppliers || 0;
      document.getElementById('proc-items-count').textContent = data.items || 0;
      document.getElementById('proc-requests-count').textContent = data.openRequests || 0;
      document.getElementById('proc-request-value').textContent = `${Number(data.requestValue || 0).toLocaleString('en-US')} د.أ`;
      document.getElementById('proc-orders-count').textContent = data.purchaseOrders || 0;
      document.getElementById('proc-receipts-count').textContent = data.receipts || 0;
      document.getElementById('proc-low-stock').textContent = data.lowStock || 0;
    } catch (err) {
      showToast?.(err.message, false);
    }
  }

  function setActiveTab(tab) {
    document.querySelectorAll('[data-proc-tab]').forEach(button => {
      const active = button.dataset.procTab === tab;
      button.className = active
        ? 'rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white'
        : 'rounded-xl border dark:border-slate-700 px-3 py-2 text-xs font-bold';
    });
  }

  async function renderProcurementTab(tab) {
    setActiveTab(tab);
    const container = document.getElementById('procurement-content');
    if (!container) return;
    setupEnterNavigation(container);
    await loadDashboard();
    try {
      if (tab === 'suppliers') await renderSuppliers(container);
      if (tab === 'items') await renderItems(container);
      if (tab === 'requests') await renderRequests(container);
      if (tab === 'quotations') await renderQuotations(container);
      if (tab === 'orders') await renderOrders(container);
      if (tab === 'journal') await renderJournal(container);
    } catch (err) {
      container.innerHTML = `<div class="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-700">${escapeHtml(err.message)}</div>`;
    }
  }

  async function renderSuppliers(container) {
    suppliers = await procurementRequest('/api/procurement/suppliers');
    container.innerHTML = `
      <div class="rounded-2xl border dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h3 class="font-extrabold mb-3">إضافة مورد</h3>
        <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input id="supplier-code" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="رمز المورد" />
          <input id="supplier-name" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="اسم المورد" />
          <input id="supplier-category" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="التصنيف" value="عام" />
          <input id="supplier-tax" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="الرقم الضريبي" />
          <input id="supplier-phone" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="الهاتف" />
          <input id="supplier-email" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="البريد الإلكتروني" />
        </div>
        <button onclick="createProcurementSupplier()" class="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white">حفظ المورد</button>
      </div>
      <div class="overflow-hidden rounded-2xl border dark:border-slate-800 bg-white dark:bg-slate-900">
        <table class="w-full text-sm"><thead class="bg-slate-50 dark:bg-slate-800 text-xs"><tr><th class="px-4 py-3">الرمز</th><th>المورد</th><th>التصنيف</th><th>الهاتف</th><th>البريد</th></tr></thead>
        <tbody class="divide-y dark:divide-slate-800">${suppliers.map(s => `<tr><td class="px-4 py-3 font-mono">${escapeHtml(s.code)}</td><td class="px-4 py-3 font-bold">${escapeHtml(s.name)}</td><td>${escapeHtml(s.category)}</td><td>${escapeHtml(s.phone || '—')}</td><td>${escapeHtml(s.email || '—')}</td></tr>`).join('') || '<tr><td colspan="5" class="px-4 py-8 text-center text-slate-400">لا يوجد موردون</td></tr>'}</tbody></table>
      </div>`;
    const skuInput = document.getElementById('item-sku');
    if (skuInput) {
      skuInput.addEventListener('input', () => { skuInput.dataset.manual = 'true'; });
      updateGeneratedSku();
    }
  }

  function generateSku(category, name) {
    const normalize = value => String(value || '')
      .normalize('NFKD')
      .replace(/[^\w\s]/g, '')
      .trim()
      .split(/\s+/)
      .map(part => part.charAt(0))
      .join('')
      .replace(/_/g, '')
      .toUpperCase();
    const catCode = normalize(category) || 'GEN';
    const nameCode = normalize(name) || 'ITEM';
    const nextNumber = Math.max(
      0,
      ...items.map(item => {
        const match = String(item.sku || '').match(/(\d+)$/);
        return match ? Number(match[1]) : 0;
      })
    ) + 1;
    return `${catCode}-${nameCode}-${String(nextNumber).padStart(4, '0')}`;
  }

  function updateGeneratedSku() {
    const sku = document.getElementById('item-sku');
    if (!sku || sku.dataset.manual === 'true') return;
    const category = document.getElementById('item-category')?.value || 'عام';
    const name = document.getElementById('item-name')?.value || '';
    sku.value = generateSku(category, name);
  }

  window.updateGeneratedSku = updateGeneratedSku;

  async function renderItems(container) {
    items = await procurementRequest('/api/procurement/items');
    container.innerHTML = `
      <div class="rounded-2xl border dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h3 class="font-extrabold mb-3">إضافة صنف للمخزون</h3>
        <div class="grid grid-cols-1 gap-3 md:grid-cols-6">
          <div class="md:col-span-1">
            <input id="item-sku" class="w-full rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm font-mono" placeholder="SKU تلقائي" />
          </div>
          <input id="item-name" oninput="updateGeneratedSku()" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="اسم الصنف" />
          <input id="item-category" oninput="updateGeneratedSku()" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="التصنيف" value="عام" />
          <input id="item-uom" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="الوحدة" value="قطعة" />
          <input id="item-min" type="number" min="0" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="حد الطلب" value="0" />
          <input id="item-stock" type="number" min="0" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="الرصيد الافتتاحي" value="0" />
        </div>
        <button onclick="createProcurementItem()" class="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white">حفظ الصنف</button>
      </div>
      <div class="overflow-hidden rounded-2xl border dark:border-slate-800 bg-white dark:bg-slate-900">
        <table class="w-full text-sm"><thead class="bg-slate-50 dark:bg-slate-800 text-xs"><tr><th class="px-4 py-3">SKU</th><th>الصنف</th><th>التصنيف</th><th>الوحدة</th><th>الرصيد</th><th>حد الطلب</th><th>آخر تكلفة</th></tr></thead>
        <tbody class="divide-y dark:divide-slate-800">${items.map(i => `<tr><td class="px-4 py-3 font-mono">${escapeHtml(i.sku)}</td><td class="px-4 py-3 font-bold">${escapeHtml(i.name)}</td><td>${escapeHtml(i.category)}</td><td>${escapeHtml(i.uom)}</td><td class="${Number(i.current_stock) <= Number(i.min_stock) ? 'text-rose-600 font-bold' : ''}">${Number(i.current_stock).toLocaleString('en-US')}</td><td>${Number(i.min_stock).toLocaleString('en-US')}</td><td>${Number(i.last_cost).toFixed(3)}</td></tr>`).join('') || '<tr><td colspan="7" class="px-4 py-8 text-center text-slate-400">لا توجد أصناف</td></tr>'}</tbody></table>
      </div>`;
  }

  async function renderRequests(container) {
    requests = await procurementRequest('/api/procurement/requests');
    items = await procurementRequest('/api/procurement/items');
    container.innerHTML = `
      <div class="rounded-2xl border dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h3 class="font-extrabold mb-3">طلب شراء جديد</h3>
        <div class="grid grid-cols-1 gap-3 md:grid-cols-4">
          <select id="pr-department" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm"><option>الإدارة التنفيذية</option><option>الاستقبال والحجوزات</option><option>الغرف والتدبير الفندقي</option><option>الأغذية والمشروبات</option><option>المطبخ</option><option>المالية والمحاسبة</option><option>الموارد البشرية</option><option>المشتريات والمخازن</option><option>الصيانة والأعمال الفنية</option></select>
          <input id="pr-required-date" type="date" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" />
          <select id="pr-item-id" onchange="fillRequestItemDefaults()" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm"><option value="">اختر الصنف</option>${items.map(i => `<option value="${i.id}" data-name="${escapeHtml(i.name)}" data-uom="${escapeHtml(i.uom)}" data-cost="${i.last_cost}">${escapeHtml(i.name)} (${escapeHtml(i.sku)})</option>`).join('')}</select>
          <input id="pr-quantity" type="number" min="0.001" step="0.001" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="الكمية" />
          <input id="pr-unit" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="الوحدة" value="قطعة" />
          <input id="pr-cost" type="number" min="0" step="0.001" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="التكلفة التقديرية" />
          <input id="pr-notes" class="md:col-span-2 rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="ملاحظات" />
        </div>
        <button onclick="createPurchaseRequest()" class="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white">إرسال طلب الشراء</button>
      </div>
      <div class="overflow-hidden rounded-2xl border dark:border-slate-800 bg-white dark:bg-slate-900">
        <table class="w-full text-sm"><thead class="bg-slate-50 dark:bg-slate-800 text-xs"><tr><th class="px-4 py-3">الرقم</th><th>القسم</th><th>الحالة</th><th>القيمة التقديرية</th><th>التاريخ المطلوب</th><th>الإجراءات</th></tr></thead>
        <tbody class="divide-y dark:divide-slate-800">${requests.map(r => `<tr><td class="px-4 py-3 font-mono">${escapeHtml(r.request_no)}</td><td>${escapeHtml(r.department)}</td><td>${statusBadge(r.status)}</td><td>${Number(r.estimated_total).toFixed(3)} د.أ</td><td>${escapeHtml(r.required_date || '—')}</td><td class="px-4 py-3">${requestActions(r)}</td></tr>`).join('') || '<tr><td colspan="6" class="px-4 py-8 text-center text-slate-400">لا توجد طلبات</td></tr>'}</tbody></table>
      </div>`;
  }

  async function renderQuotations(container) {
    suppliers = await procurementRequest('/api/procurement/suppliers');
    requests = await procurementRequest('/api/procurement/requests');
    quotations = await procurementRequest('/api/procurement/quotations');
    container.innerHTML = `
      <div class="rounded-2xl border dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h3 class="font-extrabold mb-3">تسجيل عرض مورد</h3>
        <div class="grid grid-cols-1 gap-3 md:grid-cols-5">
          <select id="quote-request" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm"><option value="">بدون طلب مرتبط</option>${requests.map(r => `<option value="${r.id}">${escapeHtml(r.request_no)} - ${escapeHtml(r.department)}</option>`).join('')}</select>
          <select id="quote-supplier" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm">${suppliers.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}</select>
          <input id="quote-total" type="number" min="0" step="0.001" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="إجمالي العرض" />
          <input id="quote-valid" type="date" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" />
          <button onclick="createProcurementQuotation()" class="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white">حفظ العرض</button>
        </div>
      </div>
      <div class="overflow-hidden rounded-2xl border dark:border-slate-800 bg-white dark:bg-slate-900">
        <table class="w-full text-sm"><thead class="bg-slate-50 dark:bg-slate-800 text-xs"><tr><th class="px-4 py-3">رقم العرض</th><th>المورد</th><th>الطلب</th><th>الإجمالي</th><th>الصلاحية</th><th>الحالة</th></tr></thead>
        <tbody class="divide-y dark:divide-slate-800">${quotations.map(q => `<tr><td class="px-4 py-3 font-mono">${escapeHtml(q.quotation_no)}</td><td>${escapeHtml(q.supplier_name)}</td><td>${escapeHtml(q.request_id || '—')}</td><td>${Number(q.total_amount).toFixed(3)} ${escapeHtml(q.currency)}</td><td>${escapeHtml(q.valid_until || '—')}</td><td>${statusBadge(q.status)}</td></tr>`).join('') || '<tr><td colspan="6" class="px-4 py-8 text-center text-slate-400">لا توجد عروض</td></tr>'}</tbody></table>
      </div>`;
  }

  async function renderOrders(container) {
    suppliers = await procurementRequest('/api/procurement/suppliers');
    requests = await procurementRequest('/api/procurement/requests');
    orders = await procurementRequest('/api/procurement/orders');
    quotations = await procurementRequest('/api/procurement/quotations');
    items = await procurementRequest('/api/procurement/items');
    container.innerHTML = `
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div class="rounded-2xl border dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 class="font-extrabold mb-3">إنشاء أمر شراء</h3>
          <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
            <select id="po-supplier" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm">${suppliers.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}</select>
            <select id="po-request" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm"><option value="">بدون طلب</option>${requests.filter(r => r.status === 'approved').map(r => `<option value="${r.id}">${escapeHtml(r.request_no)} - ${escapeHtml(r.department)}</option>`).join('')}</select>
            <select id="po-quotation" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm"><option value="">بدون عرض مرتبط</option>${quotations.map(q => `<option value="${q.id}">${escapeHtml(q.quotation_no)} - ${Number(q.total_amount).toFixed(3)}</option>`).join('')}</select>
            <input id="po-expected-date" type="date" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" />
            <select id="po-item-id" onchange="fillOrderItemDefaults()" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm"><option value="">اختر الصنف</option>${items.map(i => `<option value="${i.id}" data-name="${escapeHtml(i.name)}" data-uom="${escapeHtml(i.uom)}" data-cost="${i.last_cost}">${escapeHtml(i.name)} (${escapeHtml(i.sku)})</option>`).join('')}</select>
            <input id="po-quantity" type="number" min="0.001" step="0.001" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="الكمية" />
            <input id="po-uom" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="الوحدة" value="قطعة" />
            <input id="po-unit-cost" type="number" min="0" step="0.001" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="تكلفة الوحدة" />
            <input id="po-tax-rate" type="number" min="0" max="1" step="0.01" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="نسبة الضريبة" value="0" />
          </div>
          <button onclick="createProcurementOrder()" class="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white">إنشاء أمر الشراء</button>
        </div>
        <div class="rounded-2xl border dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 class="font-extrabold mb-3">تسجيل استلام</h3>
          <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
            <select id="receipt-po" onchange="renderReceiptItems()" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm">${orders.filter(o => o.status === 'issued' || o.status === 'partial').map(o => `<option value="${o.id}">${escapeHtml(o.po_no)} - ${escapeHtml(o.supplier_name)}</option>`).join('')}</select>
            <select id="receipt-po-item" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm"></select>
            <input id="receipt-quantity" type="number" min="0.001" step="0.001" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="الكمية المستلمة" />
            <input id="receipt-warehouse" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" placeholder="المخزن" value="المخزن الرئيسي" />
            <input id="receipt-date" type="date" class="rounded-xl border dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm" />
          </div>
          <button onclick="createProcurementReceipt()" class="mt-3 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white">تسجيل الاستلام والترحيل</button>
        </div>
      </div>
      <div class="overflow-hidden rounded-2xl border dark:border-slate-800 bg-white dark:bg-slate-900">
        <table class="w-full text-sm"><thead class="bg-slate-50 dark:bg-slate-800 text-xs"><tr><th class="px-4 py-3">رقم الأمر</th><th>المورد</th><th>الحالة</th><th>الإجمالي</th><th>التاريخ المتوقع</th></tr></thead>
        <tbody class="divide-y dark:divide-slate-800">${orders.map(o => `<tr><td class="px-4 py-3 font-mono">${escapeHtml(o.po_no)}</td><td>${escapeHtml(o.supplier_name)}</td><td>${statusBadge(o.status)}</td><td>${Number(o.total).toFixed(3)} د.أ</td><td>${escapeHtml(o.expected_date || '—')}</td></tr>`).join('') || '<tr><td colspan="5" class="px-4 py-8 text-center text-slate-400">لا توجد أوامر شراء</td></tr>'}</tbody></table>
      </div>`;
    renderReceiptItems();
  }

  async function renderJournal(container) {
    receipts = await procurementRequest('/api/procurement/receipts');
    const journal = await procurementRequest('/api/procurement/journal');
    container.innerHTML = `
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div class="overflow-hidden rounded-2xl border dark:border-slate-800 bg-white dark:bg-slate-900">
          <div class="border-b dark:border-slate-800 px-4 py-3 font-extrabold">الاستلامات</div>
          <table class="w-full text-sm"><thead class="bg-slate-50 dark:bg-slate-800 text-xs"><tr><th class="px-4 py-3">الاستلام</th><th>أمر الشراء</th><th>المخزن</th><th>التاريخ</th></tr></thead><tbody class="divide-y dark:divide-slate-800">${receipts.map(r => `<tr><td class="px-4 py-3 font-mono">${escapeHtml(r.receipt_no)}</td><td>${escapeHtml(r.po_no)}</td><td>${escapeHtml(r.warehouse)}</td><td>${escapeHtml(r.receipt_date)}</td></tr>`).join('') || '<tr><td colspan="4" class="px-4 py-8 text-center text-slate-400">لا توجد استلامات</td></tr>'}</tbody></table>
        </div>
        <div class="overflow-hidden rounded-2xl border dark:border-slate-800 bg-white dark:bg-slate-900">
          <div class="border-b dark:border-slate-800 px-4 py-3 font-extrabold">القيود المحاسبية</div>
          <table class="w-full text-sm"><thead class="bg-slate-50 dark:bg-slate-800 text-xs"><tr><th class="px-4 py-3">القيد</th><th>المرجع</th><th>مدين</th><th>دائن</th><th>الحالة</th></tr></thead><tbody class="divide-y dark:divide-slate-800">${journal.map(j => `<tr><td class="px-4 py-3 font-mono">${escapeHtml(j.entry_no)}</td><td>${escapeHtml(j.reference_type)} #${j.reference_id}</td><td>${Number(j.total_debit).toFixed(3)}</td><td>${Number(j.total_credit).toFixed(3)}</td><td>${statusBadge(j.status)}</td></tr>`).join('') || '<tr><td colspan="5" class="px-4 py-8 text-center text-slate-400">لا توجد قيود</td></tr>'}</tbody></table>
        </div>
      </div>`;
  }

  function requestActions(request) {
    if (request.status === 'pending_department') return `<button onclick="approveProcurementRequest(${request.id},'department')" class="rounded bg-indigo-600 px-2 py-1 text-xs font-bold text-white">اعتماد القسم</button>`;
    if (request.status === 'pending_finance') return `<button onclick="approveProcurementRequest(${request.id},'finance')" class="rounded bg-emerald-600 px-2 py-1 text-xs font-bold text-white">اعتماد المالية</button>`;
    return '<span class="text-slate-400">—</span>';
  }

  function renderReceiptItems() {
    const poSelect = document.getElementById('receipt-po');
    const itemSelect = document.getElementById('receipt-po-item');
    if (!poSelect || !itemSelect) return;
    const po = orders.find(o => String(o.id) === String(poSelect.value));
    itemSelect.innerHTML = po && po.items
      ? po.items.filter(i => Number(i.receivedQuantity) < Number(i.quantity)).map(i => `<option value="${i.id}">${escapeHtml(i.itemName)} - متبقي ${(Number(i.quantity) - Number(i.receivedQuantity)).toFixed(3)} ${escapeHtml(i.uom)}</option>`).join('')
      : '<option value="">لا توجد أصناف قابلة للاستلام</option>';
  }

  function fillRequestItemDefaults() {
    const option = document.getElementById('pr-item-id')?.selectedOptions?.[0];
    if (!option) return;
    document.getElementById('pr-unit').value = option.dataset.uom || 'قطعة';
    document.getElementById('pr-cost').value = option.dataset.cost || '0';
  }

  function fillOrderItemDefaults() {
    const option = document.getElementById('po-item-id')?.selectedOptions?.[0];
    if (!option) return;
    document.getElementById('po-uom').value = option.dataset.uom || 'قطعة';
    document.getElementById('po-unit-cost').value = option.dataset.cost || '0';
  }

  async function createProcurementSupplier() {
    try {
      await procurementRequest('/api/procurement/suppliers', { method: 'POST', body: JSON.stringify({
        code: document.getElementById('supplier-code').value,
        name: document.getElementById('supplier-name').value,
        category: document.getElementById('supplier-category').value,
        taxNumber: document.getElementById('supplier-tax').value,
        phone: document.getElementById('supplier-phone').value,
        email: document.getElementById('supplier-email').value
      }) });
      showToast?.('تم حفظ المورد');
      await renderProcurementTab('suppliers');
    } catch (err) { showToast?.(err.message, false); }
  }

  async function createProcurementItem() {
    try {
      updateGeneratedSku();
      let generatedSku = document.getElementById('item-sku')?.value?.trim() || '';
      if (!generatedSku) {
        generatedSku = generateSku(
          document.getElementById('item-category')?.value || 'عام',
          document.getElementById('item-name')?.value || 'صنف'
        );
      }
      await procurementRequest('/api/procurement/items', { method: 'POST', body: JSON.stringify({
        sku: generatedSku,
        name: document.getElementById('item-name').value,
        category: document.getElementById('item-category').value,
        uom: document.getElementById('item-uom').value,
        minStock: document.getElementById('item-min').value,
        currentStock: document.getElementById('item-stock').value
      }) });
      showToast?.('تم حفظ الصنف');
      await renderProcurementTab('items');
    } catch (err) { showToast?.(err.message, false); }
  }

  async function createPurchaseRequest() {
    try {
      const option = document.getElementById('pr-item-id')?.selectedOptions?.[0];
      if (!option?.value) throw new Error('اختر الصنف من قائمة الأصناف');
      await procurementRequest('/api/procurement/requests', { method: 'POST', body: JSON.stringify({
        department: document.getElementById('pr-department').value,
        requiredDate: document.getElementById('pr-required-date').value,
        notes: document.getElementById('pr-notes').value,
        items: [{ itemId: option.value, itemName: option.dataset.name || option.textContent, quantity: document.getElementById('pr-quantity').value, uom: document.getElementById('pr-unit').value, estimatedUnitCost: document.getElementById('pr-cost').value }]
      }) });
      showToast?.('تم إرسال طلب الشراء');
      await renderProcurementTab('requests');
    } catch (err) { showToast?.(err.message, false); }
  }

  async function approveProcurementRequest(id, stage) {
    try {
      await procurementRequest(`/api/procurement/requests/${id}/approve-${stage}`, { method: 'POST' });
      showToast?.('تم اعتماد الطلب');
      await renderProcurementTab('requests');
    } catch (err) { showToast?.(err.message, false); }
  }

  async function createProcurementQuotation() {
    try {
      await procurementRequest('/api/procurement/quotations', { method: 'POST', body: JSON.stringify({
        requestId: document.getElementById('quote-request').value || null,
        supplierId: document.getElementById('quote-supplier').value,
        totalAmount: document.getElementById('quote-total').value,
        validUntil: document.getElementById('quote-valid').value
      }) });
      showToast?.('تم حفظ عرض المورد');
      await renderProcurementTab('quotations');
    } catch (err) { showToast?.(err.message, false); }
  }

  async function createProcurementOrder() {
    try {
      const option = document.getElementById('po-item-id')?.selectedOptions?.[0];
      if (!option?.value) throw new Error('اختر الصنف من قائمة الأصناف');
      await procurementRequest('/api/procurement/orders', { method: 'POST', body: JSON.stringify({
        supplierId: document.getElementById('po-supplier').value,
        requestId: document.getElementById('po-request').value || null,
        quotationId: document.getElementById('po-quotation').value || null,
        expectedDate: document.getElementById('po-expected-date').value,
        taxRate: document.getElementById('po-tax-rate').value,
        items: [{ itemId: option.value, itemName: option.dataset.name || option.textContent, quantity: document.getElementById('po-quantity').value, uom: document.getElementById('po-uom').value, unitCost: document.getElementById('po-unit-cost').value }]
      }) });
      showToast?.('تم إنشاء أمر الشراء');
      await renderProcurementTab('orders');
    } catch (err) { showToast?.(err.message, false); }
  }

  async function createProcurementReceipt() {
    try {
      await procurementRequest('/api/procurement/receipts', { method: 'POST', body: JSON.stringify({
        poId: document.getElementById('receipt-po').value,
        warehouse: document.getElementById('receipt-warehouse').value,
        receiptDate: document.getElementById('receipt-date').value,
        items: [{ poItemId: document.getElementById('receipt-po-item').value, quantity: document.getElementById('receipt-quantity').value }]
      }) });
      showToast?.('تم تسجيل الاستلام وترحيل المخزون والقيد');
      await renderProcurementTab('orders');
    } catch (err) { showToast?.(err.message, false); }
  }

  window.loadProcurementDashboard = loadDashboard;
  window.renderProcurementTab = renderProcurementTab;
  window.createProcurementSupplier = createProcurementSupplier;
  window.createProcurementItem = createProcurementItem;
  window.createPurchaseRequest = createPurchaseRequest;
  window.approveProcurementRequest = approveProcurementRequest;
  window.createProcurementQuotation = createProcurementQuotation;
  window.createProcurementOrder = createProcurementOrder;
  window.createProcurementReceipt = createProcurementReceipt;
  window.fillRequestItemDefaults = fillRequestItemDefaults;
  window.fillOrderItemDefaults = fillOrderItemDefaults;
  window.renderReceiptItems = renderReceiptItems;
})();
