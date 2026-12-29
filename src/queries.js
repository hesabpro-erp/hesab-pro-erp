import { all, one, run } from './db.js';
import { hashPassword } from './auth.js';

export function todayKpis() {
  const sales = one(
    `SELECT coalesce(sum(total),0) AS total, count(*) AS invoices
     FROM sales WHERE date(created_at,'localtime') = date('now','localtime')`
  );
  const profit = one(
    `SELECT coalesce(sum((si.unit_price - si.unit_cost) * si.qty),0) AS profit
     FROM sale_items si JOIN sales s ON s.id = si.sale_id
     WHERE date(s.created_at,'localtime') = date('now','localtime')`
  );
  const low = one(
    `SELECT count(*) AS n FROM (
       SELECT p.id, p.reorder_level, coalesce(sum(st.qty),0) AS qty
       FROM products p LEFT JOIN stock st ON st.product_id = p.id
       GROUP BY p.id
     ) WHERE qty <= reorder_level`
  );
  const yesterday = one(
    `SELECT coalesce(sum(total),0) AS total FROM sales
     WHERE date(created_at,'localtime') = date('now','localtime','-1 day')`
  );
  const customers = one('SELECT count(*) AS n FROM customers');
  const stockValue = one(
    `SELECT coalesce(sum(st.qty * p.cost),0) AS v FROM stock st JOIN products p ON p.id = st.product_id`
  );
  return {
    todaySales: sales.total,
    invoicesToday: sales.invoices,
    todayProfit: profit.profit,
    lowStock: low.n,
    yesterdaySales: yesterday.total,
    customers: customers.n,
    stockValue: stockValue.v,
  };
}

export function dailySeries(days = 14) {
  const rows = all(
    `SELECT date(created_at,'localtime') AS day, sum(total) AS total, count(*) AS invoices
     FROM sales
     WHERE date(created_at,'localtime') >= date('now','localtime', ?)
     GROUP BY day ORDER BY day`,
    `-${days - 1} days`
  );
  const map = new Map(rows.map((r) => [r.day, r]));
  const series = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const row = map.get(key);
    series.push({ day: d.toISOString(), total: row ? row.total : 0, invoices: row ? row.invoices : 0 });
  }
  return series;
}

export function topProducts(limit = 6) {
  return all(
    `SELECT p.id, p.name, p.name_en, p.icon, p.unit, p.category,
            coalesce(sum(si.qty),0) AS sold,
            coalesce(sum(st.qty),0) AS qty
     FROM products p
     LEFT JOIN sale_items si ON si.product_id = p.id
     LEFT JOIN stock st ON st.product_id = p.id
     GROUP BY p.id
     ORDER BY sold DESC
     LIMIT ?`,
    limit
  );
}

// what the phone in the hero shows: the products that actually earned money,
// not the same four the cards below it display
export function heroSales(limit = 4) {
  return all(
    `SELECT p.id, p.name, p.unit,
            coalesce(sum(si.qty),0) AS sold,
            coalesce(sum(si.qty * si.unit_price),0) AS revenue
     FROM products p JOIN sale_items si ON si.product_id = p.id
     WHERE p.id NOT IN (1, 2, 3, 4)
       AND p.name NOT LIKE '%بوصة%'
     GROUP BY p.id
     ORDER BY revenue DESC
     LIMIT ?`,
    limit
  );
}

export function featuredProducts(limit = 4) {
  return all(
    `SELECT p.id, p.name, p.icon, p.unit, p.category, coalesce(sum(st.qty),0) AS qty
     FROM products p LEFT JOIN stock st ON st.product_id = p.id
     WHERE p.id IN (1, 2, 3, 4)
     GROUP BY p.id
     ORDER BY p.id
     LIMIT ?`,
    limit
  );
}

export function stockByProduct() {
  return all(
    `SELECT p.id, p.sku, p.name, p.icon, p.category, p.unit, p.cost, p.price, p.reorder_level,
            coalesce(sum(st.qty),0) AS qty,
            coalesce(sum(st.qty * p.cost),0) AS value
     FROM products p LEFT JOIN stock st ON st.product_id = p.id
     GROUP BY p.id ORDER BY p.category, p.name`
  );
}

