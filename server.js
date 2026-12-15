const express = require('express');
const crypto = require('crypto');
const path = require('path');
const Database = require('better-sqlite3');

const app = express();
const db = new Database(path.join(__dirname, 'funkee.db'));
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use((req, res, next) => {
  const origin = req.get('Origin') || '';
  const isLocalPreview = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin);

  if (isLocalPreview) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
  }

  next();
});
app.use(express.static(path.resolve(__dirname, '..')));

// SQLiteテーブルの初期化
db.exec(`
  CREATE TABLE IF NOT EXISTS menu_items (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    price REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT UNIQUE NOT NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_address TEXT NOT NULL,
    total_amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'received',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    menu_item_id TEXT NOT NULL,
    item_name TEXT NOT NULL,
    unit_price REAL NOT NULL,
    quantity INTEGER NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id)
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_code TEXT UNIQUE NOT NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    persons INTEGER NOT NULL,
    booking_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'confirmed',
    created_at TEXT NOT NULL
  );
`);

// menu.htmlに合わせてメニューデータを投入
const seedItems = [
  { id: 'pizza-20', name: 'クラシックピザ', price: 900 },
  { id: 'burger-15', name: 'おいしいバーガー', price: 800 },
  { id: 'pizza-17', name: 'ガーリックマリナーラピザ', price: 850 },
  { id: 'pasta-18', name: 'おいしいパスタ', price: 700 },
  { id: 'fries-10', name: 'フレンチフライ', price: 500 },
  { id: 'pizza-15', name: 'マルゲリータピザ', price: 950 },
  { id: 'drink-lemon-lime-5', name: 'レモンライムソーダ', price: 300 },
  { id: 'drink-cola-5', name: 'コーラ', price: 300 },
  { id: 'drink-iced-tea-5', name: 'アイスティー', price: 300 }
];

const upsertMenu = db.prepare(`
  INSERT INTO menu_items (id, name, price)
  VALUES (@id, @name, @price)
  ON CONFLICT(id) DO UPDATE SET name = excluded.name, price = excluded.price
`);
for (const item of seedItems) {
  upsertMenu.run(item);
}

// 注文用のプリペアドステートメント
const getMenuItem = db.prepare('SELECT id, name, price FROM menu_items WHERE id = ?');
const insertOrder = db.prepare(`
  INSERT INTO orders (order_code, customer_name, customer_phone, customer_address, total_amount, status, created_at)
  VALUES (?, ?, ?, ?, ?, 'received', ?)
`);
const insertOrderItem = db.prepare(`
  INSERT INTO order_items (order_id, menu_item_id, item_name, unit_price, quantity)
  VALUES (?, ?, ?, ?, ?)
`);

const createOrderTransaction = db.transaction((customer, items) => {
  let total = 0;
  const verified = [];

  for (const item of items) {
    const dbItem = getMenuItem.get(item.id);
    const qty = Number(item.qty);
    if (!dbItem || !Number.isInteger(qty) || qty <= 0) {
      throw new Error(`無効な商品または数量です: ${item.id || item.name}`);
    }
    total += dbItem.price * qty;
    verified.push({
      id: dbItem.id,
      name: dbItem.name,
      unitPrice: dbItem.price,
      qty
    });
  }

  const orderCode = 'FNK-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const createdAt = new Date().toISOString();

  const result = insertOrder.run(
    orderCode,
    customer.name.trim(),
    customer.phone.trim(),
    customer.address.trim(),
    total,
    createdAt
  );

  for (const v of verified) {
    insertOrderItem.run(result.lastInsertRowid, v.id, v.name, v.unitPrice, v.qty);
  }

  return { orderId: orderCode, total };
});

// 注文を作成
app.post('/api/orders', (req, res) => {
  const { customer, items } = req.body || {};

  if (!customer?.name?.trim() || !customer?.phone?.trim() || !customer?.address?.trim()) {
    return res.status(400).json({ message: 'お名前、電話番号、住所は必須です。' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'カートが空です。' });
  }

  try {
    const created = createOrderTransaction(customer, items);
    return res.status(201).json(created);
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
});

// 全注文を取得
app.get('/api/orders', (req, res) => {
  const rows = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
  res.json(rows);
});

// 予約用のプリペアドステートメント
const insertBooking = db.prepare(`
  INSERT INTO bookings (booking_code, customer_name, customer_phone, customer_email, persons, booking_date, status, created_at)
  VALUES (?, ?, ?, ?, ?, ?, 'confirmed', ?)
`);

// テーブル予約を作成
app.post('/api/bookings', (req, res) => {
  const { name, phone, email, persons, date } = req.body || {};
  const guestCount = Number(persons);

  if (!name?.trim() || !phone?.trim() || !email?.trim() || !date?.trim()) {
    return res.status(400).json({ message: 'テーブル予約のすべての項目を入力してください。' });
  }
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 20) {
    return res.status(400).json({ message: '有効な人数を選択してください。' });
  }

  const bookingCode = 'TBL-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  insertBooking.run(
    bookingCode,
    name.trim(),
    phone.trim(),
    email.trim(),
    guestCount,
    date.trim(),
    new Date().toISOString()
  );

  return res.status(201).json({
    bookingId: bookingCode,
    name: name.trim(),
    persons: guestCount,
    date: date.trim()
  });
});

// 全予約を取得
app.get('/api/bookings', (req, res) => {
  const rows = db.prepare('SELECT * FROM bookings ORDER BY id DESC').all();
  res.json(rows);
});

app.listen(PORT, () => {
  console.log(`Funkeeサーバーが http://localhost:${PORT} で起動しました`);
});
