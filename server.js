import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, one, all, run, getSetting, isSeeded } from './src/db.js';
import { seed } from './src/seed.js';
import { verifyPassword, signSession, readSession } from './src/auth.js';
import { LANGS, langOf, translateHtml, labelCells, moneyCells } from './src/i18n.js';
import * as q from './src/queries.js';
import { landingPage } from './src/views/landing.js';
import { loginPage } from './src/views/login.js';
import { doc } from './src/views/layout.js';
import * as admin from './src/views/admin.js';
import { money } from './src/format.js';
import { warehousePage, salesRepPage } from './src/views/mobile.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 3000);

if (!isSeeded()) {
  seed();
  console.log('seeded demo database');
}

// an install seeded before the footer was cleaned still holds the demo disclaimer
// as a setting; the footer no longer reads it, and the row goes here
run("DELETE FROM settings WHERE key = 'footer_note'");

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
};

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function currentUser(req) {
  const token = parseCookies(req.headers.cookie || '').hp_session;
  const session = readSession(token);
  if (!session) return null;
  return one('SELECT * FROM users WHERE id = ?', session.uid) || null;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) req.destroy();
    });
    req.on('end', () => resolve(new URLSearchParams(raw)));
    req.on('error', reject);
  });
}

function redirect(res, location, headers = {}) {
  res.writeHead(302, { Location: location, ...headers });
  res.end();
}

function sendHtml(res, html, status = 200, headers = {}) {
  let body = moneyCells(labelCells(html));
  if (res.lang === 'en') {
    body = translateHtml(body).replace('<html lang="ar" dir="rtl">', '<html lang="en" dir="ltr">');
  }
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...headers });
  res.end(body);
}

function serveStatic(req, res, pathname) {
  const rel = pathname.replace(/^\/+/, '');
  const file = path.join(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    return false;
  }
  const ext = path.extname(file);
  const body = fs.readFileSync(file);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'public, max-age=60',
    'Content-Length': body.length,
  });
  res.end(body);
  return true;
}

// A list page takes ?page=N, clamped into range so an out-of-range link never
// shows an empty list. Page size is the list's own, unchanged.
function pageArgs(url, limit, total) {
  const pages = Math.max(1, Math.ceil(total / limit));
  let page = Number.parseInt(url.searchParams.get('page') || '1', 10);
  if (!Number.isFinite(page) || page < 1) page = 1;
  if (page > pages) page = pages;
  return { page, pages, limit, offset: (page - 1) * limit };
}

function homeFor(user) {
  if (!user) return '/login';
  if (user.role === 'staff') return '/m/warehouse';
  if (user.role === 'merchant') return '/m/sales';
  return '/app';
}

function landing(res) {
  const kpis = q.todayKpis();
  const series = q.dailySeries(14);
  const top = q.featuredProducts(4);
  const phone = q.heroSales(4);
  sendHtml(res, landingPage({ kpis, series, topProducts: top, phoneProducts: phone }));
}

function transferStock(productId, fromId, toId, qty) {
  const from = one('SELECT qty FROM stock WHERE product_id = ? AND warehouse_id = ?', productId, fromId);
  const available = from ? from.qty : 0;
  if (available < qty) {
    return { ok: false, error: `الكمية المتاحة في المخزن المصدر ${available} فقط` };
  }
  run('UPDATE stock SET qty = qty - ? WHERE product_id = ? AND warehouse_id = ?', qty, productId, fromId);
  run(
    `INSERT INTO stock (product_id, warehouse_id, qty) VALUES (?, ?, ?)
     ON CONFLICT(product_id, warehouse_id) DO UPDATE SET qty = qty + excluded.qty`,
    productId,
    toId,
    qty
  );
  return { ok: true };
}

