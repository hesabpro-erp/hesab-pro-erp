import { doc, esc, globeIcon } from './layout.js';
import { money, num } from '../format.js';

const DEMO = [
  {
    role: 'مدير',
    name: 'محمد رجب',
    email: 'admin@hesabpro.app',
    password: 'admin1234',
    note: 'لوحة التحكم الكاملة',
  },
  {
    role: 'أمين مخزن',
    name: 'أحمد سامي',
    email: 'staff@hesabpro.app',
    password: 'staff1234',
    note: 'تطبيق المخزن',
  },
  {
    role: 'تاجر / عميل',
    name: 'محل السلام',
    email: 'merchant@hesabpro.app',
    password: 'merchant1234',
    note: 'تطبيق المبيعات',
  },
];

export function loginPage({ error = '', kpis, next = '' }) {
  const body = `<div class="auth-wrap">
  <section class="auth-side">
    <div class="brand" style="color:#fff;margin:0;font-size:24px">Hesab Pro ERP</div>
    <h2>تحكم في حساباتك ومخزنك<br />من مكان واحد</h2>
    <p>نظام سهل وسريع على الكمبيوتر والموبايل، بالعربي والإنجليزي.</p>
    <div class="stats">
      <div><b>${esc(num(kpis.todaySales))}</b><span>مبيعات اليوم</span></div>
      <div><b>${esc(num(kpis.todayProfit))}</b><span>صافي الربح</span></div>
      <div><b>${esc(num(kpis.lowStock))}</b><span>أصناف ناقصة</span></div>
    </div>
    <p style="font-size:13px;opacity:.8">${esc(money(kpis.stockValue))} قيمة المخزون الحالية</p>
  </section>
  <section class="auth-main">
    <div class="auth-card">
      <h1>تسجيل الدخول</h1>
      <p class="sub">ادخل بحسابك للوصول للوحة التحكم أو تطبيق الموبايل.</p>
      ${error ? `<div class="alert alert-error">${esc(error)}</div>` : ''}
      <form method="post" action="/login">
        ${next ? `<input type="hidden" name="next" value="${esc(next)}" />` : ''}
        <div class="field">
          <label for="email">البريد الإلكتروني</label>
          <input id="email" name="email" type="email" required autocomplete="username" placeholder="admin@hesabpro.app" dir="ltr" />
        </div>
        <div class="field">
          <label for="password">كلمة المرور</label>
          <input id="password" name="password" type="password" required autocomplete="current-password" placeholder="••••••••" dir="ltr" />
        </div>
        <button class="btn btn-block" type="submit">دخول</button>
      </form>
      <div class="demo-accounts">
        <h4>حسابات التجربة — اضغط لتعبئة البيانات</h4>
        ${DEMO.map(
          (d) => `<button class="demo-btn" type="button" data-email="${esc(d.email)}" data-pass="${esc(d.password)}">
          <span class="demo-line"><b>${esc(d.role)}</b> · ${esc(d.name)}</span>
          <small class="demo-mail">${esc(d.email)}</small>
          <span class="demo-note">${esc(d.note)}</span>
        </button>`
        ).join('\n        ')}
      </div>
      <p style="margin-top:14px;font-size:13px;color:#6b7a90;text-align:center"><a href="/" style="color:#15803d">← رجوع للصفحة الرئيسية</a></p>
    </div>
  </section>
</div>
<script>
  document.querySelectorAll('.demo-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.getElementById('email').value = btn.dataset.email;
      document.getElementById('password').value = btn.dataset.pass;
      document.getElementById('password').focus();
    });
  });
</script>`;

  return doc({
    title: 'تسجيل الدخول · Hesab Pro ERP',
    description: 'دخول Hesab Pro ERP بحساب المدير أو أمين المخزن أو التاجر.',
    body,
  });
}
