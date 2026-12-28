import { adminShell, esc, globeIcon } from './layout.js';
import { money, money2, num, arDate, arDateTime, arShortDate, arDay } from '../format.js';

function chart(series, { height = 260 } = {}) {
  const max = Math.max(...series.map((s) => s.total), 1);
  return `<div class="chart" style="height:${height}px">
    ${series
      .map((s) => {
        const h = Math.max(6, Math.round((s.total / max) * 100));
        return `<div class="col">
          <div class="val">${esc(num(s.total))}</div>
          <div class="bar" style="height:${h}%" title="${esc(arShortDate(s.day))} · ${esc(money(s.total))}"></div>
          <div class="cap">${esc(arShortDate(s.day))}</div>
        </div>`;
      })
      .join('\n    ')}
  </div>`;
}

function kpi(label, value, hint = '', tone = '') {
  return `<div class="kpi"><div class="l">${esc(label)}</div><div class="v">${esc(value)}</div>${
    hint ? `<div class="hint ${tone}">${esc(hint)}</div>` : ''
  }</div>`;
}

function statusChip(status) {
  const cls = status === 'مدفوعة' || status === 'مستلمة' ? '' : status === 'آجلة' || status === 'قيد الشحن' ? 'amber' : 'grey';
  return `<span class="chip ${cls}">${esc(status)}</span>`;
}

export function dashboardPage({ user, kpis, series, activity, lowStock, recent, flash }) {
  const diff = kpis.yesterdaySales ? ((kpis.todaySales - kpis.yesterdaySales) / kpis.yesterdaySales) * 100 : 0;
  const content = `
  <div class="kpi-grid">
    ${kpi('مبيعات اليوم', money(kpis.todaySales), `${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff).toFixed(0)}% عن أمس`, diff >= 0 ? 'up' : 'down')}
    ${kpi('صافي الربح', money(kpis.todayProfit), `${kpis.invoicesToday} فاتورة اليوم`, 'up')}
    ${kpi('أصناف ناقصة', num(kpis.lowStock), 'تحت حد الطلب', 'down')}
  </div>

  <div class="card">
    <div class="card-head">
      <h3>الأداء خلال 14 يوم</h3>
      <span class="muted">إجمالي ${esc(money(series.reduce((a, s) => a + s.total, 0)))}</span>
    </div>
    ${chart(series)}
  </div>

  <div class="grid-2">
    <div class="card">
      <div class="card-head"><h3>آخر النشاط</h3><a class="muted" href="/app/products">كل الأصناف</a></div>
      ${activity
        .map(
          (a) => `<div class="activity-row">
            <div class="name"><span class="cell-icon"><span class="emoji">${esc(a.icon)}</span></span>${esc(a.name)}</div>
            <div class="qty">${esc(num(a.qty))} قطعة</div>
            <div><a class="chip" href="/app/products">عرض</a></div>
          </div>`
        )
        .join('\n      ')}
    </div>

    <div class="card">
      <div class="card-head"><h3>أصناف تحتاج طلب</h3><a class="muted" href="/app/inventory">المخازن</a></div>
      ${lowStock
        .slice(0, 5)
        .map(
          (p) => `<div class="activity-row">
            <div class="name"><span class="cell-icon"><span class="emoji">${esc(p.icon)}</span></span>${esc(p.name)}</div>
            <div class="qty">${esc(num(p.qty))} / ${esc(num(p.reorder_level))}</div>
            <div><span class="chip red">اطلب</span></div>
          </div>`
        )
        .join('\n      ')}
    </div>
  </div>

  <div class="card">
    <div class="card-head">
      <h3>أحدث الفواتير</h3>
      <a class="btn btn-sm btn-outline" href="/app/sales">كل المبيعات</a>
    </div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>رقم الفاتورة</th><th>العميل</th><th>المخزن</th><th>البائع</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th></tr></thead>
        <tbody>
          ${recent
            .map(
              (s) => `<tr>
              <td class="cell-strong">${esc(s.invoice_no)}</td>
              <td>${esc(s.customer)}</td>
              <td class="cell-muted">${esc(s.warehouse)}</td>
              <td class="cell-muted">${esc(s.seller)}</td>
              <td class="cell-muted">${esc(arDateTime(s.created_at))}</td>
              <td class="cell-strong">${esc(money(s.total))}</td>
              <td>${statusChip(s.status)}</td>
            </tr>`
            )
            .join('\n          ')}
        </tbody>
      </table>
    </div>
  </div>`;

  return adminShell({ user, title: 'لوحة التحكم', active: '/app', content, flash });
}

