import { adminShell, esc, globeIcon, icon, productIcon } from './layout.js';
import { money, money2, num, countLabel, arDate, arDateTime, arShortDate, arDay } from '../format.js';

// A chart carries three labels - first, middle and last from its own series,
// formatted by the same helper the tooltip uses - plus a legend naming the series.
// No number and no caption per bar: that turns a chart into a table.
function chart(series, { height = 260, label = 'مبيعات يومية' } = {}) {
  if (!series.length) return '';
  const max = Math.max(...series.map((s) => s.total), 1);
  const mid = Math.floor((series.length - 1) / 2);
  const axis = [series[0], series[mid], series[series.length - 1]];
  return `<div class="chart" style="height:${height}px">
    ${series
      .map((s) => {
        const tip = `${arShortDate(s.day)} · ${money(s.total)}`;
        const h = s.total === 0 ? 0 : Math.max(6, Math.round((s.total / max) * 100));
        return `<div class="col" title="${esc(tip)}" data-tip="${esc(tip)}"><div class="bar${h ? '' : ' zero'}" style="height:${h}%"></div></div>`;
      })
      .join('')}
  </div>
  <div class="chart-axis">
    ${axis.map((s) => `<span>${esc(arShortDate(s.day))}</span>`).join('')}
  </div>
  <div class="chart-legend"><span class="sw"></span>${esc(label)}</div>`;
}

// A list longer than one page gets a pager directly under it. Every link keeps
// the filters the page was opened with and the language. The page number is
// clamped into range, so a typed ?page=500 lands on the last page with its rows
// instead of an empty table under a "page 500 of 12" header.
function pagerHref(base, params, page) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) if (v) qs.set(k, String(v));
  if (page > 1) qs.set('page', String(page));
  const s = qs.toString();
  return s ? `${base}?${s}` : base;
}

function pager({ page = 1, pages = 1, base, params = {}, lang = 'ar' }) {
  if (!(pages > 1)) return '';
  const p = Math.min(Math.max(1, page), pages);
  const keep = { ...params, lang };
  const prev = p > 1
    ? `<a class="pg-btn" rel="prev" href="${esc(pagerHref(base, keep, p - 1))}">السابق</a>`
    : '<span class="pg-btn is-off">السابق</span>';
  const next = p < pages
    ? `<a class="pg-btn" rel="next" href="${esc(pagerHref(base, keep, p + 1))}">التالي</a>`
    : '<span class="pg-btn is-off">التالي</span>';
  return `<nav class="pager" aria-label="ترقيم الصفحات">${prev}<span class="pg-pos">صفحة ${p} من ${pages}</span>${next}</nav>`;
}

// "X of Y" for a list header: X is the rows on this page, Y the count query.
// Numbers only - the card heading already names the thing, so no unit word has
// to agree with the number in either language.
function countNote(shown, total) {
  return `<span class="muted" style="font-weight:500;font-size:13px">— ${esc(num(shown))} من ${esc(num(total))}</span>`;
}

// Slice a list that is filtered in the view rather than in SQL.
function pageSlice(list, page, size) {
  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const p = Math.min(Math.max(1, page || 1), pages);
  return { rows: list.slice((p - 1) * size, (p - 1) * size + size), total, pages, page: p };
}