export function warehouses() {
  return all('SELECT * FROM warehouses ORDER BY id');
}

export function stockMatrix() {
  return all(
    `SELECT p.id AS product_id, p.name, p.icon, st.warehouse_id, st.qty
     FROM stock st JOIN products p ON p.id = st.product_id
     ORDER BY p.id`
  );
}

export function lowStockList(limit = 20) {
  return all(
    `SELECT p.id, p.name, p.icon, p.reorder_level, coalesce(sum(st.qty),0) AS qty
     FROM products p LEFT JOIN stock st ON st.product_id = p.id
     GROUP BY p.id
     HAVING coalesce(sum(st.qty),0) <= p.reorder_level
     ORDER BY coalesce(sum(st.qty),0) ASC LIMIT ?`,
    limit
  );
}

export function recentSales(limit = 8) {
  return all(
    `SELECT s.*, c.name AS customer, w.name AS warehouse, u.name AS seller
     FROM sales s
     JOIN customers c ON c.id = s.customer_id
     JOIN warehouses w ON w.id = s.warehouse_id
     JOIN users u ON u.id = s.user_id
     ORDER BY s.created_at DESC LIMIT ?`,
    limit
  );
}

export function salesList(limit = 60, offset = 0) {
  return all(
    `SELECT s.*, c.name AS customer, w.name AS warehouse, u.name AS seller,
            (SELECT count(*) FROM sale_items si WHERE si.sale_id = s.id) AS lines
     FROM sales s
     JOIN customers c ON c.id = s.customer_id
     JOIN warehouses w ON w.id = s.warehouse_id
     JOIN users u ON u.id = s.user_id
     ORDER BY s.created_at DESC, s.id DESC LIMIT ? OFFSET ?`,
    limit,
    offset
  );
}

export function salesCount() {
  return one('SELECT count(*) AS n FROM sales').n;
}

export function salesSummary() {
  return one(
    `SELECT count(*) AS invoices, coalesce(sum(total),0) AS total,
            coalesce(sum(paid),0) AS paid, coalesce(sum(total - paid),0) AS due
     FROM sales`
  );
}

export function activityFeed(limit = 6) {
  return all(
    `SELECT si.product_id, p.name, p.icon, sum(si.qty) AS qty, max(s.created_at) AS last_at
     FROM sale_items si
     JOIN sales s ON s.id = si.sale_id
     JOIN products p ON p.id = si.product_id
     GROUP BY si.product_id
     ORDER BY last_at DESC LIMIT ?`,
    limit
  );
}

export function purchasesList() {
  return all(
    `SELECT pu.*, s.name AS supplier, w.name AS warehouse
     FROM purchases pu JOIN suppliers s ON s.id = pu.supplier_id
     JOIN warehouses w ON w.id = pu.warehouse_id
     ORDER BY pu.created_at DESC`
  );
}

export function accountsSummary() {
  const inSum = one("SELECT coalesce(sum(amount),0) AS v FROM transactions WHERE kind = 'قبض'");
  const outSum = one("SELECT coalesce(sum(amount),0) AS v FROM transactions WHERE kind = 'صرف'");
  const due = one('SELECT coalesce(sum(balance),0) AS v FROM customers');
  const payable = one('SELECT coalesce(sum(balance),0) AS v FROM suppliers');
  return {
    received: inSum.v,
    spent: outSum.v,
    customerDue: due.v,
    supplierDue: payable.v,
    net: inSum.v - outSum.v,
  };
}

export function transactionsList(limit = 40) {
  return all('SELECT * FROM transactions ORDER BY created_at DESC LIMIT ?', limit);
}

export function customersList() {
  return all(
    `SELECT c.*, coalesce((SELECT sum(total) FROM sales s WHERE s.customer_id = c.id),0) AS bought
     FROM customers c ORDER BY c.balance DESC`
  );
}