export function productsPage({ user, products, categories, flash, category = 'الكل' }) {
  const filtered = category === 'الكل' ? products : products.filter((p) => p.category === category);
  const content = `
  <div class="kpi-grid four">
    ${kpi('عدد الأصناف', num(products.length), 'في الكتالوج')}
    ${kpi('قيمة المخزون', money(products.reduce((a, p) => a + p.value, 0)), 'بسعر التكلفة')}
    ${kpi('أصناف ناقصة', num(products.filter((p) => p.qty <= p.reorder_level).length), 'تحت حد الطلب', 'down')}
    ${kpi('عدد التصنيفات', num(categories.length), 'تصنيف')}
  </div>

  <div class="card">
    <div class="card-head">
      <h3>المنتجات</h3>
      <div class="filters">
        ${['الكل', ...categories]
          .map((c) => `<a class="${c === category ? 'on' : ''}" href="/app/products${c === 'الكل' ? '' : `?category=${encodeURIComponent(c)}`}">${esc(c)}</a>`)
          .join('\n        ')}
      </div>
    </div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>الصنف</th><th>الكود</th><th>التصنيف</th><th>التكلفة</th><th>سعر البيع</th><th>المخزون</th><th>حد الطلب</th><th>الحالة</th></tr></thead>
        <tbody>
          ${filtered
            .map(
              (p) => `<tr>
              <td><div class="cell-icon"><span class="emoji">${esc(p.icon)}</span><div><div class="cell-strong">${esc(p.name)}</div><div class="cell-muted">${esc(p.name_en)}</div></div></div></td>
              <td class="cell-muted">${esc(p.sku)}</td>
              <td><span class="chip navy">${esc(p.category)}</span></td>
              <td class="cell-muted">${esc(money(p.cost))}</td>
              <td class="cell-strong">${esc(money(p.price))}</td>
              <td>${esc(num(p.qty))} ${esc(p.unit)}</td>
              <td class="cell-muted">${esc(num(p.reorder_level))}</td>
              <td>${p.qty <= p.reorder_level ? '<span class="chip red">ناقص</span>' : '<span class="chip">متاح</span>'}</td>
            </tr>`
            )
            .join('\n          ')}
        </tbody>
      </table>
    </div>
  </div>`;

  return adminShell({ user, title: 'المنتجات', active: '/app/products', content, flash });
}

