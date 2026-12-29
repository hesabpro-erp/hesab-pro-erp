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

// One logo lockup, used in the public header, the footer, the sidebar and the login card.
export function logo({ size = 'md', invert = false } = {}) {
  return `<span class="logo logo-${size}${invert ? ' logo-invert' : ''}">
    <span class="logo-mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" role="img" aria-hidden="true">
        <rect x="1" y="1" width="30" height="30" rx="9" fill="#15803d" />
        <path d="M10 8.5v15M10 16h7.5M17.5 8.5v15" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" fill="none" />
        <path d="M21.5 8.5v15" stroke="#bbf7d0" stroke-width="2.6" stroke-linecap="round" />
      </svg>
    </span>
    <span class="logo-word">Hesab Pro<small>ERP</small></span>
  </span>`;
}

export function globeIcon() {
  return `<svg class="globe" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 2.5 15.4 0 18M12 3c-2.5 2.6-2.5 15.4 0 18"/></svg>`;
}

// A real switch: each option is a link that sets the language cookie and returns here.
export function langSwitch({ compact = false } = {}) {
  return `<span class="lang-switch${compact ? ' lang-switch-sm' : ''}">${globeIcon()}
    <a href="/lang/ar">عربي</a><span class="sep">|</span><a href="/lang/en">EN</a>
  </span>`;
}

const ICONS = {
  home: '<path d="M4 11.2 12 4l8 7.2"/><path d="M6.4 9.8V20h11.2V9.8"/><path d="M10.2 20v-5.4h3.6V20"/>',
  box: '<path d="M12 3.4 20.4 8v8L12 20.6 3.6 16V8z"/><path d="M3.6 8 12 12.6 20.4 8M12 12.6v8"/>',
  layers: '<path d="M12 4 4 8l8 4 8-4z"/><path d="M4 12l8 4 8-4"/><path d="M4 16l8 4 8-4"/>',
  cart: '<circle cx="9" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/><path d="M3.5 5h2.2l2.1 9.4h9.4l2.3-6.6H6.6"/>',
  truck: '<path d="M3.5 6.5h10v9h-10z"/><path d="M13.5 10h3.6l3.4 3.2v2.3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>',
  wallet: '<rect x="3.4" y="6.4" width="17.2" height="11.6" rx="2.4"/><path d="M3.4 10.6h17.2"/><circle cx="16.6" cy="14.6" r="1.2"/>',
  users: '<circle cx="9.4" cy="8.6" r="3.2"/><path d="M3.6 19.4c.8-3 3.2-4.6 5.8-4.6s5 1.6 5.8 4.6"/><path d="M16 5.9a3 3 0 0 1 0 5.6M17.4 15.2c1.7.5 2.8 1.9 3.2 3.9"/>',
  badge: '<circle cx="12" cy="9.4" r="4"/><path d="M6.4 20.4c1-3.6 3.1-5.4 5.6-5.4s4.6 1.8 5.6 5.4"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7" y="12" width="3" height="5"/><rect x="12" y="8.5" width="3" height="8.5"/><rect x="17" y="5.5" width="3" height="11.5"/>',
  gear: '<circle cx="12" cy="12" r="3.1"/><path d="M12 3.6v2.2M12 18.2v2.2M3.6 12h2.2M18.2 12h2.2M6.1 6.1l1.6 1.6M16.3 16.3l1.6 1.6M17.9 6.1l-1.6 1.6M7.7 16.3l-1.6 1.6"/>',
  shield: '<path d="M12 3.6 19 6.4v5.2c0 4-3 7-7 8.8-4-1.8-7-4.8-7-8.8V6.4z"/><path d="M9.2 12.1l2 2 3.6-3.9"/>',
  bell: '<path d="M6.6 17.2V11a5.4 5.4 0 0 1 10.8 0v6.2l1.4 1.6H5.2z"/><path d="M10.2 19.4a1.9 1.9 0 0 0 3.6 0"/>',
};