export function suppliersList() {
  return all(
    `SELECT s.*, coalesce((SELECT sum(total) FROM purchases p WHERE p.supplier_id = s.id),0) AS supplied
     FROM suppliers s ORDER BY s.balance DESC`
  );
}

export function employeesList() {
  return all(
    `SELECT e.*, w.name AS warehouse FROM employees e
     LEFT JOIN warehouses w ON w.id = e.warehouse_id ORDER BY e.id`
  );
}

export function categoryStats() {
  return all(
    `SELECT p.category,
            count(DISTINCT p.id) AS products,
            coalesce(sum(st.qty),0) AS qty,
            coalesce(sum(st.qty * p.cost),0) AS value
     FROM products p LEFT JOIN stock st ON st.product_id = p.id
     GROUP BY p.category ORDER BY value DESC`
  );
}

export function productProfit(limit = 8) {
  return all(
    `SELECT p.name, p.icon, sum(si.qty) AS qty,
            sum(si.qty * si.unit_price) AS revenue,
            sum(si.qty * (si.unit_price - si.unit_cost)) AS profit
     FROM sale_items si JOIN products p ON p.id = si.product_id
     GROUP BY p.id ORDER BY profit DESC LIMIT ?`,
    limit
  );
}

export function settingsAll() {
  const rows = all('SELECT key, value FROM settings');
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export function warehouseTotals() {
  return all(
    `SELECT w.id, w.name, w.code, w.city, w.keeper,
            coalesce(sum(st.qty),0) AS qty,
            coalesce(sum(st.qty * p.cost),0) AS value,
            count(DISTINCT st.product_id) AS products
     FROM warehouses w
     LEFT JOIN stock st ON st.warehouse_id = w.id
     LEFT JOIN products p ON p.id = st.product_id
     GROUP BY w.id ORDER BY w.id`
  );
}

// ---------------- write side (create / delete) ----------------
export function nextProductSku() {
  const row = one("SELECT sku FROM products ORDER BY id DESC LIMIT 1");
  const n = row ? Number(String(row.sku).replace(/\D/g, '')) : 1000;
  return `SKU-${(Number.isFinite(n) ? n : 1000) + 1}`;
}

export function createProduct({ name, nameEn, category, cost, price, reorder, qty, warehouseId }) {
  const sku = nextProductSku();
  const info = run(
    `INSERT INTO products (sku, name, name_en, category, icon, unit, cost, price, reorder_level)
     VALUES (?, ?, ?, ?, '📦', 'قطعة', ?, ?, ?)`,
    sku,
    name,
    nameEn,
    category,
    cost,
    price,
    reorder
  );
  const id = Number(info.lastInsertRowid);
  run('INSERT INTO stock (product_id, warehouse_id, qty) VALUES (?, ?, ?)', id, warehouseId, qty);
  return { id, sku };
}

export function deleteProduct(id) {
  if (!one('SELECT id FROM products WHERE id = ?', id)) {
    return { ok: false, error: 'الصنف غير موجود، ربما حُذف بالفعل' };
  }
  const used = one('SELECT count(*) AS n FROM sale_items WHERE product_id = ?', id);
  if (used && used.n > 0) {
    return { ok: false, error: 'الصنف مستخدم في فواتير ولا يمكن حذفه' };
  }
  run('DELETE FROM stock WHERE product_id = ?', id);
  run('DELETE FROM products WHERE id = ?', id);
  return { ok: true };
}

export function createCustomer({ name, phone, city, kind }) {
  const info = run(
    'INSERT INTO customers (name, phone, city, kind, balance) VALUES (?, ?, ?, ?, 0)',
    name,
    phone,
    city,
    kind
  );
  return { id: Number(info.lastInsertRowid) };
}

// Deleting a sale is not deleting a row: it puts the stock back, removes the cash
// entry the sale created, and clears whatever it left on the customer's balance.
// All of it in one transaction, so a failure leaves the books as they were.
export function deleteSale(id) {
  const sale = one('SELECT * FROM sales WHERE id = ?', id);
  if (!sale) {
    return { ok: false, error: 'الفاتورة غير موجودة، ربما حُذفت بالفعل' };
  }
  const items = all('SELECT * FROM sale_items WHERE sale_id = ?', id);
  run('BEGIN');
  try {
    for (const it of items) {
      const row = one('SELECT 1 AS there FROM stock WHERE product_id = ? AND warehouse_id = ?', it.product_id, sale.warehouse_id);
      if (row) {
        run('UPDATE stock SET qty = qty + ? WHERE product_id = ? AND warehouse_id = ?', it.qty, it.product_id, sale.warehouse_id);
      } else {
        run('INSERT INTO stock (product_id, warehouse_id, qty) VALUES (?, ?, ?)', it.product_id, sale.warehouse_id, it.qty);
      }
    }
    // the cash this invoice brought in goes with it
    run('DELETE FROM transactions WHERE ref = ?', sale.invoice_no);
    // an unpaid invoice left a balance behind; take it back off
    const unpaid = Number(sale.total) - Number(sale.paid);
    if (unpaid > 0) {
      run('UPDATE customers SET balance = balance - ? WHERE id = ?', unpaid, sale.customer_id);
    }
    run('DELETE FROM sale_items WHERE sale_id = ?', id);
    run('DELETE FROM sales WHERE id = ?', id);
    run('COMMIT');
    return { ok: true, invoiceNo: sale.invoice_no, items: items.length };
  } catch (err) {
    run('ROLLBACK');
    return { ok: false, error: 'الحذف لم يكتمل، والبيانات زي ما هي' };
  }
}

// A purchase that already entered the warehouse is not a row to remove: the stock
// is in and only a return can take it out again.
export function deletePurchase(id) {
  const purchase = one('SELECT * FROM purchases WHERE id = ?', id);
  if (!purchase) {
    return { ok: false, error: 'أمر الشراء غير موجود، ربما حُذف بالفعل' };
  }
  if (purchase.status === 'مستلمة') {
    return { ok: false, error: 'أمر الشراء مستلم ودخل المخزن، اعمل مرتجع شراء بدل الحذف' };
  }
  run('BEGIN');
  try {
    run('DELETE FROM purchases WHERE id = ?', id);
    run('COMMIT');
    return { ok: true, invoiceNo: purchase.invoice_no };
  } catch (err) {
    run('ROLLBACK');
    return { ok: false, error: 'الحذف لم يكتمل، والبيانات زي ما هي' };
  }
}

export function deleteCustomer(id) {
  if (!one('SELECT id FROM customers WHERE id = ?', id)) {
    return { ok: false, error: 'العميل غير موجود، ربما حُذف بالفعل' };
  }
  const used = one('SELECT count(*) AS n FROM sales WHERE customer_id = ?', id);
  if (used && used.n > 0) {
    return { ok: false, error: 'العميل عنده فواتير ولا يمكن حذفه' };
  }
  run('DELETE FROM customers WHERE id = ?', id);
  return { ok: true };
}

export function usersList() {
  return all('SELECT id, name, email, role, job_title FROM users ORDER BY id');
}

export function adminCount() {
  return one("SELECT count(*) AS n FROM users WHERE role = 'admin'").n;
}

export function createUser({ name, email, password, role, jobTitle }) {
  const info = run(
    'INSERT INTO users (name, email, password_hash, role, job_title) VALUES (?, ?, ?, ?, ?)',
    name,
    email,
    hashPassword(password),
    role,
    jobTitle
  );
  return { id: Number(info.lastInsertRowid) };
}

export function deleteUser(id) {
  if (!one('SELECT id FROM users WHERE id = ?', id)) {
    return { ok: false, error: 'المستخدم غير موجود، ربما حُذف بالفعل' };
  }
  const signed = one('SELECT count(*) AS n FROM sales WHERE user_id = ?', id);
  if (signed && signed.n > 0) {
    return { ok: false, error: 'المستخدم سجّل فواتير، لا يمكن حذفه' };
  }
  run('DELETE FROM users WHERE id = ?', id);
  return { ok: true };
}
