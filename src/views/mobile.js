import { doc, esc, logo } from './layout.js';
import { money, num, arDateTime } from '../format.js';


const PHOTO_BY_NAME = [
  [/موبايل|هاتف|شاشة/, 'phone'],
  [/لابتوب|كمبيوتر|لاب توب/, 'laptop'],
  [/سماعة|هيد/, 'headphones'],
  [/طابعة|فواتير حرارية/, 'printer'],
];
function thumb(p) {
  const hit = PHOTO_BY_NAME.find(([re]) => re.test(p.name || ''));
  if (!hit) return '';
  return `<img class="m-thumb" src="/img/${hit[1]}.jpg" alt="" width="34" height="34" loading="lazy" />`;
}

function shell({ title, subtitle, body, tabs, user }) {
  return doc({
    title: `${title} · Hesab Pro ERP`,
    description: subtitle,
    body: `<div class="mobile-stage">
  <div class="device">
    <div class="device-screen">
      <header class="m-head">
        <div class="t">${logo({ size: 'sm' })}</div>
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


const I = {
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.6 12 3.4l9 7.2"/><path d="M5.4 9.4V20.6h13.2V9.4"/></svg>',
  list: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2.2"/><path d="M9 3.4h6v3H9z"/><path d="M8.6 11h6.8M8.6 15h4.6"/></svg>',
  bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4 1.4 5.4 2 6H4.5c.6-.6 2-2 2-6Z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.4" r="3.6"/><path d="M4.8 20.2c1-3.6 3.8-5.4 7.2-5.4s6.2 1.8 7.2 5.4"/></svg>',
  scan: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5V5.6A1.6 1.6 0 0 1 5.6 4h2.9M15.5 4h2.9A1.6 1.6 0 0 1 20 5.6v2.9M20 15.5v2.9a1.6 1.6 0 0 1-1.6 1.6h-2.9M8.5 20H5.6A1.6 1.6 0 0 1 4 18.4v-2.9"/><path d="M4 12h16"/></svg>',
  transfer: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5h13l-3-3M20 15.5H7l3 3"/></svg>',
  warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.4 21 19.6H3z"/><path d="M12 9.6v4.2M12 16.6v.9"/></svg>',
  inbox: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v9.5M8.6 10.4 12 13.8l3.4-3.4"/><path d="M4.4 14.6v3.6a2 2 0 0 0 2 2h11.2a2 2 0 0 0 2-2v-3.6"/></svg>',
  receipt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.6h12v17l-3-1.8-3 1.8-3-1.8-3 1.8z"/><path d="M9 8.4h6M9 12h6M9 15.4h3.6"/></svg>',
  cash: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6.6" width="18" height="11" rx="2.2"/><circle cx="12" cy="12.1" r="2.6"/><path d="M6.4 9.8v.1M17.6 14.4v.1"/></svg>',
  printer: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="2"/><path d="M7 14.4h10V20H7z"/></svg>',
  userSmall: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.4" r="3.4"/><path d="M5.6 19.6c.9-3.2 3.4-4.8 6.4-4.8s5.5 1.6 6.4 4.8"/></svg>',
};

const TABS = (active, role) => [
  { href: role === 'staff' ? '/m/warehouse' : '/m/sales', icon: I.user, label: 'حسابي', on: false },
  { href: '#', icon: I.bell, label: 'التنبيهات' },
  { href: role === 'staff' ? '/m/warehouse' : '/m/sales', icon: I.list, label: 'الطلبات', on: false },
  { href: role === 'staff' ? '/m/warehouse' : '/m/sales', icon: I.home, label: 'الرئيسية', on: active === 'home' },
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
            <span class="m-prod">${thumb(p)} ${esc(p.name)}</span>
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
      <a class="m-row" href="/m/warehouse?act=scan"><span>مسح باركود</span><span class="m-ic">${I.scan}</span></a>
      <a class="m-row" href="/m/warehouse?act=transfer"><span>تحويل بين المخازن</span><span class="m-ic">${I.transfer}</span></a>
      <a class="m-row" href="/m/warehouse?act=count"><span>${esc(num(lowStock.length))} أصناف ناقصة</span><span class="m-ic warn">${I.warn}</span></a>
      <a class="m-row" href="/m/warehouse?act=receive"><span>استلام بضاعة</span><span class="m-ic">${I.inbox}</span></a>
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
      <div class="m-row"><span>عميل: ${esc(customerName)}</span><span class="m-ic">${I.userSmall}</span></div>
      <div class="m-row"><span>${esc(num(lines))} أصناف</span><span class="m-ic">${I.receipt}</span></div>
      <div class="m-row"><span>الإجمالي ${esc(money(total))}</span><span class="m-ic">${I.cash}</span></div>
      <a class="m-row" href="/m/sales?act=new"><span>طباعة الفاتورة</span><span class="m-ic">${I.printer}</span></a>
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
