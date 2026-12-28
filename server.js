import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, one, all, run, getSetting, isSeeded } from './src/db.js';
import { seed } from './src/seed.js';
import { verifyPassword, signSession, readSession } from './src/auth.js';
import * as q from './src/queries.js';
import { landingPage } from './src/views/landing.js';
import { loginPage } from './src/views/login.js';
import { doc } from './src/views/layout.js';
import * as admin from './src/views/admin.js';
import { warehousePage, salesRepPage } from './src/views/mobile.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 3000);

if (!isSeeded()) {
  seed();
  console.log('seeded demo database');
}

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
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...headers });
  res.end(html);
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
  sendHtml(res, landingPage({ kpis, series, topProducts: top }));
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

      if (pathname === '/app/products') {
        const products = q.stockByProduct();
        const categories = [...new Set(products.map((p) => p.category))];
        sendHtml(
          res,
          admin.productsPage({
            user,
            products,
            categories,
            category: url.searchParams.get('category') || 'الكل',
            flash: msg,
          })
        );
        return;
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
            flash: msg,
          })
        );
        return;
      }

      if (pathname === '/app/sales') {
        sendHtml(
          res,
          admin.salesPage({
            user,
            sales: q.salesList(40),
            summary: q.salesSummary(),
            customers: q.customersList(),
            products: q.stockByProduct(),
            warehouses: q.warehouses(),
            flash: msg,
          })
        );
        return;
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

      if (pathname === '/app/parties') {
        sendHtml(res, admin.partiesPage({ user, customers: q.customersList(), suppliers: q.suppliersList() }));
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