const PRODUCT_PATHS = {
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.2"/><path d="M10.6 18.2h2.8"/>',
  laptop: '<rect x="5" y="5" width="14" height="9.5" rx="1.6"/><path d="M3 17.5h18"/>',
  headphones: '<path d="M5 15v-3a7 7 0 0 1 14 0v3"/><rect x="3.6" y="14.4" width="3.4" height="5" rx="1.6"/><rect x="17" y="14.4" width="3.4" height="5" rx="1.6"/>',
  printer: '<rect x="6" y="4" width="12" height="5" rx="1.2"/><rect x="4" y="9" width="16" height="7" rx="1.6"/><path d="M7.4 16h9.2v4H7.4z"/>',
  wifi: '<path d="M4.4 9.6a11 11 0 0 1 15.2 0"/><path d="M7.4 13a7 7 0 0 1 9.2 0"/><path d="M10.2 16.4a3.2 3.2 0 0 1 3.6 0"/><circle cx="12" cy="19.2" r=".9"/>',
  mouse: '<rect x="7.6" y="3.4" width="8.8" height="17.2" rx="4.4"/><path d="M12 7.4v3.4"/>',
  keyboard: '<rect x="3.4" y="7" width="17.2" height="10" rx="1.8"/><path d="M7 11h.01M10.2 11h.01M13.4 11h.01M16.6 11h.01M8 14h8"/>',
  drive: '<rect x="4" y="6" width="16" height="12" rx="2"/><circle cx="9" cy="12" r="1.4"/><path d="M14 12h4"/>',
  plug: '<path d="M9 3.6v4M15 3.6v4"/><path d="M6.6 7.6h10.8v3.2a5.4 5.4 0 0 1-10.8 0z"/><path d="M12 16.2v4.2"/>',
  cable: '<path d="M6 4v5a4 4 0 0 0 8 0V4"/><path d="M10 13v3a4 4 0 0 0 8 0v-2"/><rect x="16.4" y="9.6" width="3.2" height="4" rx="1.2"/>',
  chip: '<rect x="6.4" y="6.4" width="11.2" height="11.2" rx="2"/><path d="M12 3.4v3M12 17.6v3M3.4 12h3M17.6 12h3"/>',
  monitor: '<rect x="3.4" y="5" width="17.2" height="11" rx="1.8"/><path d="M9 19.4h6M12 16v3.4"/>',
  battery: '<rect x="3.4" y="8" width="15.2" height="8" rx="2"/><path d="M21 11v2"/><path d="M6.4 11v2"/>',
  disc: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="12" cy="12" r="3.4"/>',
  audio: '<path d="M9 17.4V7l8-1.6v10.4"/><circle cx="6.8" cy="17.6" r="2.4"/><circle cx="14.8" cy="15.8" r="2.4"/>',
  pad: '<rect x="3.6" y="7.4" width="16.8" height="9.2" rx="2.4"/><path d="M12 7.4v9.2"/>',
  camera: '<rect x="3.4" y="7" width="17.2" height="11" rx="2.4"/><circle cx="12" cy="12.5" r="3.2"/>',
  speaker: '<rect x="6.4" y="3.6" width="11.2" height="16.8" rx="2.6"/><circle cx="12" cy="9" r="2.2"/><circle cx="12" cy="15.6" r="1.4"/>',
  box: '<path d="M12 3.4 20.4 8v8L12 20.6 3.6 16V8z"/><path d="M3.6 8 12 12.6 20.4 8M12 12.6v8"/>',
};

export function icon(name) {
  return `<svg class="ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.box}</svg>`;
}

export function publicNav({ active = '' } = {}) {
  const links = [
    ['/', 'الرئيسية'],
    ['/#features', 'المبيعات'],
    ['/#steps', 'المخازن'],
    ['/#reports', 'التقارير'],
  ];
  return `<header class="nav">
  <div class="nav-inner">
    <a class="brand" href="/" aria-label="Hesab Pro ERP">${logo({ size: 'md' })}</a>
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
      ${langSwitch()}
      <a class="btn" href="/login">دخول النظام</a>
    </div>
  </div>
</header>`;
}

export function publicFooter() {
  const company = getSetting('company_name', 'شركة النيل للتجارة والتوزيع');
  return `<footer class="footer">
  <div class="footer-inner">
    <div>
      <div style="margin:0 0 10px">${logo({ size: 'sm', invert: true })}</div>
      <p style="color:#6b7a90;font-size:13.5px;max-width:280px">نظام محاسبة ومخازن للمحلات والشركات الصغيرة. فواتير، مخزون، عملاء، موردون وتقارير في مكان واحد.</p>
    </div>
    <div>
      <h4>المنتج</h4>
      <ul><li><a href="/#features">المميزات</a></li><li><a href="/#steps">المخازن</a></li><li><a href="/login">تسجيل الدخول</a></li></ul>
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


// Products carry an emoji in the seed; the UI shows an inline SVG instead.
const PRODUCT_ICONS = {
  '📱': 'phone', '💻': 'laptop', '🎧': 'headphones', '🖨️': 'printer', '📶': 'wifi', '🖱️': 'mouse',
  '⌨️': 'keyboard', '💾': 'drive', '🔌': 'plug', '🔗': 'cable', '🎮': 'chip', '🖥️': 'monitor',
  '🔋': 'battery', '💽': 'disc', '🎵': 'audio', '🟦': 'pad', '📷': 'camera', '🔊': 'speaker',
};
export function productIcon(emoji, cls = '') {
  return `<span class="${cls}"><svg class="ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PRODUCT_PATHS[PRODUCT_ICONS[emoji] || 'box']}</svg></span>`;
}

const NAV = [
  ['/app', 'الرئيسية', 'home'],
  ['/app/products', 'المنتجات', 'box'],
  ['/app/inventory', 'المخازن', 'layers'],
  ['/app/sales', 'المبيعات', 'cart'],
  ['/app/purchases', 'المشتريات', 'truck'],
  ['/app/accounts', 'الحسابات', 'wallet'],
  ['/app/parties', 'العملاء والموردون', 'users'],
  ['/app/employees', 'الموظفون', 'badge'],
  ['/app/reports', 'التقارير', 'chart'],
  ['/app/admin', 'المستخدمون والصلاحيات', 'shield'],
  ['/app/settings', 'الإعدادات', 'gear'],
];

export function adminShell({ user, title, active, content, flash = '' }) {
  const shell = `<div class="shell">
  <aside class="sidebar">
    <div class="side-brand"><a href="/app" aria-label="Hesab Pro ERP">${logo({ size: 'sm', invert: true })}</a></div>
    <nav class="side-nav">
      ${NAV.map(
        ([href, label, ico]) =>
          `<a href="${href}"${href === active ? ' class="active"' : ''}>${icon(ico)}<span>${label}</span></a>`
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
      ${langSwitch({ compact: true })}
      <button class="icon-btn" type="button" title="التنبيهات">${icon('bell')}<span class="dot">3</span></button>
      <span class="user-chip"><span class="avatar">${icon('badge')}</span>${esc(user.name)}</span>
    </header>
    <div class="content">
      ${flash ? `<div class="alert alert-ok">${esc(flash)}</div>` : ''}
      ${content}
    </div>
  </div>
</div>`;
  return doc({ title: `${title} · Hesab Pro ERP`, description: title, body: shell });
}
