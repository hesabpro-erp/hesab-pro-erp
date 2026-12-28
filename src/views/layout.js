import { getSetting } from '../db.js';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function doc({ title, description = '', body, bodyClass = '', head = '' }) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="preload" href="/fonts/Tajawal-700.woff2" as="font" type="font/woff2" crossorigin />
<link rel="stylesheet" href="/styles.css" />
<link rel="stylesheet" href="/overhaul.css" />
<link rel="stylesheet" href="/guards.css" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
${head}
</head>
<body class="${esc(bodyClass)}">
${body}
</body>
</html>`;
}

export function globeIcon() {
  return `<svg class="globe" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 2.5 15.4 0 18M12 3c-2.5 2.6-2.5 15.4 0 18"/></svg>`;
}

export function publicNav({ active = '' } = {}) {
  const links = [
    ['/', 'الرئيسية'],
    ['/#features', 'المبيعات'],
    ['/#steps', 'المخازن'],
    ['/#reports', 'التقارير'],
    ['/#pricing', 'الأسعار'],
  ];
  return `<header class="nav">
  <div class="nav-inner">
    <a class="brand" href="/">Hesab Pro ERP</a>
    <nav class="nav-links">
      ${links
        .map(([href, label]) => `<a href="${href}"${active === label ? ' style="color:#15803d;font-weight:700"' : ''}>${label}</a>`)
        .join('\n      ')}
    </nav>
    <details class="nav-toggle">
      <summary aria-label="القائمة">☰</summary>
      <nav class="nav-links-mobile">
        ${links.map(([href, label]) => `<a href="${href}">${label}</a>`).join('')}
      </nav>
    </details>
    <div class="nav-actions">
      <span class="lang-pill">${globeIcon()}<span>عربي | EN</span></span>
      <a class="btn" href="/login">ابدأ مجانًا</a>
    </div>
  </div>
</header>`;
}

export function publicFooter() {
  const company = getSetting('company_name', 'شركة النيل للتجارة والتوزيع');
  return `<footer class="footer">
  <div class="footer-inner">
    <div>
      <div class="brand" style="margin:0 0 8px;font-size:20px">Hesab Pro ERP</div>
      <p style="color:#6b7a90;font-size:13.5px;max-width:280px">نظام محاسبة ومخازن للمحلات والشركات الصغيرة. فواتير، مخزون، عملاء، موردون وتقارير في مكان واحد.</p>
    </div>
    <div>
      <h4>المنتج</h4>
      <ul><li><a href="/#features">المميزات</a></li><li><a href="/#pricing">الأسعار</a></li><li><a href="/login">تسجيل الدخول</a></li></ul>
    </div>
    <div>
      <h4>الشركة</h4>
      <ul><li>${esc(company)}</li><li>${esc(getSetting('address', 'أسيوط - شارع الجمهورية'))}</li><li>${esc(getSetting('phone', '088 234 5678'))}</li></ul>
    </div>
    <div>
      <h4>الدعم</h4>
      <ul><li>دليل الاستخدام</li><li>الأسئلة الشائعة</li><li>سياسة الخصوصية</li></ul>
    </div>
  </div>
  <div class="note">${esc(getSetting('footer_note', 'بيانات تجريبية للعرض.'))} · © 2026 Hesab Pro ERP</div>
</footer>`;
}

const NAV = [
  ['/app', 'الرئيسية', '⌂'],
  ['/app/products', 'المنتجات', '▤'],
  ['/app/inventory', 'المخازن', '▥'],
  ['/app/sales', 'المبيعات', '₪'],
  ['/app/purchases', 'المشتريات', '⇩'],
  ['/app/accounts', 'الحسابات', '≡'],
  ['/app/parties', 'العملاء والموردون', '☰'],
  ['/app/employees', 'الموظفون', '☺'],
  ['/app/reports', 'التقارير', '◫'],
  ['/app/settings', 'الإعدادات', '⚙'],
];

export function adminShell({ user, title, active, content, flash = '' }) {
  const shell = `<div class="shell">
  <aside class="sidebar">
    <div class="side-brand">Hesab Pro<br />ERP</div>
    <nav class="side-nav">
      ${NAV.map(
        ([href, label]) =>
          `<a href="${href}"${href === active ? ' class="active"' : ''}>${label}</a>`
      ).join('\n      ')}
    </nav>
    <div class="side-foot">
      <div class="who">${esc(user.name)}</div>
      <div>${esc(user.job_title)}</div>
      <form method="post" action="/logout" style="margin-top:8px">
        <button class="btn btn-sm btn-outline" type="submit" style="width:100%">تسجيل الخروج</button>
      </form>
    </div>
  </aside>
  <div class="main">
    <header class="topbar">
      <h1>${esc(title)}</h1>
      <span class="lang-pill">${globeIcon()}<span>عربي | EN</span></span>
      <button class="icon-btn" type="button" title="التنبيهات">🔔<span class="dot">3</span></button>
      <span class="user-chip"><span class="avatar">${esc(user.name.slice(0, 1))}</span>${esc(user.name)}</span>
    </header>
    <div class="content">
      ${flash ? `<div class="alert alert-ok">${esc(flash)}</div>` : ''}
      ${content}
    </div>
  </div>
</div>`;
  return doc({ title: `${title} · Hesab Pro ERP`, description: title, body: shell });
}