export function inventoryPage({ user, totals, lowStock, matrix, warehouses, products, flash }) {
  const content = `
  <div class="kpi-grid four">
    ${kpi('قيمة المخزون', money(totals.reduce((a, w) => a + w.value, 0)), 'كل المخازن')}
    ${kpi('إجمالي القطع', num(totals.reduce((a, w) => a + w.qty, 0)), 'في كل المخازن')}
    ${kpi('عدد المخازن', num(warehouses.length), 'نشط')}
    ${kpi('أصناف ناقصة', num(lowStock.length), 'تحت حد الطلب', 'down')}
  </div>

  <div class="grid-3">
    ${totals
      .map(
        (w) => `<div class="card">
        <div class="card-head"><h3>${esc(w.name)}</h3><span class="chip grey">${esc(w.code)}</span></div>
        <div class="stat-line"><span>المدينة</span><b>${esc(w.city)}</b></div>
        <div class="stat-line"><span>أمين المخزن</span><b>${esc(w.keeper || '—')}</b></div>
        <div class="stat-line"><span>عدد الأصناف</span><b>${esc(num(w.products))}</b></div>
        <div class="stat-line"><span>إجمالي القطع</span><b>${esc(num(w.qty))}</b></div>
        <div class="stat-line"><span>قيمة المخزون</span><b>${esc(money(w.value))}</b></div>
      </div>`
      )
      .join('\n    ')}
  </div>

  <div class="grid-2">
    <div class="card">
      <div class="card-head"><h3>تحويل بين المخازن</h3><span class="muted">يسجل حركة فورية</span></div>
      <form method="post" action="/app/inventory/transfer">
        <div class="form-row">
          <div class="field"><label>الصنف</label>
            <select name="product_id" required>
              ${products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>من مخزن</label>
            <select name="from_id" required>${warehouses.map((w) => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select>
          </div>
          <div class="field"><label>إلى مخزن</label>
            <select name="to_id" required>${warehouses.map((w) => `<option value="${w.id}"${w.id === 2 ? ' selected' : ''}>${esc(w.name)}</option>`).join('')}</select>
          </div>
        </div>
        <div class="form-row two" style="margin-top:12px">
          <div class="field"><label>الكمية</label><input type="number" name="qty" min="1" value="5" required /></div>
          <div class="field" style="display:flex;align-items:flex-end"><button class="btn btn-block" type="submit">تنفيذ التحويل</button></div>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="card-head"><h3>أصناف تحت حد الطلب</h3><span class="chip red">${esc(num(lowStock.length))} صنف</span></div>
      <div class="table-wrap">
        <table class="data">
          <thead><tr><th>الصنف</th><th>المتاح</th><th>حد الطلب</th></tr></thead>
          <tbody>
            ${lowStock
              .map(
                (p) => `<tr><td><div class="cell-icon"><span class="emoji">${esc(p.icon)}</span>${esc(p.name)}</div></td>
                <td class="cell-strong">${esc(num(p.qty))}</td><td class="cell-muted">${esc(num(p.reorder_level))}</td></tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><h3>توزيع المخزون على المخازن</h3><span class="muted">أول 18 صنف</span></div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>الصنف</th>${warehouses.map((w) => `<th>${esc(w.name)}</th>`).join('')}<th>الإجمالي</th></tr></thead>
        <tbody>
          ${matrix
            .slice(0, 18)
            .map((row) => {
              const cells = warehouses
                .map((w) => {
                  const cell = row.byWh[w.id] ?? 0;
                  return `<td class="${cell === 0 ? 'cell-muted' : ''}">${esc(num(cell))}</td>`;
                })
                .join('');
              return `<tr><td><div class="cell-icon"><span class="emoji">${esc(row.icon)}</span>${esc(row.name)}</div></td>${cells}<td class="cell-strong">${esc(num(row.total))}</td></tr>`;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  </div>`;

  return adminShell({ user, title: 'المخازن', active: '/app/inventory', content, flash });
}

export function salesPage({ user, sales, summary, flash, customers, products, warehouses }) {
  const content = `
  <div class="kpi-grid four">
    ${kpi('إجمالي المبيعات', money(summary.total), `${num(summary.invoices)} فاتورة`)}
    ${kpi('المحصّل', money(summary.paid), 'مدفوع فعليًا', 'up')}
    ${kpi('المتبقي على العملاء', money(summary.due), 'آجل', 'down')}
    ${kpi('متوسط الفاتورة', money(summary.invoices ? summary.total / summary.invoices : 0), 'لكل فاتورة')}
  </div>

  <div class="card">
    <div class="card-head"><h3>فاتورة بيع جديدة</h3><span class="muted">تُخصم من مخزن التجزئة</span></div>
    <form method="post" action="/app/sales/new">
      <div class="form-row">
        <div class="field"><label>العميل</label>
          <select name="customer_id" required>${customers.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
        </div>
        <div class="field"><label>الصنف</label>
          <select name="product_id" required>${products.map((p) => `<option value="${p.id}">${esc(p.name)} — ${esc(money(p.price))}</option>`).join('')}</select>
        </div>
        <div class="field"><label>الكمية</label><input type="number" name="qty" min="1" value="1" required /></div>
      </div>
      <div class="form-row two" style="margin-top:12px">
        <div class="field"><label>طريقة الدفع</label>
          <select name="status"><option value="مدفوعة">مدفوعة</option><option value="آجلة">آجلة</option></select>
        </div>
        <div class="field" style="display:flex;align-items:flex-end"><button class="btn btn-block" type="submit">إصدار الفاتورة</button></div>
      </div>
    </form>
  </div>

  <div class="card">
    <div class="card-head"><h3>سجل الفواتير</h3><span class="muted">آخر ${esc(num(sales.length))} فاتورة</span></div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>رقم الفاتورة</th><th>العميل</th><th>المخزن</th><th>القناة</th><th>البائع</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th></tr></thead>
        <tbody>
          ${sales
            .map(
              (s) => `<tr>
              <td class="cell-strong">${esc(s.invoice_no)}</td>
              <td>${esc(s.customer)}</td>
              <td class="cell-muted">${esc(s.warehouse)}</td>
              <td><span class="chip grey">${esc(s.channel)}</span></td>
              <td class="cell-muted">${esc(s.seller)}</td>
              <td class="cell-muted">${esc(arDateTime(s.created_at))}</td>
              <td class="cell-strong">${esc(money(s.total))}</td>
              <td>${statusChip(s.status)}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </div>`;

  return adminShell({ user, title: 'المبيعات', active: '/app/sales', content, flash });
}

export function purchasesPage({ user, purchases }) {
  const total = purchases.reduce((a, p) => a + p.total, 0);
  const content = `
  <div class="kpi-grid four">
    ${kpi('إجمالي المشتريات', money(total), `${num(purchases.length)} أمر شراء`)}
    ${kpi('مستلمة', money(purchases.filter((p) => p.status === 'مستلمة').reduce((a, p) => a + p.total, 0)), 'دخلت المخزن', 'up')}
    ${kpi('قيد الشحن', money(purchases.filter((p) => p.status === 'قيد الشحن').reduce((a, p) => a + p.total, 0)), 'في الطريق', 'down')}
    ${kpi('موردون', num(new Set(purchases.map((p) => p.supplier)).size), 'مورد نشط')}
  </div>
  <div class="card">
    <div class="card-head"><h3>أوامر الشراء</h3><a class="muted" href="/app/parties">الموردون</a></div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>رقم الأمر</th><th>المورد</th><th>المخزن</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th></tr></thead>
        <tbody>
          ${purchases
            .map(
              (p) => `<tr>
              <td class="cell-strong">${esc(p.invoice_no)}</td>
              <td>${esc(p.supplier)}</td>
              <td class="cell-muted">${esc(p.warehouse)}</td>
              <td class="cell-muted">${esc(arDate(p.created_at))}</td>
              <td class="cell-strong">${esc(money(p.total))}</td>
              <td>${statusChip(p.status)}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </div>`;
  return adminShell({ user, title: 'المشتريات', active: '/app/purchases', content });
}

export function accountsPage({ user, summary, transactions }) {
  const content = `
  <div class="kpi-grid four">
    ${kpi('إجمالي المقبوضات', money(summary.received), 'خلال الفترة', 'up')}
    ${kpi('إجمالي المصروفات', money(summary.spent), 'خلال الفترة', 'down')}
    ${kpi('صافي الخزينة', money(summary.net), 'الرصيد الحالي')}
    ${kpi('مستحق على العملاء', money(summary.customerDue), 'آجل غير محصّل')}
  </div>
  <div class="split-2-1">
    <div class="card">
      <div class="card-head"><h3>حركة الخزينة</h3><span class="muted">آخر ${esc(num(transactions.length))} حركة</span></div>
      <div class="table-wrap">
        <table class="data">
          <thead><tr><th>النوع</th><th>المرجع</th><th>البيان</th><th>التاريخ</th><th>المبلغ</th></tr></thead>
          <tbody>
            ${transactions
              .map(
                (t) => `<tr>
                <td><span class="chip ${t.kind === 'قبض' ? '' : 'amber'}">${esc(t.kind)}</span></td>
                <td class="cell-muted">${esc(t.ref)}</td>
                <td>${esc(t.description)}</td>
                <td class="cell-muted">${esc(arDate(t.created_at))}</td>
                <td class="cell-strong" style="color:${t.kind === 'قبض' ? '#15803d' : '#b91c1c'}">${t.kind === 'قبض' ? '+' : '−'} ${esc(money(t.amount))}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h3>ملخص</h3></div>
      <div class="stat-line"><span>مقبوضات</span><b>${esc(money(summary.received))}</b></div>
      <div class="stat-line"><span>مصروفات</span><b>${esc(money(summary.spent))}</b></div>
      <div class="stat-line"><span>صافي الخزينة</span><b>${esc(money(summary.net))}</b></div>
      <div class="stat-line"><span>مستحق على العملاء</span><b>${esc(money(summary.customerDue))}</b></div>
      <div class="stat-line"><span>مستحق للموردين</span><b>${esc(money(summary.supplierDue))}</b></div>
    </div>
  </div>`;
  return adminShell({ user, title: 'الحسابات', active: '/app/accounts', content });
}

export function partiesPage({ user, customers, suppliers }) {
  const content = `
  <div class="kpi-grid four">
    ${kpi('العملاء', num(customers.length), 'مسجلين')}
    ${kpi('أرصدة العملاء', money(customers.reduce((a, c) => a + c.balance, 0)), 'مستحق لنا', 'down')}
    ${kpi('الموردون', num(suppliers.length), 'مورد نشط')}
    ${kpi('أرصدة الموردين', money(suppliers.reduce((a, s) => a + s.balance, 0)), 'مستحق علينا', 'down')}
  </div>
  <div class="card">
    <div class="card-head"><h3>العملاء</h3><span class="muted">${esc(num(customers.length))} عميل</span></div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>العميل</th><th>النوع</th><th>الهاتف</th><th>المدينة</th><th>إجمالي المشتريات</th><th>الرصيد</th></tr></thead>
        <tbody>
          ${customers
            .map(
              (c) => `<tr>
              <td class="cell-strong">${esc(c.name)}</td>
              <td><span class="chip navy">${esc(c.kind)}</span></td>
              <td class="cell-muted" dir="ltr">${esc(c.phone)}</td>
              <td class="cell-muted">${esc(c.city)}</td>
              <td>${esc(money(c.bought))}</td>
              <td class="${c.balance > 0 ? 'cell-strong' : 'cell-muted'}">${esc(money(c.balance))}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </div>
  <div class="card">
    <div class="card-head"><h3>الموردون</h3><span class="muted">${esc(num(suppliers.length))} مورد</span></div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>المورد</th><th>التخصص</th><th>الهاتف</th><th>المدينة</th><th>إجمالي التوريد</th><th>الرصيد</th></tr></thead>
        <tbody>
          ${suppliers
            .map(
              (s) => `<tr>
              <td class="cell-strong">${esc(s.name)}</td>
              <td><span class="chip navy">${esc(s.category)}</span></td>
              <td class="cell-muted" dir="ltr">${esc(s.phone)}</td>
              <td class="cell-muted">${esc(s.city)}</td>
              <td>${esc(money(s.supplied))}</td>
              <td class="${s.balance > 0 ? 'cell-strong' : 'cell-muted'}">${esc(money(s.balance))}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </div>`;
  return adminShell({ user, title: 'العملاء والموردون', active: '/app/parties', content });
}

export function employeesPage({ user, employees }) {
  const totalSalary = employees.reduce((a, e) => a + e.salary, 0);
  const content = `
  <div class="kpi-grid four">
    ${kpi('الموظفون', num(employees.length), 'على رأس العمل')}
    ${kpi('إجمالي الرواتب', money(totalSalary), 'شهريًا')}
    ${kpi('متوسط الراتب', money(totalSalary / (employees.length || 1)), 'لكل موظف')}
    ${kpi('أمناء مخازن', num(employees.filter((e) => e.role.includes('مخزن')).length), 'في الفروع')}
  </div>
  <div class="card">
    <div class="card-head"><h3>بيانات الموظفين</h3><span class="muted">${esc(num(employees.length))} موظف</span></div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>الموظف</th><th>الوظيفة</th><th>الهاتف</th><th>المخزن</th><th>تاريخ التعيين</th><th>الراتب</th><th>الحالة</th></tr></thead>
        <tbody>
          ${employees
            .map(
              (e) => `<tr>
              <td><div class="cell-icon"><span class="avatar">${esc(e.name.slice(0, 1))}</span><span class="cell-strong">${esc(e.name)}</span></div></td>
              <td><span class="chip navy">${esc(e.role)}</span></td>
              <td class="cell-muted" dir="ltr">${esc(e.phone)}</td>
              <td class="cell-muted">${esc(e.warehouse || '—')}</td>
              <td class="cell-muted">${esc(arDate(e.hired_at))}</td>
              <td class="cell-strong">${esc(money(e.salary))}</td>
              <td>${e.active ? '<span class="chip">نشط</span>' : '<span class="chip grey">موقوف</span>'}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </div>`;
  return adminShell({ user, title: 'الموظفون', active: '/app/employees', content });
}

export function reportsPage({ user, series, profitRows, categories, kpis }) {
  const total = series.reduce((a, s) => a + s.total, 0);
  const best = series.reduce((a, s) => (s.total > a.total ? s : a), series[0]);
  const content = `
  <div class="kpi-grid four">
    ${kpi('مبيعات 14 يوم', money(total), `${num(series.length)} يوم`)}
    ${kpi('أفضل يوم', money(best.total), `${arDay(best.day)} ${arShortDate(best.day)}`, 'up')}
    ${kpi('ربح اليوم', money(kpis.todayProfit), 'صافي بعد التكلفة', 'up')}
    ${kpi('قيمة المخزون', money(kpis.stockValue), 'بسعر التكلفة')}
  </div>
  <div class="card">
    <div class="card-head"><h3>المبيعات اليومية</h3><span class="muted">آخر 14 يوم</span></div>
    ${chart(series, { height: 280 })}
  </div>
  <div class="grid-2">
    <div class="card">
      <div class="card-head"><h3>أعلى الأصناف ربحًا</h3></div>
      <div class="table-wrap">
        <table class="data">
          <thead><tr><th>الصنف</th><th>الكمية</th><th>الإيراد</th><th>الربح</th></tr></thead>
          <tbody>
            ${profitRows
              .map(
                (p) => `<tr><td><div class="cell-icon"><span class="emoji">${esc(p.icon)}</span>${esc(p.name)}</div></td>
                <td>${esc(num(p.qty))}</td><td>${esc(money(p.revenue))}</td><td class="cell-strong" style="color:#15803d">${esc(money(p.profit))}</td></tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h3>المخزون حسب التصنيف</h3></div>
      ${categories
        .map((c) => {
          const maxV = Math.max(...categories.map((x) => x.value), 1);
          return `<div style="margin-bottom:14px">
          <div class="stat-line" style="border:0;padding-bottom:6px"><span>${esc(c.category)} · ${esc(num(c.products))} صنف</span><b>${esc(money(c.value))}</b></div>
          <div class="progress"><i style="width:${Math.round((c.value / maxV) * 100)}%"></i></div>
        </div>`;
        })
        .join('')}
    </div>
  </div>`;
  return adminShell({ user, title: 'التقارير', active: '/app/reports', content });
}

export function settingsPage({ user, settings, flash }) {
  const content = `
  <div class="grid-2">
    <div class="card">
      <div class="card-head"><h3>بيانات الشركة</h3></div>
      <form method="post" action="/app/settings">
        <div class="field"><label>اسم الشركة</label><input name="company_name" value="${esc(settings.company_name)}" required /></div>
        <div class="form-row two">
          <div class="field"><label>الهاتف</label><input name="phone" value="${esc(settings.phone)}" dir="ltr" /></div>
          <div class="field"><label>الرقم الضريبي</label><input name="tax_no" value="${esc(settings.tax_no)}" dir="ltr" /></div>
        </div>
        <div class="field"><label>العنوان</label><input name="address" value="${esc(settings.address)}" /></div>
        <div class="form-row two">
          <div class="field"><label>العملة</label><input name="currency" value="${esc(settings.currency)}" /></div>
          <div class="field"><label>نسبة الضريبة %</label><input name="tax_rate" type="number" min="0" max="100" value="${esc(settings.tax_rate)}" /></div>
        </div>
        <button class="btn" type="submit" style="margin-top:6px">حفظ الإعدادات</button>
      </form>
    </div>
    <div class="card">
      <div class="card-head"><h3>المستخدمون والصلاحيات</h3></div>
      <div class="table-wrap">
        <table class="data">
          <thead><tr><th>المستخدم</th><th>الدور</th><th>الوظيفة</th></tr></thead>
          <tbody>
            <tr><td class="cell-strong">محمد رجب</td><td><span class="chip">مدير</span></td><td class="cell-muted">صلاحيات كاملة</td></tr>
            <tr><td class="cell-strong">أحمد سامي</td><td><span class="chip navy">أمين مخزن</span></td><td class="cell-muted">تطبيق المخزن فقط</td></tr>
            <tr><td class="cell-strong">محل السلام</td><td><span class="chip navy">تاجر</span></td><td class="cell-muted">تطبيق المبيعات</td></tr>
          </tbody>
        </table>
      </div>
      <div class="card-head" style="margin-top:18px"><h3>معلومات النظام</h3></div>
      <div class="stat-line"><span>الإصدار</span><b>1.0.0</b></div>
      <div class="stat-line"><span>قاعدة البيانات</span><b>SQLite</b></div>
      <div class="stat-line"><span>اللغة الافتراضية</span><b>العربية (RTL)</b></div>
      <div class="stat-line"><span>المنطقة الزمنية</span><b>Africa/Cairo</b></div>
    </div>
  </div>`;
  return adminShell({ user, title: 'الإعدادات', active: '/app/settings', content, flash });
}
