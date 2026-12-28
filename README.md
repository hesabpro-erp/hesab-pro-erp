# Hesab Pro ERP · حساب برو

نظام محاسبة ومخازن عربي (RTL) للمحلات والشركات الصغيرة: صفحة تعريفية، لوحة تحكم للمدير، وتطبيقين للموبايل لأمين المخزن ومندوب المبيعات — مع قاعدة بيانات حقيقية وبيانات تجريبية جاهزة.

An Arabic-first (RTL) inventory & sales system: landing page, admin dashboard, and two mobile role apps, backed by a real SQLite database seeded with demo data.

![Landing page](docs/screenshots/01-landing.png)

## الشاشات · Screens

| Route | Screen |
| --- | --- |
| `/` | صفحة تعريفية: هيرو، كروت KPI، رسم بياني، كروت منتجات، مميزات، أسعار |
| `/login` | تسجيل الدخول + ثلاثة حسابات تجريبية بضغطة واحدة |
| `/app` | لوحة التحكم: مبيعات اليوم، صافي الربح، أصناف ناقصة، أداء 14 يوم، آخر النشاط، أحدث الفواتير |
| `/app/products` | المنتجات مع تصنيفات وأسعار ومخزون وحد الطلب |
| `/app/inventory` | المخازن، توزيع المخزون، تحويل بين المخازن، أصناف تحت حد الطلب |
| `/app/sales` | إصدار فاتورة بيع وسجل الفواتير |
| `/app/purchases` | أوامر الشراء والموردون |
| `/app/accounts` | الخزينة: مقبوضات ومصروفات وأرصدة |
| `/app/parties` | العملاء والموردون |
| `/app/employees` | الموظفون والرواتب |
| `/app/reports` | تقارير: مبيعات يومية، أعلى الأصناف ربحًا، المخزون حسب التصنيف |
| `/app/settings` | بيانات الشركة، الضريبة، المستخدمون والصلاحيات |
| `/m/warehouse` | تطبيق أمين المخزن: مسح باركود، تحويل، جرد، استلام بضاعة |
| `/m/sales` | تطبيق مندوب المبيعات: فاتورة جديدة، إجمالي، طباعة |

## حسابات التجربة · Demo accounts

| الدور | البريد | كلمة المرور | يفتح |
| --- | --- | --- | --- |
| مدير | `admin@hesabpro.app` | `admin1234` | لوحة التحكم الكاملة `/app` |
| أمين مخزن | `staff@hesabpro.app` | `staff1234` | تطبيق المخزن `/m/warehouse` |
| تاجر / عميل | `merchant@hesabpro.app` | `merchant1234` | تطبيق المبيعات `/m/sales` |

من صفحة الدخول اضغط أي حساب لتعبئة البيانات، أو استخدم روابط الدخول السريع `/login/demo/admin` و `/login/demo/staff` و `/login/demo/merchant`.

## التشغيل · Run

يتطلب Node.js 22.5 أو أحدث (يستخدم `node:sqlite` المدمج). لا توجد أي حزم خارجية — لا `npm install`.

```bash
git clone <repo-url> hesab-pro && cd hesab-pro
npm start                 # http://localhost:3000
```

قاعدة البيانات تُنشأ وتُزرع تلقائيًا في `data/hesab.db` عند أول تشغيل.

```bash
npm run seed              # زرع البيانات يدويًا (إذا كانت القاعدة فاضية)
npm run reset             # حذف القاعدة وإعادة الزرع من جديد
PORT=4000 npm start       # منفذ مختلف
```

## المكدس · Stack

- **Node.js 22** built-in HTTP server (no Express, no framework) — server-side rendered HTML on every request.
- **SQLite** via the built-in `node:sqlite` module (`DatabaseSync`), file at `data/hesab.db`.
- **Zero runtime dependencies** — nothing to install, nothing to build, starts in milliseconds.
- Sessions: HMAC-signed cookie, passwords hashed with `scrypt` (`node:crypto`).
- Styling: one hand-written CSS file (`public/styles.css`), CSS grid/flex, RTL-first, responsive at 1080px and 760px.
- Fonts: Tajawal (Arabic + Latin) and Noto Color Emoji, self-hosted in `public/fonts`.
- Roles enforced server-side: `admin` → `/app`, `staff` → `/m/warehouse`, `merchant` → `/m/sales`.

## البنية · Project structure

```
server.js              routing, sessions, form handlers, static files
src/db.js              SQLite connection + schema
src/seed.js            demo data (products, stock, invoices, customers, suppliers, staff)
src/queries.js         dashboard/report SQL
src/auth.js            scrypt hashing + signed session cookies
src/format.js          Arabic money/date formatting
src/views/layout.js    HTML document, public nav, admin shell
src/views/landing.js   landing page
src/views/login.js     sign-in page
src/views/admin.js     dashboard + 9 admin screens
src/views/mobile.js    warehouse app + sales-rep app
public/styles.css      design system (navy #172554 / green #16a34a)
scripts/screenshot.sh  captures docs screenshots with headless Chrome
```

## البيانات · Data

الجداول: `users`, `warehouses`, `products`, `stock`, `customers`, `suppliers`, `employees`, `sales`, `sale_items`, `purchases`, `transactions`, `settings`.

البيانات التجريبية: 24 صنف، 3 مخازن، 8 عملاء، 6 موردين، 6 موظفين، ~50 فاتورة على 14 يوم (9 منها اليوم)، 6 أوامر شراء، و10 حركات خزينة. الأرقام محسوبة من القاعدة نفسها، وأصناف تحت حد الطلب = 7.

Mutations are real: issuing an invoice writes to `sales` / `sale_items`, decrements `stock`, and adds a cash receipt; warehouse transfers, goods receipts and stock counts update `stock` in place.

## ملاحظات · Notes

- بيانات العرض تجريبية، وصفحة الهبوط تنتهي بعبارة «بيانات تجريبية للعرض.».
- الدخول السريع `/login/demo/<role>` مخصص للعرض فقط؛ عطّله بـ `DISABLE_QUICK_LOGIN=1`.
- غيّر `SESSION_SECRET` في بيئة الإنتاج.