// A delete asks on its own page, not in a browser dialog: the record's name, what
// identifies it, what the delete will remove, and a way out. It can be read back
// in a screenshot, which a native confirm never can.
export function confirmDeletePage({ user, title, name, id, detail = [], consequences = [], action, cancel }) {
  const content = `
  <div class="card" style="max-width:620px">
    <div class="card-head"><h3>${esc(title)}</h3></div>
    <p style="font-size:17px;font-weight:700;margin:6px 0 2px">${esc(name)}</p>
    ${detail.length ? `<div class="cell-muted" style="font-size:13px;margin-bottom:14px">${detail.map((d) => esc(d)).join(' · ')}</div>` : ''}
    <ul style="margin:0 0 18px;padding-inline-start:18px;font-size:14px;line-height:1.9;color:#475569">
      ${consequences.map((c) => `<li>${esc(c)}</li>`).join('')}
    </ul>
    <div style="display:flex;gap:10px;align-items:center">
      <form method="post" action="${esc(action)}" class="inline-form">
        <input type="hidden" name="action" value="delete" />
        <input type="hidden" name="id" value="${esc(String(id))}" />
        <button class="btn" type="submit" style="background:#b91c1c">تأكيد الحذف</button>
      </form>
      <a class="btn btn-outline" href="${esc(cancel)}">إلغاء</a>
    </div>
  </div>`;
  return adminShell({ user, title, active: cancel, content });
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
    ${kpi('صافي الربح', money(kpis.todayProfit), `${countLabel(kpis.invoicesToday, 'فاتورة واحدة', 'فواتير', 'فاتورة', 'فاتورتين')} اليوم`, 'up')}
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
            <div class="name">${productIcon(a.icon, 'cell-icon')}${esc(a.name)}</div>
            <div class="qty">${esc(countLabel(a.qty, 'قطعة واحدة', 'قطع', 'قطعة', 'قطعتين'))}</div>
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
            <div class="name">${productIcon(p.icon, 'cell-icon')}${esc(p.name)}</div>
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
              <td class="cell-strong" dir="ltr">${esc(s.invoice_no)}</td>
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

export function productsPage({ user, products, categories, warehouses = [], flash, error = '', form = {}, category = 'الكل', page = 1, lang = 'ar' }) {
  const filtered = category === 'الكل' ? products : products.filter((p) => p.category === category);
  const view = pageSlice(filtered, page, 12);
  const content = `
  ${error ? `<div class="alert alert-error">${esc(error)}</div>` : ''}
  <div class="kpi-grid four">
    ${kpi('عدد الأصناف', num(products.length), 'في الكتالوج')}
    ${kpi('قيمة المخزون', money(products.reduce((a, p) => a + p.value, 0)), 'بسعر التكلفة')}
    ${kpi('أصناف ناقصة', num(products.filter((p) => p.qty <= p.reorder_level).length), 'تحت حد الطلب', 'down')}
    ${kpi('عدد التصنيفات', num(categories.length), 'في الكتالوج')}
  </div>

  <div class="card add-card">
    <div class="card-head"><h3>إضافة صنف جديد</h3></div>
    <form method="post" action="/app/products" class="form-grid">
      <input type="hidden" name="action" value="create" />
      <div class="field"><label>اسم الصنف</label><input name="name" required value="${esc(form.name || '')}" /></div>
      <div class="field"><label>الاسم بالإنجليزي (اختياري)</label><input name="name_en" dir="ltr" value="${esc(form.name_en || '')}" /></div>
      <div class="field"><label>التصنيف</label><input name="category" required list="cats" value="${esc(form.category || '')}" />
        <datalist id="cats">${categories.map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist>
      </div>
      <div class="field"><label>التكلفة</label><input name="cost" type="number" step="0.01" min="0" required value="${esc(form.cost || '')}" /></div>
      <div class="field"><label>سعر البيع</label><input name="price" type="number" step="0.01" min="0" required value="${esc(form.price || '')}" /></div>
      <div class="field"><label>حد الطلب</label><input name="reorder" type="number" min="0" value="${esc(form.reorder || 5)}" /></div>
      <div class="field"><label>الكمية الافتتاحية</label><input name="qty" type="number" min="0" value="${esc(form.qty || 0)}" /></div>
      <div class="field"><label>المخزن</label><select name="warehouse_id">${warehouses
        .map((w) => `<option value="${w.id}">${esc(w.name)}</option>`)
        .join('')}</select></div>
      <div class="form-actions"><button class="btn" type="submit">إضافة الصنف</button></div>
    </form>
  </div>

  <div class="card">
    <div class="card-head">
      <h3>المنتجات ${countNote(view.rows.length, view.total)}</h3>
      <div class="filters">
        ${['الكل', ...categories]
          .map((c) => `<a class="${c === category ? 'on' : ''}" href="/app/products${c === 'الكل' ? '' : `?category=${encodeURIComponent(c)}`}">${esc(c)}</a>`)
          .join('\n        ')}
      </div>
    </div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>الصنف</th><th>الكود</th><th>التصنيف</th><th>التكلفة</th><th>سعر البيع</th><th>المخزون</th><th>حد الطلب</th><th>الحالة</th><th></th></tr></thead>
        <tbody>
          ${view.rows
            .map(
              (p) => `<tr>
              <td><div class="cell-icon">${productIcon(p.icon)}<div><div class="cell-strong">${esc(p.name)}</div>${p.name_en && p.name_en !== p.name ? `<div class="cell-muted" dir="ltr">${esc(p.name_en)}</div>` : ''}</div></div></td>
              <td class="cell-muted" dir="ltr">${esc(p.sku)}</td>
              <td><span class="chip navy">${esc(p.category)}</span></td>
              <td class="cell-muted cell-money">${esc(money(p.cost))}</td>
              <td class="cell-strong cell-money">${esc(money(p.price))}</td>
              <td class="cell-money">${esc(num(p.qty))} ${esc(p.unit)}</td>
              <td class="cell-muted">${esc(num(p.reorder_level))}</td>
              <td>${p.qty <= p.reorder_level ? '<span class="chip red">ناقص</span>' : '<span class="chip">متاح</span>'}</td>
              <td><a class="btn btn-sm btn-outline" href="/app/products/delete?id=${p.id}">حذف</a></td>
            </tr>`
            )
            .join('\n          ')}
        </tbody>
      </table>
    </div>
    ${pager({ page: view.page, pages: view.pages, base: '/app/products', params: { category: category === 'الكل' ? '' : category }, lang })}
  </div>`;

  return adminShell({ user, title: 'المنتجات', active: '/app/products', content, flash });
}

export function inventoryPage({ user, totals, lowStock, matrix, warehouses, products, flash, page = 1, lang = 'ar' }) {
  const matrixView = pageSlice(matrix, page, 18);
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
      <div class="card-head"><h3>أصناف تحت حد الطلب</h3><span class="chip red">${esc(countLabel(lowStock.length, 'صنف واحد', 'أصناف', 'صنف', 'صنفين'))}</span></div>
      <div class="table-wrap">
        <table class="data">
          <thead><tr><th>الصنف</th><th>المتاح</th><th>حد الطلب</th></tr></thead>
          <tbody>
            ${lowStock
              .map(
                (p) => `<tr><td><div class="cell-icon">${productIcon(p.icon)}${esc(p.name)}</div></td>
                <td class="cell-strong">${esc(num(p.qty))}</td><td class="cell-muted">${esc(num(p.reorder_level))}</td></tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><h3>توزيع المخزون على المخازن ${countNote(matrixView.rows.length, matrixView.total)}</h3></div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>الصنف</th>${warehouses.map((w) => `<th>${esc(w.name)}</th>`).join('')}<th>الإجمالي</th></tr></thead>
        <tbody>
          ${matrixView.rows
            .map((row) => {
              const cells = warehouses
                .map((w) => {
                  const cell = row.byWh[w.id] ?? 0;
                  return `<td class="${cell === 0 ? 'cell-muted' : ''}">${esc(num(cell))}</td>`;
                })
                .join('');
              return `<tr><td><div class="cell-icon">${productIcon(row.icon)}${esc(row.name)}</div></td>${cells}<td class="cell-strong">${esc(num(row.total))}</td></tr>`;
            })
            .join('')}
        </tbody>
      </table>
    </div>
    ${pager({ page: matrixView.page, pages: matrixView.pages, base: '/app/inventory', lang })}
  </div>`;

  return adminShell({ user, title: 'المخازن', active: '/app/inventory', content, flash });
}

export function salesPage({ user, sales, summary, flash, customers, products, warehouses, total = sales.length, page = 1, pages = 1, lang = 'ar' }) {
  const content = `
  <div class="kpi-grid four">
    ${kpi('إجمالي المبيعات', money(summary.total), `${countLabel(summary.invoices, 'فاتورة واحدة', 'فواتير', 'فاتورة', 'فاتورتين')}`)}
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
    <div class="card-head"><h3>سجل الفواتير ${countNote(sales.length, total)}</h3></div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>رقم الفاتورة</th><th>العميل</th><th>المخزن</th><th>القناة</th><th>البائع</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th><th></th></tr></thead>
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
              <td><a class="btn btn-sm btn-outline" href="/app/sales/delete?id=${s.id}">حذف</a></td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
    ${pager({ page, pages, base: '/app/sales', lang })}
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
        <thead><tr><th>رقم الأمر</th><th>المورد</th><th>المخزن</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th><th></th></tr></thead>
        <tbody>
          ${purchases
            .map(
              (p) => `<tr>
              <td class="cell-strong" dir="ltr">${esc(p.invoice_no)}</td>
              <td>${esc(p.supplier)}</td>
              <td class="cell-muted">${esc(p.warehouse)}</td>
              <td class="cell-muted">${esc(arDate(p.created_at))}</td>
              <td class="cell-strong">${esc(money(p.total))}</td>
              <td>${statusChip(p.status)}</td>
              <td><a class="btn btn-sm btn-outline" href="/app/purchases/delete?id=${p.id}">حذف</a></td>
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
      <div class="card-head"><h3>حركة الخزينة</h3><span class="muted">آخر ${esc(countLabel(transactions.length, 'حركة واحدة', 'حركات', 'حركة', 'حركتين'))}</span></div>
      <div class="table-wrap">
        <table class="data">
          <thead><tr><th>النوع</th><th>المرجع</th><th>البيان</th><th>التاريخ</th><th>المبلغ</th><th></th></tr></thead>
          <tbody>
            ${transactions
              .map(
                (t) => `<tr>
                <td><span class="chip ${t.kind === 'قبض' ? '' : 'amber'}">${esc(t.kind)}</span></td>
                <td class="cell-muted">${esc(t.ref)}</td>
                <td>${esc(t.description)}</td>
                <td class="cell-muted">${esc(arDate(t.created_at))}</td>
                <td class="cell-strong" style="color:${t.kind === 'قبض' ? '#15803d' : '#b91c1c'}">${t.kind === 'قبض' ? '+' : '−'} ${esc(money(t.amount))}</td>
                <td><a class="btn btn-sm btn-outline" href="/app/accounts/delete?id=${t.id}">حذف</a></td>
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

export function partiesPage({ user, customers, suppliers, flash = '', error = '', form = {}, page = 1, lang = 'ar' }) {
  const custView = pageSlice(customers, page, 10);
  const content = `
  ${error ? `<div class="alert alert-error">${esc(error)}</div>` : ''}
  <div class="kpi-grid four">
    ${kpi('العملاء', num(customers.length), 'مسجلين')}
    ${kpi('أرصدة العملاء', money(customers.reduce((a, c) => a + c.balance, 0)), 'مستحق لنا', 'down')}
    ${kpi('الموردون', num(suppliers.length), 'مورد نشط')}
    ${kpi('أرصدة الموردين', money(suppliers.reduce((a, s) => a + s.balance, 0)), 'مستحق علينا', 'down')}
  </div>
  <div class="card add-card">
    <div class="card-head"><h3>إضافة عميل</h3></div>
    <form method="post" action="/app/parties" class="form-grid">
      <input type="hidden" name="action" value="create" />
      <div class="field"><label>اسم العميل</label><input name="name" required value="${esc(form.name || '')}" /></div>
      <div class="field"><label>الهاتف</label><input name="phone" dir="ltr" required value="${esc(form.phone || '')}" /></div>
      <div class="field"><label>المدينة</label><input name="city" required value="${esc(form.city || '')}" /></div>
      <div class="field"><label>النوع</label><select name="kind"><option>محل</option><option>شركة</option><option>مصنع</option><option>سلسلة</option></select></div>
      <div class="form-actions"><button class="btn" type="submit">إضافة العميل</button></div>
    </form>
  </div>
  <div class="card">
    <div class="card-head"><h3>العملاء ${countNote(custView.rows.length, custView.total)}</h3></div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>العميل</th><th>النوع</th><th>الهاتف</th><th>المدينة</th><th>إجمالي المشتريات</th><th>الرصيد</th><th></th></tr></thead>
        <tbody>
          ${custView.rows
            .map(
              (c) => `<tr>
              <td class="cell-strong">${esc(c.name)}</td>
              <td><span class="chip navy">${esc(c.kind)}</span></td>
              <td class="cell-muted" dir="ltr">${esc(c.phone)}</td>
              <td class="cell-muted">${esc(c.city)}</td>
              <td>${esc(money(c.bought))}</td>
              <td class="${c.balance > 0 ? 'cell-strong' : 'cell-muted'}">${esc(money(c.balance))}</td>
              <td><a class="btn btn-sm btn-outline" href="/app/parties/delete?id=${c.id}">حذف</a></td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
    ${pager({ page: custView.page, pages: custView.pages, base: '/app/parties', lang })}
  </div>
  <div class="card">
    <div class="card-head"><h3>الموردون</h3><span class="muted">${esc(countLabel(suppliers.length, 'مورد واحد', 'موردين', 'مورد', 'موردين'))}</span></div>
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
  return adminShell({ user, title: 'العملاء والموردون', active: '/app/parties', content, flash });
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
    <div class="card-head"><h3>بيانات الموظفين</h3><span class="muted">${esc(countLabel(employees.length, 'موظف واحد', 'موظفين', 'موظف', 'موظفين'))}</span></div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>الموظف</th><th>الوظيفة</th><th>الهاتف</th><th>المخزن</th><th>تاريخ التعيين</th><th>الراتب</th><th>الحالة</th></tr></thead>
        <tbody>
          ${employees
            .map(
              (e) => `<tr>
              <td><div class="cell-icon"><span class="avatar">${icon('badge')}</span><span class="cell-strong">${esc(e.name)}</span></div></td>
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
    ${kpi('مبيعات 14 يوم', money(total), `${countLabel(series.filter((s) => s.total > 0).length, 'يوم واحد', 'أيام', 'يوم', 'يومين')} بيع`)}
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
                (p) => `<tr><td><div class="cell-icon">${productIcon(p.icon)}${esc(p.name)}</div></td>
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
          <div class="stat-line" style="border:0;padding-bottom:6px"><span>${esc(c.category)} · ${esc(countLabel(c.products, 'صنف واحد', 'أصناف', 'صنف', 'صنفين'))}</span><b>${esc(money(c.value))}</b></div>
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
      <div class="stat-line"><span>اللغة الافتراضية</span><b>العربية</b></div>
      <div class="stat-line"><span>المنطقة الزمنية</span><b>القاهرة</b></div>
    </div>
  </div>`;
  return adminShell({ user, title: 'الإعدادات', active: '/app/settings', content, flash });
}

export function usersPage({ user, users, admins, alerts = 0, flash = '', error = '', form = {} }) {
  const content = `
  ${error ? `<div class="alert alert-error">${esc(error)}</div>` : ''}
  <div class="kpi-grid four">
    ${kpi('المستخدمون', num(users.length), 'حسابات مسجلة')}
    ${kpi('المديرون', num(admins), 'صلاحيات كاملة')}
    ${kpi('الموظفون', num(users.filter((u) => u.role !== 'admin').length), 'حسابات بدون صلاحية إدارة')}
    ${kpi('أصناف ناقصة', num(alerts), 'عند حد الطلب أو أقل')}
  </div>
  <div class="card">
    <div class="card-head"><h3>المستخدمون والصلاحيات</h3></div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>المستخدم</th><th>الدور</th><th>الوظيفة</th><th>البريد</th><th></th></tr></thead>
        <tbody>
          ${users
            .map(
              (u) => `<tr>
              <td class="cell-strong">${esc(u.name)}${u.id === user.id ? ' <span class="chip navy">حسابك</span>' : ''}</td>
              <td><span class="chip ${u.role === 'admin' ? 'navy' : ''}">${esc(u.role === 'admin' ? 'مدير' : u.role === 'staff' ? 'موظف' : 'تاجر')}</span></td>
              <td class="cell-muted">${esc(u.job_title)}</td>
              <td class="cell-muted" dir="ltr">${esc(u.email)}</td>
              <td>${u.id === user.id ? '<span class="cell-muted">حسابك</span>' : `<a class="btn btn-sm btn-outline" href="/app/admin/delete?id=${u.id}">حذف</a>`}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </div>
  <div class="card add-card">
    <div class="card-head"><h3>إضافة مستخدم</h3></div>
    <form method="post" action="/app/admin" class="form-grid">
      <input type="hidden" name="action" value="create" />
      <div class="field"><label>الاسم</label><input name="name" required value="${esc(form.name || '')}" /></div>
      <div class="field"><label>البريد الإلكتروني</label><input name="email" type="email" dir="ltr" required value="${esc(form.email || '')}" /></div>
      <div class="field"><label>كلمة المرور</label><input name="password" type="password" minlength="8" required /></div>
      <div class="field"><label>الدور</label><select name="role"><option value="admin">مدير</option><option value="staff">موظف</option><option value="merchant">تاجر</option></select></div>
      <div class="field"><label>الوظيفة</label><input name="job_title" required placeholder="مثال: مدير المخازن" value="${esc(form.job_title || '')}" /></div>
      <div class="form-actions"><button class="btn" type="submit">إضافة المستخدم</button></div>
    </form>
  </div>`;
  return adminShell({ user, title: 'المستخدمون والصلاحيات', active: '/app/admin', content, flash });
}
