import { doc, esc } from './layout.js';
import { money, num, arDateTime } from '../format.js';

function shell({ title, subtitle, body, tabs, user }) {
  return doc({
    title: `${title} · Hesab Pro ERP`,
    description: subtitle,
    body: `<div class="mobile-stage">
  <div class="device">
    <div class="device-screen">
      <header class="m-head">
        <div class="t">Hesab Pro ERP</div>
        <div class="s">${esc(subtitle)}</div>
      </header>
      <div class="m-body">
        ${body}
      </div>
      <nav class="m-tabs">
        ${tabs
          .map((t) => `<a href="${t.href}" class="${t.on ? 'on' : ''}" title="${esc(t.label)}">${t.icon}</a>`)
          .join('')}
      </nav>
    </div>
  </div>
</div>
<p class="m-note" style="margin-top:14px">${esc(user.name)} · ${esc(user.job_title)} · <a href="/logout" style="color:#15803d">خروج</a></p>`,
  });
}

const TABS = (active, role) => [
  { href: role === 'staff' ? '/m/warehouse' : '/m/sales', icon: '👤', label: 'حسابي', on: false },
  { href: '#', icon: '🔔', label: 'التنبيهات' },
  { href: role === 'staff' ? '/m/warehouse' : '/m/sales', icon: '📋', label: 'الطلبات', on: false },
  { href: role === 'staff' ? '/m/warehouse' : '/m/sales', icon: '🏠', label: 'الرئيسية', on: active === 'home' },
];

export function warehousePage({ user, lowStock, warehouses, products, lastInvoice, act = '', flash = '', error = '' }) {
  const note = flash
    ? `<div class="alert alert-ok" style="margin:0">${esc(flash)}</div>`
    : error
      ? `<div class="alert alert-error" style="margin:0">${esc(error)}</div>`
      : '';

  let body = '';
  if (act === 'transfer') {
    body = `${note}
      <form class="m-form" method="post" action="/m/warehouse/transfer">
        <div><label>الصنف</label>
          <select name="product_id" required>${products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
        </div>
        <div><label>من مخزن</label>
          <select name="from_id" required>${warehouses.map((w) => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select>
        </div>
        <div><label>إلى مخزن</label>
          <select name="to_id" required>${warehouses.map((w) => `<option value="${w.id}"${w.id === 2 ? ' selected' : ''}>${esc(w.name)}</option>`).join('')}</select>
        </div>
        <div><label>الكمية</label><input type="number" name="qty" min="1" value="1" required /></div>
        <button class="m-btn" type="submit">تنفيذ التحويل</button>
        <a class="m-note" href="/m/warehouse">إلغاء</a>
      </form>`;
  } else if (act === 'receive') {
    body = `${note}
      <form class="m-form" method="post" action="/m/warehouse/receive">
        <div><label>الصنف المستلم</label>
          <select name="product_id" required>${products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
        </div>
        <div><label>المخزن</label>
          <select name="warehouse_id" required>${warehouses.map((w) => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select>
        </div>
        <div><label>الكمية المستلمة</label><input type="number" name="qty" min="1" value="10" required /></div>
        <button class="m-btn" type="submit">تأكيد الاستلام</button>
        <a class="m-note" href="/m/warehouse">إلغاء</a>
      </form>`;
  } else if (act === 'count') {
    body = `${note}
      <div class="m-row plain"><b>جرد سريع — ${esc(num(lowStock.length))} صنف يحتاج مراجعة</b></div>
      ${lowStock
        .map(
          (p) => `<form class="m-row" method="post" action="/m/warehouse/count">
            <span>${esc(p.icon)} ${esc(p.name)}</span>
            <span style="display:flex;gap:6px;align-items:center">
              <input type="hidden" name="product_id" value="${p.id}" />
              <input type="hidden" name="warehouse_id" value="1" />
              <input name="qty" type="number" min="0" value="${p.qty}" style="width:64px;border:1px solid #e3e9f1;border-radius:8px;padding:6px;text-align:center" />
              <button class="btn btn-sm" type="submit">حفظ</button>
            </span>
          </form>`
        )
        .join('')}
      <a class="m-note" href="/m/warehouse">رجوع</a>`;
  } else if (act === 'scan') {
    body = `${note}
      <form class="m-form" method="post" action="/m/warehouse/scan">
        <div><label>امسح الباركود أو اكتب كود الصنف</label><input name="sku" placeholder="SKU-1001" dir="ltr" required /></div>
        <button class="m-btn" type="submit">بحث عن الصنف</button>
        <a class="m-note" href="/m/warehouse">إلغاء</a>
      </form>`;
  } else {
    body = `${note}
      <a class="m-row" href="/m/warehouse?act=scan"><span>مسح باركود</span><span>📷</span></a>
      <a class="m-row" href="/m/warehouse?act=transfer"><span>تحويل بين المخازن</span><span>⇄</span></a>
      <a class="m-row" href="/m/warehouse?act=count"><span>${esc(num(lowStock.length))} أصناف ناقصة</span><span>⚠️</span></a>
      <a class="m-row" href="/m/warehouse?act=receive"><span>استلام بضاعة</span><span>⇩</span></a>
      <a class="m-btn" href="/m/warehouse?act=count">ابدأ الجرد</a>
      <div class="m-row plain" style="background:#fff;border:1px solid #e3e9f1">
        <div style="font-size:12.5px;color:#6b7a90">آخر حركة</div>
        <div style="font-weight:700">${esc(lastInvoice ? lastInvoice.invoice_no : 'لا توجد حركات اليوم')}</div>
        <div style="font-size:12px;color:#6b7a90">${esc(lastInvoice ? `${lastInvoice.warehouse} · ${arDateTime(lastInvoice.created_at)}` : '')}</div>
      </div>`;
  }

  return shell({
    title: 'تطبيق أمين المخزن',
    subtitle: 'أمين المخزن · عربي | EN',
    body,
    tabs: TABS('home', 'staff'),
    user,
  });
}