function createSale({ customerId, productId, qty, warehouseId, status, userId }) {
  const product = one('SELECT * FROM products WHERE id = ?', productId);
  const stockRow = one('SELECT qty FROM stock WHERE product_id = ? AND warehouse_id = ?', productId, warehouseId);
  const available = stockRow ? stockRow.qty : 0;
  if (!product) return { ok: false, error: 'الصنف غير موجود' };
  if (qty < 1) return { ok: false, error: 'الكمية غير صحيحة' };
  if (available < qty) return { ok: false, error: `الكمية المتاحة ${available} فقط` };

  const maxId = one('SELECT coalesce(max(id),0) AS m FROM sales').m;
  const invoiceNo = `INV-${2000 + maxId + 1}`;
  const total = product.price * qty;
  const paid = status === 'مدفوعة' ? total : 0;
  const now = new Date().toISOString();

  const res = run(
    `INSERT INTO sales (invoice_no, customer_id, warehouse_id, user_id, subtotal, discount, total, paid, status, channel, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, 'التطبيق', ?)`,
    invoiceNo,
    customerId,
    warehouseId,
    userId,
    total,
    total,
    paid,
    status,
    now
  );
  const saleId = Number(res.lastInsertRowid);
  run(
    'INSERT INTO sale_items (sale_id, product_id, qty, unit_price, unit_cost) VALUES (?, ?, ?, ?, ?)',
    saleId,
    productId,
    qty,
    product.price,
    product.cost
  );
  run('UPDATE stock SET qty = qty - ? WHERE product_id = ? AND warehouse_id = ?', qty, productId, warehouseId);
  if (paid > 0) {
    run(
      'INSERT INTO transactions (kind, ref, description, amount, created_at) VALUES (?, ?, ?, ?, ?)',
      'قبض',
      invoiceNo,
      `تحصيل فاتورة - ${one('SELECT name FROM customers WHERE id = ?', customerId).name}`,
      paid,
      now
    );
  }
  return { ok: true, invoiceNo, total };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);
  const msg = url.searchParams.get('msg') || '';
  const err = url.searchParams.get('err') || '';

  if (pathname.startsWith('/api/health')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, products: one('SELECT count(*) AS n FROM products').n }));
    return;
  }

  res.lang = langOf(req);

  if (pathname.startsWith('/lang/')) {
    const code = pathname.slice(6);
    if (LANGS.includes(code)) {
      let back = '/';
      try { if (req.headers.referer) { const u = new URL(req.headers.referer); back = u.pathname + u.search; } } catch {}
      redirect(res, back, { 'Set-Cookie': `lang=${code}; Path=/; Max-Age=31536000; SameSite=Lax` });
      return;
    }
  }

  if (serveStatic(req, res, pathname)) return;

  const user = currentUser(req);

  try {
    if (pathname === '/' && req.method === 'GET') {
      landing(res);
      return;
    }

    if (pathname === '/login' && req.method === 'GET') {
      if (user) return redirect(res, homeFor(user));
      sendHtml(res, loginPage({ kpis: q.todayKpis(), next: url.searchParams.get('next') || '' }));
      return;
    }

    if (pathname === '/login' && req.method === 'POST') {
      const body = await readBody(req);
      const email = String(body.get('email') || '').trim().toLowerCase();
      const password = String(body.get('password') || '');
      const found = one('SELECT * FROM users WHERE lower(email) = ?', email);
      if (!found || !verifyPassword(password, found.password_hash)) {
        sendHtml(
          res,
          loginPage({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة', kpis: q.todayKpis() }),
          401
        );
        return;
      }
      const token = signSession({ uid: found.id, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 });
      const target = body.get('next') || homeFor(found);
      redirect(res, target, {
        'Set-Cookie': `hp_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`,
      });
      return;
    }

    if (pathname.startsWith('/login/demo/') && req.method === 'GET') {
      if (process.env.DISABLE_QUICK_LOGIN === '1') return redirect(res, '/login');
      const role = pathname.split('/').pop();
      const target = one('SELECT * FROM users WHERE role = ?', role);
      if (!target) return redirect(res, '/login');
      const token = signSession({ uid: target.id, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 });
      redirect(res, homeFor(target), {
        'Set-Cookie': `hp_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`,
      });
      return;
    }

    if (pathname === '/logout') {
      redirect(res, '/', { 'Set-Cookie': 'hp_session=; Path=/; HttpOnly; Max-Age=0' });
      return;
    }

    // ---------------- Admin area ----------------
    if (pathname.startsWith('/app')) {
      if (!user) return redirect(res, `/login?next=${encodeURIComponent(pathname)}`);
      if (user.role !== 'admin') return redirect(res, homeFor(user));

      if (pathname === '/app') {
        sendHtml(
          res,
          admin.dashboardPage({
            user,
            kpis: q.todayKpis(),
            series: q.dailySeries(14),
            activity: q.activityFeed(5),
            lowStock: q.lowStockList(6),
            recent: q.recentSales(6),
            flash: msg,
          })
        );
        return;
      }

      if (pathname === '/app/products' && req.method === 'GET') {
        const products = q.stockByProduct();
        const categories = [...new Set(products.map((p) => p.category))];
        sendHtml(
          res,
          admin.productsPage({
            user,
            products,
            categories,
            warehouses: q.warehouses(),
            category: url.searchParams.get('category') || 'الكل',
            page: Number(url.searchParams.get('page') || '1'),
            lang: res.lang,
            flash: msg,
            error: err,
            form: {
              name: url.searchParams.get('name') || '',
              name_en: url.searchParams.get('name_en') || '',
              category: url.searchParams.get('category') || '',
              cost: url.searchParams.get('cost') || '',
              price: url.searchParams.get('price') || '',
              reorder: url.searchParams.get('reorder') || '',
              qty: url.searchParams.get('qty') || '',
            },
          })
        );
        return;
      }

      if (pathname === '/app/products/delete') {
        if (req.method === 'GET') {
          const id = Number(url.searchParams.get('id'));
          const p = one('SELECT * FROM products WHERE id = ?', id);
          if (!p) {
            return redirect(res, `/app/products?err=${encodeURIComponent('الصنف غير موجود، ربما حُذف بالفعل')}`);
          }
          const stock = one('SELECT coalesce(sum(qty),0) AS n FROM stock WHERE product_id = ?', id);
          const sold = one('SELECT count(*) AS n FROM sale_items WHERE product_id = ?', id);
          sendHtml(
            res,
            admin.confirmDeletePage({
              user,
              title: 'حذف صنف',
              name: p.name,
              id,
              detail: [p.sku, p.category, `${stock ? stock.n : 0} في المخزن`],
              consequences: [
                'هيتشال الصنف ورصيده من كل المخازن.',
                'مش هينفع الحذف لو الصنف مسجّل في فواتير، وهيظهر لك السبب.',
                'الحذف مفيش رجوع فيه.',
              ],
              action: '/app/products/delete',
              cancel: '/app/products',
            })
          );
          return;
        }
        const body = await readBody(req);
        const out = q.deleteProduct(Number(body.get('id')));
        if (!out.ok) return redirect(res, `/app/products?err=${encodeURIComponent(out.error)}`);
        return redirect(res, `/app/products?msg=${encodeURIComponent('تم حذف الصنف')}`);
      }

      if (pathname === '/app/products' && req.method === 'POST') {
        const body = await readBody(req);
        const action = String(body.get('action') || 'create');
        if (action === 'delete') {
          const out = q.deleteProduct(Number(body.get('id')));
          if (!out.ok) return redirect(res, `/app/products?err=${encodeURIComponent(out.error)}`);
          return redirect(res, `/app/products?msg=${encodeURIComponent('تم حذف الصنف')}`);
        }
        const name = String(body.get('name') || '').trim();
        const nameEn = String(body.get('name_en') || '').trim() || name;
        const category = String(body.get('category') || '').trim();
        if (!name || !category) {
          const keep = new URLSearchParams({
            err: 'اكمل بيانات الصنف',
            name: String(body.get('name') || ''),
            name_en: String(body.get('name_en') || ''),
            category: String(body.get('category') || ''),
            cost: String(body.get('cost') || ''),
            price: String(body.get('price') || ''),
            reorder: String(body.get('reorder') || ''),
            qty: String(body.get('qty') || ''),
          });
          return redirect(res, `/app/products?${keep.toString()}`);
        }
        const out = q.createProduct({
          name,
          nameEn,
          category,
          cost: Number(body.get('cost') || 0),
          price: Number(body.get('price') || 0),
          reorder: Number(body.get('reorder') || 0),
          qty: Number(body.get('qty') || 0),
          warehouseId: Number(body.get('warehouse_id') || 1),
        });
        return redirect(res, `/app/products?msg=${encodeURIComponent(`تمت إضافة الصنف ${out.sku}`)}`);
      }

      if (pathname === '/app/inventory') {
        const matrixRows = q.stockMatrix();
        const byProduct = new Map();
        for (const row of matrixRows) {
          if (!byProduct.has(row.product_id)) {
            byProduct.set(row.product_id, {
              product_id: row.product_id,
              name: row.name,
              icon: row.icon,
              byWh: {},
              total: 0,
            });
          }
          const entry = byProduct.get(row.product_id);
          entry.byWh[row.warehouse_id] = row.qty;
          entry.total += row.qty;
        }
        sendHtml(
          res,
          admin.inventoryPage({
            user,
            totals: q.warehouseTotals(),
            lowStock: q.lowStockList(10),
            matrix: [...byProduct.values()],
            warehouses: q.warehouses(),
            products: q.stockByProduct(),
            page: Number(url.searchParams.get('page') || '1'),
            lang: res.lang,
            flash: msg,
          })
        );
        return;
      }

      if (pathname === '/app/sales') {
        const salesTotal = q.salesCount();
        const pgSales = pageArgs(url, 40, salesTotal);
        sendHtml(
          res,
          admin.salesPage({
            user,
            sales: q.salesList(40, pgSales.offset),
            total: salesTotal,
            page: pgSales.page,
            pages: pgSales.pages,
            lang: res.lang,
            summary: q.salesSummary(),
            customers: q.customersList(),
            products: q.stockByProduct(),
            warehouses: q.warehouses(),
            flash: msg,
          })
        );
        return;
      }

      if (pathname === '/app/sales/delete') {
        if (req.method === 'GET') {
          const id = Number(url.searchParams.get('id'));
          const sale = one('SELECT * FROM sales WHERE id = ?', id);
          if (!sale) {
            return redirect(res, `/app/sales?err=${encodeURIComponent('الفاتورة غير موجودة، ربما حُذفت بالفعل')}`);
          }
          const lines = one('SELECT count(*) AS n FROM sale_items WHERE sale_id = ?', id);
          const customer = one('SELECT name FROM customers WHERE id = ?', sale.customer_id);
          sendHtml(
            res,
            admin.confirmDeletePage({
              user,
              title: 'حذف فاتورة',
              name: sale.invoice_no,
              id,
              detail: [customer ? customer.name : '', sale.status, `${lines ? lines.n : 0} سطر`],
              consequences: [
                'الكميات هترجع للمخزن اللي خرجت منه.',
                sale.paid > 0 ? 'قيد القبض اللي الفاتورة عملته هيتشال من الخزينة.' : 'الفاتورة آجلة، فمفيش قيد خزينة عليها.',
                'الحذف مفيش رجوع فيه.',
              ],
              action: '/app/sales/delete',
              cancel: '/app/sales',
            })
          );
          return;
        }
        const body = await readBody(req);
        const out = q.deleteSale(Number(body.get('id')));
        if (!out.ok) return redirect(res, `/app/sales?err=${encodeURIComponent(out.error)}`);
        return redirect(res, `/app/sales?msg=${encodeURIComponent(`تم حذف الفاتورة ${out.invoiceNo} ورجّعنا الكميات للمخزن`)}`);
      }

      if (pathname === '/app/purchases/delete') {
        if (req.method === 'GET') {
          const id = Number(url.searchParams.get('id'));
          const purchase = one('SELECT * FROM purchases WHERE id = ?', id);
          if (!purchase) {
            return redirect(res, `/app/purchases?err=${encodeURIComponent('أمر الشراء غير موجود، ربما حُذف بالفعل')}`);
          }
          sendHtml(
            res,
            admin.confirmDeletePage({
              user,
              title: 'حذف أمر شراء',
              name: purchase.invoice_no,
              id,
              detail: [purchase.status, money(purchase.total)],
              consequences: [
                purchase.status === 'مستلمة'
                  ? 'الأمر مستلم ودخل المخزن، فالحذف مش هينفع، والحل مرتجع شراء.'
                  : 'الأمر لسه ما دخلش المخزن، فحذفه مش هيأثر على الكميات.',
                'الحذف مفيش رجوع فيه.',
              ],
              action: '/app/purchases/delete',
              cancel: '/app/purchases',
            })
          );
          return;
        }
        const body = await readBody(req);
        const out = q.deletePurchase(Number(body.get('id')));
        if (!out.ok) return redirect(res, `/app/purchases?err=${encodeURIComponent(out.error)}`);
        return redirect(res, `/app/purchases?msg=${encodeURIComponent(`تم حذف أمر الشراء ${out.invoiceNo}`)}`);
      }

      if (pathname === '/app/sales/new' && req.method === 'POST') {
        const body = await readBody(req);
        const result = createSale({
          customerId: Number(body.get('customer_id')),
          productId: Number(body.get('product_id')),
          qty: Number(body.get('qty')),
          warehouseId: 3,
          status: body.get('status') === 'آجلة' ? 'آجلة' : 'مدفوعة',
          userId: user.id,
        });
        redirect(
          res,
          result.ok
            ? `/app/sales?msg=${encodeURIComponent(`تم إصدار الفاتورة ${result.invoiceNo} بإجمالي ${result.total}`)}`
            : `/app/sales?err=${encodeURIComponent(result.error)}`
        );
        return;
      }

      if (pathname === '/app/inventory/transfer' && req.method === 'POST') {
        const body = await readBody(req);
        const fromId = Number(body.get('from_id'));
        const toId = Number(body.get('to_id'));
        const result =
          fromId === toId
            ? { ok: false, error: 'اختر مخزنين مختلفين' }
            : transferStock(Number(body.get('product_id')), fromId, toId, Number(body.get('qty')));
        redirect(
          res,
          result.ok
            ? `/app/inventory?msg=${encodeURIComponent('تم تنفيذ التحويل بنجاح')}`
            : `/app/inventory?err=${encodeURIComponent(result.error)}`
        );
        return;
      }

      if (pathname === '/app/purchases') {
        sendHtml(res, admin.purchasesPage({ user, purchases: q.purchasesList() }));
        return;
      }

      if (pathname === '/app/accounts/delete') {
        const id = Number(url.searchParams.get('id'));
        const tx = one('SELECT * FROM transactions WHERE id = ?', id);
        if (!tx) {
          return redirect(res, `/app/accounts?err=${encodeURIComponent('الحركة غير موجودة، ربما حُذفت بالفعل')}`);
        }
        const sale = one('SELECT id FROM sales WHERE invoice_no = ?', tx.ref);
        const where = sale ? `الفاتورة ${tx.ref}` : `المستند ${tx.ref}`;
        return redirect(
          res,
          `/app/accounts?err=${encodeURIComponent(`الحركة دي ناتجة عن ${where}، فمش بتتحذف لوحدها. احذف ${where} وهي تتشال معاها`)}`
        );
      }

      if (pathname === '/app/accounts') {
        sendHtml(
          res,
          admin.accountsPage({
            user,
            summary: q.accountsSummary(),
            transactions: q.transactionsList(14),
          })
        );
        return;
      }

      if (pathname === '/app/parties/delete') {
        if (req.method === 'GET') {
          const id = Number(url.searchParams.get('id'));
          const c = one('SELECT * FROM customers WHERE id = ?', id);
          if (!c) {
            return redirect(res, `/app/parties?err=${encodeURIComponent('العميل غير موجود، ربما حُذف بالفعل')}`);
          }
          const invoices = one('SELECT count(*) AS n FROM sales WHERE customer_id = ?', id);
          sendHtml(
            res,
            admin.confirmDeletePage({
              user,
              title: 'حذف عميل',
              name: c.name,
              id,
              detail: [c.phone, c.city, c.kind],
              consequences: [
                'رصيد العميل وحسابه هيتشالوا معاه.',
                'مش هينفع الحذف لو العميل عليه فواتير، وهيظهر لك السبب.',
                'الحذف مفيش رجوع فيه.',
              ],
              action: '/app/parties/delete',
              cancel: '/app/parties',
            })
          );
          return;
        }
        const body = await readBody(req);
        const out = q.deleteCustomer(Number(body.get('id')));
        if (!out.ok) return redirect(res, `/app/parties?err=${encodeURIComponent(out.error)}`);
        return redirect(res, `/app/parties?msg=${encodeURIComponent('تم حذف العميل')}`);
      }

      if (pathname === '/app/parties' && req.method === 'GET') {
        sendHtml(res, admin.partiesPage({ user, customers: q.customersList(), suppliers: q.suppliersList(), flash: msg, error: err, page: Number(url.searchParams.get('page') || '1'), lang: res.lang }));
        return;
      }

      if (pathname === '/app/parties' && req.method === 'POST') {
        const body = await readBody(req);
        const action = String(body.get('action') || 'create');
        if (action === 'delete') {
          const out = q.deleteCustomer(Number(body.get('id')));
          if (!out.ok) return redirect(res, `/app/parties?err=${encodeURIComponent(out.error)}`);
          return redirect(res, `/app/parties?msg=${encodeURIComponent('تم حذف العميل')}`);
        }
        const name = String(body.get('name') || '').trim();
        const phone = String(body.get('phone') || '').trim();
        const city = String(body.get('city') || '').trim();
        const kind = String(body.get('kind') || 'محل').trim();
        if (!name || !phone || !city) {
          return redirect(res, `/app/parties?err=${encodeURIComponent('اكمل بيانات العميل')}`);
        }
        q.createCustomer({ name, phone, city, kind });
        return redirect(res, `/app/parties?msg=${encodeURIComponent(`تمت إضافة العميل ${name}`)}`);
      }

      if (pathname === '/app/admin/delete') {
        if (req.method === 'GET') {
          const id = Number(url.searchParams.get('id'));
          const target = one('SELECT * FROM users WHERE id = ?', id);
          if (!target) {
            return redirect(res, `/app/admin?err=${encodeURIComponent('المستخدم غير موجود، ربما حُذف بالفعل')}`);
          }
          const signed = one('SELECT count(*) AS n FROM sales WHERE user_id = ?', id);
          sendHtml(
            res,
            admin.confirmDeletePage({
              user,
              title: 'حذف مستخدم',
              name: target.name,
              id,
              detail: [target.email, target.role === 'admin' ? 'مدير' : target.role === 'staff' ? 'موظف' : 'تاجر', target.job_title],
              consequences: [
                'الحساب هيتشال ومش هيقدر يدخل تاني.',
                'مش هينفع الحذف لو المستخدم سجّل فواتير، وهيظهر لك السبب.',
                'مش هينفع تحذف حسابك انت، ولا آخر مدير في النظام.',
              ],
              action: '/app/admin/delete',
              cancel: '/app/admin',
            })
          );
          return;
        }
        const body = await readBody(req);
        const id = Number(body.get('id'));
        if (id === user.id) {
          return redirect(res, `/app/admin?err=${encodeURIComponent('لا يمكنك حذف حسابك')}`);
        }
        const target = one('SELECT * FROM users WHERE id = ?', id);
        if (target && target.role === 'admin' && q.adminCount() <= 1) {
          return redirect(res, `/app/admin?err=${encodeURIComponent('لا يمكن حذف آخر مدير في النظام')}`);
        }
        const removed = q.deleteUser(id);
        if (!removed.ok) return redirect(res, `/app/admin?err=${encodeURIComponent(removed.error)}`);
        return redirect(res, `/app/admin?msg=${encodeURIComponent('تم حذف المستخدم')}`);
      }

      if (pathname === '/app/admin') {
        if (req.method === 'POST') {
          const body = await readBody(req);
          const action = String(body.get('action') || 'create');
          if (action === 'delete') {
            const id = Number(body.get('id'));
            if (id === user.id) {
              return redirect(res, `/app/admin?err=${encodeURIComponent('لا يمكنك حذف حسابك')}`);
            }
            const target = one('SELECT * FROM users WHERE id = ?', id);
            if (target && target.role === 'admin' && q.adminCount() <= 1) {
              return redirect(res, `/app/admin?err=${encodeURIComponent('لا يمكن حذف آخر مدير في النظام')}`);
            }
            const removed = q.deleteUser(id);
            if (!removed.ok) {
              return redirect(res, `/app/admin?err=${encodeURIComponent(removed.error)}`);
            }
            return redirect(res, `/app/admin?msg=${encodeURIComponent('تم حذف المستخدم')}`);
          }
          const name = String(body.get('name') || '').trim();
          const email = String(body.get('email') || '').trim().toLowerCase();
          const password = String(body.get('password') || '');
          const role = String(body.get('role') || 'staff');
          const jobTitle = String(body.get('job_title') || '').trim();
          if (!name || !email || password.length < 8) {
            return redirect(res, `/app/admin?err=${encodeURIComponent('اكمل البيانات وكلمة المرور 8 حروف على الأقل')}`);
          }
          if (one('SELECT id FROM users WHERE lower(email) = ?', email)) {
            return redirect(res, `/app/admin?err=${encodeURIComponent('البريد مستخدم بالفعل')}`);
          }
          q.createUser({ name, email, password, role, jobTitle: jobTitle || 'موظف' });
          return redirect(res, `/app/admin?msg=${encodeURIComponent(`تمت إضافة ${name}`)}`);
        }
        sendHtml(
          res,
          admin.usersPage({
            user,
            users: q.usersList(),
            admins: q.adminCount(),
            alerts: q.lowStockList(1000).length,
            flash: msg,
            error: err,
          })
        );
        return;
      }

      if (pathname === '/app/employees') {
        sendHtml(res, admin.employeesPage({ user, employees: q.employeesList() }));
        return;
      }

      if (pathname === '/app/reports') {
        sendHtml(
          res,
          admin.reportsPage({
            user,
            series: q.dailySeries(14),
            profitRows: q.productProfit(8),
            categories: q.categoryStats(),
            kpis: q.todayKpis(),
          })
        );
        return;
      }

      if (pathname === '/app/settings' && req.method === 'GET') {
        sendHtml(res, admin.settingsPage({ user, settings: q.settingsAll(), flash: msg }));
        return;
      }

      if (pathname === '/app/settings' && req.method === 'POST') {
        const body = await readBody(req);
        for (const key of ['company_name', 'phone', 'address', 'tax_no', 'currency', 'tax_rate']) {
          const value = String(body.get(key) || '').trim();
          if (value) {
            run(
              'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
              key,
              value
            );
          }
        }
        redirect(res, `/app/settings?msg=${encodeURIComponent('تم حفظ الإعدادات')}`);
        return;
      }

      sendHtml(res, doc({ title: 'غير موجود', body: '<p style="padding:40px">الصفحة غير موجودة</p>' }), 404);
      return;
    }

    // ---------------- Mobile apps ----------------
    if (pathname === '/m/warehouse') {
      if (!user) return redirect(res, '/login?next=/m/warehouse');
      if (!['admin', 'staff'].includes(user.role)) return redirect(res, homeFor(user));

      if (pathname === '/m/warehouse/transfer' && req.method === 'POST') {
        const body = await readBody(req);
        const fromId = Number(body.get('from_id'));
        const toId = Number(body.get('to_id'));
        const result =
          fromId === toId
            ? { ok: false, error: 'اختر مخزنين مختلفين' }
            : transferStock(Number(body.get('product_id')), fromId, toId, Number(body.get('qty')));
        redirect(
          res,
          result.ok
            ? `/m/warehouse?msg=${encodeURIComponent('تم التحويل بين المخازن')}`
            : `/m/warehouse?act=transfer&err=${encodeURIComponent(result.error)}`
        );
        return;
      }

      if (pathname === '/m/warehouse/receive' && req.method === 'POST') {
        const body = await readBody(req);
        const productId = Number(body.get('product_id'));
        const warehouseId = Number(body.get('warehouse_id'));
        const qty = Number(body.get('qty'));
        run(
          `INSERT INTO stock (product_id, warehouse_id, qty) VALUES (?, ?, ?)
           ON CONFLICT(product_id, warehouse_id) DO UPDATE SET qty = qty + excluded.qty`,
          productId,
          warehouseId,
          qty
        );
        redirect(res, `/m/warehouse?msg=${encodeURIComponent(`تم استلام ${qty} قطعة`)}`);
        return;
      }

      if (pathname === '/m/warehouse/count' && req.method === 'POST') {
        const body = await readBody(req);
        run(
          `INSERT INTO stock (product_id, warehouse_id, qty) VALUES (?, ?, ?)
           ON CONFLICT(product_id, warehouse_id) DO UPDATE SET qty = excluded.qty`,
          Number(body.get('product_id')),
          Number(body.get('warehouse_id')),
          Number(body.get('qty'))
        );
        redirect(res, `/m/warehouse?act=count&msg=${encodeURIComponent('تم تحديث الجرد')}`);
        return;
      }

      if (pathname === '/m/warehouse/scan' && req.method === 'POST') {
        const body = await readBody(req);
        const sku = String(body.get('sku') || '').trim().toUpperCase();
        const product = one('SELECT * FROM products WHERE upper(sku) = ?', sku);
        if (!product) {
          redirect(res, `/m/warehouse?act=scan&err=${encodeURIComponent('لا يوجد صنف بهذا الكود')}`);
          return;
        }
        const totalQty = one('SELECT coalesce(sum(qty),0) AS n FROM stock WHERE product_id = ?', product.id).n;
        redirect(
          res,
          `/m/warehouse?msg=${encodeURIComponent(`${product.name} — المتاح ${totalQty} ${product.unit}`)}`
        );
        return;
      }

      const lastSale = one(
        'SELECT s.*, w.name AS warehouse FROM sales s JOIN warehouses w ON w.id = s.warehouse_id ORDER BY s.created_at DESC LIMIT 1'
      );
      sendHtml(
        res,
        warehousePage({
          user,
          lowStock: q.lowStockList(8),
          warehouses: q.warehouses(),
          products: q.stockByProduct(),
          lastInvoice: lastSale,
          act: url.searchParams.get('act') || '',
          flash: msg,
          error: err,
        })
      );
      return;
    }

    if (pathname === '/m/sales') {
      if (!user) return redirect(res, '/login?next=/m/sales');
      if (!['admin', 'merchant'].includes(user.role)) return redirect(res, homeFor(user));

      if (pathname === '/m/sales/new' && req.method === 'POST') {
        const body = await readBody(req);
        const result = createSale({
          customerId: Number(body.get('customer_id')),
          productId: Number(body.get('product_id')),
          qty: Number(body.get('qty')),
          warehouseId: Number(body.get('warehouse_id') || 3),
          status: 'مدفوعة',
          userId: user.id,
        });
        redirect(
          res,
          result.ok
            ? `/m/sales?msg=${encodeURIComponent(`تم إصدار ${result.invoiceNo} بإجمالي ${result.total}`)}`
            : `/m/sales?act=new&err=${encodeURIComponent(result.error)}`
        );
        return;
      }

      const lastSale = one(
        `SELECT s.*, c.name AS customer FROM sales s JOIN customers c ON c.id = s.customer_id
         ORDER BY s.created_at DESC LIMIT 1`
      );
      const lines = lastSale
        ? one('SELECT count(*) AS n FROM sale_items WHERE sale_id = ?', lastSale.id).n
        : 0;
      sendHtml(
        res,
        salesRepPage({
          user,
          customerName: lastSale ? lastSale.customer : 'محل السلام',
          lines,
          total: lastSale ? lastSale.total : 0,
          products: q.stockByProduct(),
          customers: q.customersList(),
          warehouses: q.warehouses(),
          act: url.searchParams.get('act') || '',
          flash: msg,
          error: err,
          lastInvoice: lastSale ? lastSale.invoice_no : '',
        })
      );
      return;
    }

    sendHtml(
      res,
      doc({
        title: 'غير موجود · Hesab Pro ERP',
        body: `<div style="min-height:100vh;display:grid;place-items:center;text-align:center;padding:30px">
          <div><h1 style="font-size:34px">404</h1><p style="color:#6b7a90;margin:8px 0 18px">الصفحة غير موجودة</p>
          <a class="btn" href="/">الرئيسية</a></div></div>`,
      }),
      404
    );
  } catch (error) {
    console.error(error);
    sendHtml(
      res,
      doc({
        title: 'خطأ',
        body: `<div style="padding:40px"><h1>حدث خطأ</h1><p style="color:#6b7a90">${String(error.message)}</p><a class="btn" href="/">الرئيسية</a></div>`,
      }),
      500
    );
  }
});

server.listen(PORT, () => {
  console.log(`Hesab Pro ERP running on http://localhost:${PORT}`);
});
