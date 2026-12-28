import { db, one, run, isSeeded } from './db.js';
import { hashPassword } from './auth.js';

// Deterministic pseudo-random so the demo data is identical on every fresh seed.
function lcg(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

const USERS = [
  {
    name: 'محمد رجب',
    email: 'admin@hesabpro.app',
    password: 'admin1234',
    role: 'admin',
    job_title: 'المدير العام',
  },
  {
    name: 'أحمد سامي',
    email: 'staff@hesabpro.app',
    password: 'staff1234',
    role: 'staff',
    job_title: 'أمين المخزن',
  },
  {
    name: 'محل السلام',
    email: 'merchant@hesabpro.app',
    password: 'merchant1234',
    role: 'merchant',
    job_title: 'تاجر / عميل',
  },
];

const WAREHOUSES = [
  { name: 'المخزن الرئيسي', code: 'WH-MAIN', city: 'أسيوط', keeper: 'أحمد سامي' },
  { name: 'مخزن فرع المنيا', code: 'WH-MIN', city: 'المنيا', keeper: 'حسن عبد الله' },
  { name: 'مخزن التجزئة', code: 'WH-RET', city: 'أسيوط', keeper: 'كريم مصطفى' },
];

// name, name_en, category, icon, cost, price, total qty, reorder level
const PRODUCTS = [
  ['شاشة موبايل 6.7 بوصة', 'Mobile Screen 6.7"', 'موبايلات', '📱', 3300, 4200, 42, 10],
  ['لابتوب كور i5', 'Core i5 Laptop', 'كمبيوتر', '💻', 15800, 18500, 9, 12],
  ['سماعة رأس ستيريو', 'Stereo Headset', 'ملحقات', '🎧', 430, 650, 130, 20],
  ['طابعة فواتير حرارية', 'Thermal Receipt Printer', 'طباعة', '🖨️', 2600, 3400, 5, 8],
  ['راوتر واي فاي 6', 'WiFi 6 Router', 'شبكات', '📶', 780, 1100, 24, 15],
  ['ماوس لاسلكي', 'Wireless Mouse', 'ملحقات', '🖱️', 150, 240, 210, 30],
  ['كيبورد عربي إنجليزي', 'AR/EN Keyboard', 'ملحقات', '⌨️', 250, 380, 86, 20],
  ['هارد ديسك داخلي 1TB', 'Internal HDD 1TB', 'كمبيوتر', '💾', 1450, 1900, 14, 6],
  ['شاحن سريع 25 وات', 'Fast Charger 25W', 'ملحقات', '🔌', 190, 320, 320, 40],
  ['كابل USB-C', 'USB-C Cable', 'ملحقات', '🔗', 45, 90, 540, 50],
  ['كارت شاشة 8 جيجا', 'Graphics Card 8GB', 'كمبيوتر', '🎮', 6400, 7600, 4, 6],
  ['شاشة 24 بوصة', 'Monitor 24"', 'كمبيوتر', '🖥️', 4600, 5400, 18, 8],
  ['طابعة ليزر أبيض وأسود', 'Mono Laser Printer', 'طباعة', '🖨️', 5900, 6800, 3, 5],
  ['جهاز UPS 1200VA', 'UPS 1200VA', 'شبكات', '🔋', 1800, 2300, 7, 9],
  ['هارد SSD 512 جيجا', 'SSD 512GB', 'كمبيوتر', '💽', 1650, 2100, 26, 10],
  ['سماعة بلوتوث', 'Bluetooth Earbuds', 'ملحقات', '🎵', 700, 950, 48, 15],
  ['ماوس باد كبير', 'Large Mouse Pad', 'ملحقات', '🟦', 60, 120, 95, 25],
  ['حبر طابعة أصلي', 'Original Ink Cartridge', 'طباعة', '🖨️', 340, 480, 12, 18],
  ['كاميرا ويب HD', 'HD Webcam', 'ملحقات', '📷', 1050, 1350, 22, 8],
  ['كيبورد ميكانيكي', 'Mechanical Keyboard', 'ملحقات', '⌨️', 950, 1250, 11, 6],
  ['هارد خارجي 1TB', 'External HDD 1TB', 'كمبيوتر', '💾', 1250, 1600, 16, 8],
  ['مكبر صوت محمول', 'Portable Speaker', 'ملحقات', '🔊', 560, 780, 33, 12],
  ['شاشة 27 بوصة', 'Monitor 27"', 'كمبيوتر', '🖥️', 7600, 8900, 6, 10],
  ['دوكينج ستেশন', 'Docking Station', 'كمبيوتر', '🔌', 2500, 3100, 9, 5],
];

const CUSTOMERS = [
  ['محل السلام', '01001234567', 'أسيوط', 'محل', 12500],
  ['مؤسسة النور للتجارة', '01112345678', 'أسيوط', 'شركة', 34800],
  ['شركة الدلتا للتوريدات', '01223456789', 'المنيا', 'شركة', 0],
  ['مركز الأمل للكمبيوتر', '01034567890', 'سوهاج', 'محل', 6400],
  ['أسواق المدينة', '01145678901', 'أسيوط', 'سلسلة', 18750],
  ['مكتبة الفرقان', '01256789012', 'أبنوب', 'محل', 2300],
  ['مصنع الرواد للأثاث', '01067890123', 'أسيوط', 'مصنع', 9800],
  ['محل أبو يوسف', '01178901234', 'ديروط', 'محل', 0],
];

const SUPPLIERS = [
  ['شركة تكنو مصر', '0223456789', 'القاهرة', 'أجهزة كمبيوتر', 42500],
  ['مصنع الرواد للإلكترونيات', '0234567890', 'الإسكندرية', 'ملحقات', 18300],
  ['الوكيل الدولي للطابعات', '0245678901', 'القاهرة', 'طابعات وأحبار', 9700],
  ['توريدات الشرق', '0882345678', 'أسيوط', 'شبكات', 5200],
  ['النيل للمستلزمات', '0883456789', 'المنيا', 'مستلزمات تشغيل', 0],
  ['المصرية لقطع الغيار', '0226789012', 'القاهرة', 'قطع غيار', 12600],
];

const EMPLOYEES = [
  ['أحمد سامي', 'أمين مخزن', '01001112233', 1, 8500, '2023-03-12', 1],
  ['منى عادل', 'مندوب مبيعات', '01112223344', 1, 9200, '2024-01-08', 1],
  ['خالد فتحي', 'محاسب', '01223334455', 1, 11000, '2022-09-01', 1],
  ['سارة حسن', 'كاشير', '01034445566', 3, 7200, '2025-02-17', 1],
  ['حسن عبد الله', 'أمين مخزن', '01145556677', 2, 8000, '2023-11-05', 1],
  ['كريم مصطفى', 'أمين مخزن', '01256667788', 3, 7800, '2025-06-21', 1],
];

const SETTINGS = {
  company_name: 'شركة النيل للتجارة والتوزيع',
  brand_name: 'Hesab Pro ERP',
  phone: '088 234 5678',
  address: 'أسيوط - شارع الجمهورية - برج النيل - الدور الثالث',
  tax_no: '312-845-996',
  currency: 'ج',
  tax_rate: '14',
  invoice_prefix: 'INV',
  footer_note: 'بيانات تجريبية للعرض.',
};

function invoiceNo(n) {
  return `INV-${String(2000 + n)}`;
}

function seededSales(rand, productIds) {
  // Today: a fixed, realistic basket that matches the dashboard story.
  const today = [
    { customer: 1, items: [[2, 1], [6, 1], [10, 2]], status: 'مدفوعة' },
    { customer: 2, items: [[1, 2]], status: 'مدفوعة' },
    { customer: 4, items: [[12, 1], [7, 1]], status: 'آجلة' },
    { customer: 5, items: [[4, 1], [18, 2]], status: 'مدفوعة' },
    { customer: 6, items: [[3, 3]], status: 'مدفوعة' },
    { customer: 3, items: [[5, 2], [9, 1]], status: 'مدفوعة' },
    { customer: 7, items: [[15, 1], [10, 2]], status: 'آجلة' },
    { customer: 8, items: [[14, 1]], status: 'مدفوعة' },
    { customer: 1, items: [[8, 1]], status: 'مدفوعة' },
  ];

  const plan = [];
  for (let d = 13; d >= 1; d -= 1) {
    const count = 4 + Math.floor(rand() * 5);
    const dayItems = [];
    for (let i = 0; i < count; i += 1) {
      const lines = 1 + Math.floor(rand() * 2);
      const items = [];
      for (let l = 0; l < lines; l += 1) {
        const pid = productIds[Math.floor(rand() * productIds.length)];
        const qty = 1 + Math.floor(rand() * 3);
        items.push([pid, qty]);
      }
      dayItems.push({
        customer: 1 + Math.floor(rand() * 8),
        items,
        status: rand() > 0.25 ? 'مدفوعة' : 'آجلة',
        day: d,
      });
    }
    plan.push(...dayItems);
  }

  for (const s of today) plan.push({ ...s, day: 0 });
  return plan;
}

export function seed({ force = false } = {}) {
  if (isSeeded() && !force) return { seeded: false };

  db.exec('BEGIN');
  try {
    for (const table of [
      'sale_items', 'sales', 'purchases', 'transactions', 'stock',
      'employees', 'suppliers', 'customers', 'products', 'warehouses', 'users', 'settings',
    ]) {
      db.exec(`DELETE FROM ${table};`);
    }

    const insertUser = db.prepare(
      'INSERT INTO users (id, name, email, password_hash, role, job_title) VALUES (?, ?, ?, ?, ?, ?)'
    );
    USERS.forEach((u, i) => {
      insertUser.run(i + 1, u.name, u.email, hashPassword(u.password), u.role, u.job_title);
    });

    const insertWh = db.prepare(
      'INSERT INTO warehouses (id, name, code, city, keeper) VALUES (?, ?, ?, ?, ?)'
    );
    WAREHOUSES.forEach((w, i) => insertWh.run(i + 1, w.name, w.code, w.city, w.keeper));

    const insertProduct = db.prepare(
      `INSERT INTO products (id, sku, name, name_en, category, icon, unit, cost, price, reorder_level)
       VALUES (?, ?, ?, ?, ?, ?, 'قطعة', ?, ?, ?)`
    );
    const insertStock = db.prepare(
      'INSERT INTO stock (product_id, warehouse_id, qty) VALUES (?, ?, ?)'
    );
    PRODUCTS.forEach((p, i) => {
      const [name, nameEn, category, icon, cost, price, qty, reorder] = p;
      insertProduct.run(
        i + 1,
        `SKU-${String(1001 + i)}`,
        name,
        nameEn,
        category,
        icon,
        cost,
        price,
        reorder
      );
      const main = Math.round(qty * 0.62);
      const branch = Math.round(qty * 0.26);
      const retail = qty - main - branch;
      insertStock.run(i + 1, 1, main);
      insertStock.run(i + 1, 2, branch);
      insertStock.run(i + 1, 3, retail);
    });

    const insertCustomer = db.prepare(
      'INSERT INTO customers (id, name, phone, city, kind, balance) VALUES (?, ?, ?, ?, ?, ?)'
    );
    CUSTOMERS.forEach((c, i) => insertCustomer.run(i + 1, ...c));

    const insertSupplier = db.prepare(
      'INSERT INTO suppliers (id, name, phone, city, category, balance) VALUES (?, ?, ?, ?, ?, ?)'
    );
    SUPPLIERS.forEach((s, i) => insertSupplier.run(i + 1, ...s));

    const insertEmployee = db.prepare(
      `INSERT INTO employees (id, name, role, phone, warehouse_id, salary, hired_at, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    EMPLOYEES.forEach((e, i) => insertEmployee.run(i + 1, ...e));

    for (const [k, v] of Object.entries(SETTINGS)) {
      db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(k, v);
    }

    const products = db.prepare('SELECT id, cost, price FROM products ORDER BY id').all();
    const byId = new Map(products.map((p) => [p.id, p]));
    const rand = lcg(20261228);
    const plan = seededSales(rand, products.map((p) => p.id));

    const insertSale = db.prepare(
      `INSERT INTO sales (invoice_no, customer_id, warehouse_id, user_id, subtotal, discount, total, paid, status, channel, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`
    );
    const insertItem = db.prepare(
      'INSERT INTO sale_items (sale_id, product_id, qty, unit_price, unit_cost) VALUES (?, ?, ?, ?, ?)'
    );

    let counter = 0;
    for (const s of plan) {
      const lines = s.items.map(([pid, qty]) => {
        const p = byId.get(pid);
        return { pid, qty, price: p.price, cost: p.cost };
      });
      const total = lines.reduce((acc, l) => acc + l.price * l.qty, 0);
      const created = new Date();
      created.setDate(created.getDate() - s.day);
      const hour = 9 + (counter % 9);
      const minute = (counter * 7) % 60;
      created.setHours(hour, minute, 0, 0);
      const paid = s.status === 'مدفوعة' ? total : Math.round(total * 0.3);
      const channel = s.day === 0 ? (counter % 3 === 0 ? 'التطبيق' : 'الكاشير') : (counter % 4 === 0 ? 'التطبيق' : 'الكاشير');
      const res = insertSale.run(
        invoiceNo(counter),
        s.customer,
        s.day === 0 ? 3 : 1,
        s.day === 0 && counter % 3 === 0 ? 3 : 1,
        total,
        total,
        paid,
        s.status,
        channel,
        created.toISOString()
      );
      const saleId = Number(res.lastInsertRowid);
      for (const l of lines) {
        insertItem.run(saleId, l.pid, l.qty, l.price, l.cost);
      }
      counter += 1;
    }

    const insertPurchase = db.prepare(
      'INSERT INTO purchases (invoice_no, supplier_id, warehouse_id, total, status, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const purchasePlan = [
      [1, 1, 186400, 'مستلمة', 12],
      [2, 1, 74200, 'مستلمة', 9],
      [3, 1, 41800, 'قيد الشحن', 6],
      [4, 2, 26500, 'مستلمة', 4],
      [5, 3, 87300, 'مستلمة', 2],
      [6, 3, 15200, 'بانتظار الفاتورة', 1],
    ];
    purchasePlan.forEach(([sup, wh, total, status, days], i) => {
      const d = new Date();
      d.setDate(d.getDate() - days);
      insertPurchase.run(`PO-${3000 + i}`, sup, wh, total, status, d.toISOString());
    });

    const insertTx = db.prepare(
      'INSERT INTO transactions (kind, ref, description, amount, created_at) VALUES (?, ?, ?, ?, ?)'
    );
    const txPlan = [
      ['قبض', 'INV-2041', 'تحصيل فاتورة - محل السلام', 18920, 0],
      ['صرف', 'PO-3000', 'سداد دفعة لمورد تكنو مصر', 60000, 0],
      ['قبض', 'INV-2042', 'تحصيل فاتورة - مؤسسة النور', 8400, 1],
      ['صرف', 'EXP-118', 'إيجار المخزن الرئيسي', 15000, 2],
      ['قبض', 'INV-2035', 'تحصيل فاتورة - أسواق المدينة', 12400, 3],
      ['صرف', 'EXP-117', 'رواتب شهر ديسمبر', 54700, 4],
      ['قبض', 'INV-2031', 'تحصيل فاتورة - مركز الأمل', 6300, 5],
      ['صرف', 'EXP-116', 'فاتورة كهرباء ومياه', 3820, 6],
      ['قبض', 'INV-2027', 'تحصيل فاتورة - شركة الدلتا', 21150, 8],
      ['صرف', 'EXP-115', 'شحن ونقل بضاعة', 2450, 9],
    ];
    for (const [kind, ref, desc, amount, days] of txPlan) {
      const d = new Date();
      d.setDate(d.getDate() - days);
      d.setHours(10 + (days % 6), 15, 0, 0);
      insertTx.run(kind, ref, desc, amount, d.toISOString());
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const todayTotal = one(
    "SELECT coalesce(sum(total),0) AS s FROM sales WHERE date(created_at, 'localtime') = date('now','localtime')"
  );
  return { seeded: true, todaySales: todayTotal.s };
}

const invokedDirectly = process.argv[1] && process.argv[1].endsWith('seed.js');
if (invokedDirectly) {
  const result = seed({ force: process.argv.includes('--force') });
  console.log(JSON.stringify(result, null, 2));
}