export function salesRepPage({ user, customerName, lines, total, products, customers, warehouses, act = '', flash = '', error = '', lastInvoice = '' }) {
  const note = flash
    ? `<div class="alert alert-ok" style="margin:0">${esc(flash)}</div>`
    : error
      ? `<div class="alert alert-error" style="margin:0">${esc(error)}</div>`
      : '';

  let body = '';
  if (act === 'new') {
    body = `${note}
      <form class="m-form" method="post" action="/m/sales/new">
        <div><label>العميل</label>
          <select name="customer_id" required>${customers.map((c) => `<option value="${c.id}"${c.name === customerName ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        </div>
        <div><label>الصنف</label>
          <select name="product_id" id="p" required>${products.map((p) => `<option value="${p.id}" data-price="${p.price}">${esc(p.name)} — ${esc(money(p.price))}</option>`).join('')}</select>
        </div>
        <div><label>الكمية</label><input id="q" type="number" name="qty" min="1" value="1" required /></div>
        <div><label>المخزن</label>
          <select name="warehouse_id">${warehouses.map((w) => `<option value="${w.id}"${w.id === 3 ? ' selected' : ''}>${esc(w.name)}</option>`).join('')}</select>
        </div>
        <div class="m-total"><span>الإجمالي</span><span id="tot">—</span></div>
        <button class="m-btn" type="submit">إصدار الفاتورة</button>
        <a class="m-note" href="/m/sales">إلغاء</a>
      </form>
      <script>
        (function () {
          var p = document.getElementById('p'), q = document.getElementById('q'), t = document.getElementById('tot');
          function upd() {
            var price = Number(p.options[p.selectedIndex].dataset.price || 0);
            var qty = Number(q.value || 0);
            t.textContent = new Intl.NumberFormat('en-US').format(price * qty) + ' ج';
          }
          p.addEventListener('change', upd); q.addEventListener('input', upd); upd();
        })();
      </script>`;
  } else {
    body = `${note}
      <div class="m-row"><span>عميل: ${esc(customerName)}</span><span>👤</span></div>
      <div class="m-row"><span>${esc(num(lines))} أصناف</span><span>🧾</span></div>
      <div class="m-row"><span>الإجمالي ${esc(money(total))}</span><span>💰</span></div>
      <a class="m-row" href="/m/sales?act=new"><span>طباعة الفاتورة</span><span>🖨️</span></a>
      <a class="m-btn" href="/m/sales?act=new">فاتورة جديدة</a>
      ${
        lastInvoice
          ? `<div class="m-row plain" style="background:#fff;border:1px solid #e3e9f1">
        <div style="font-size:12.5px;color:#6b7a90">آخر فاتورة</div>
        <div style="font-weight:700">${esc(lastInvoice)}</div>
      </div>`
          : ''
      }`;
  }

  return shell({
    title: 'تطبيق مندوب المبيعات',
    subtitle: 'مندوب المبيعات · عربي | EN',
    body,
    tabs: TABS('home', 'merchant'),
    user,
  });
}
