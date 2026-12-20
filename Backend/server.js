import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { computeAnalytics } from './analytics.js';
import {
  AssistantConfigurationError,
  AssistantProviderError,
  generateAssistantReply,
} from './aiProxy.js';
import { ORDER_STATUSES } from './constants.js';
import { setSession, clearSession, readSession } from './cookies.js';
import { sendMail } from './mailer.js';
import { storeImage, validImage } from './images.js';

for (const key of ['DATABASE_URL', 'JWT_SECRET']) {
  if (!process.env[key]) { console.error(`Missing ${key} in .env`); process.exit(1); }
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined,
  max: 3,
});
const app = express();
app.set('trust proxy', 1);

const origins = (process.env.CLIENT_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
console.log('Allowed origins:', origins);

const isLocalDev = (o) => /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o);

app.use(cors({
  origin(origin, cb) {
    // no Origin header (curl, server-to-server) or an allowed origin
    if (!origin || origins.includes(origin) || (process.env.NODE_ENV !== 'production' && isLocalDev(origin)))
      return cb(null, true);
    cb(null, false);
  },
  credentials: true,
}));
app.use(express.json({ limit: '5mb' })); // logos, banners and product images can arrive as base64
app.use(cookieParser());
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const limiter = (limit, windowMs = 15 * 60 * 1000) =>
  rateLimit({
    windowMs, limit, standardHeaders: true, legacyHeaders: false,
    message: { message: 'Too many requests. Please try again in a few minutes.' },
  });
app.use('/api/auth/login', limiter(20));
app.use('/api/auth/signup', limiter(10));
app.use('/api/auth/forgot-password', limiter(5));
app.use('/api/auth/reset-password', limiter(10));
app.use('/api/public/businesses/:id/orders', limiter(30));
app.use('/api/public/businesses/:id/chat', limiter(100));

// ---------- Helpers ----------
class HttpError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

const sign = (u) => jwt.sign({ sub: u.id }, process.env.JWT_SECRET, { expiresIn: '7d' });

// Login is an httpOnly cookie, so JavaScript in the page can never read the token
function auth(req, _res, next) {
  try { req.userId = jwt.verify(readSession(req), process.env.JWT_SECRET).sub; next(); }
  catch { next(new HttpError(401, 'Please log in again.')); }
}

const slugify = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'store';

const BUSINESS_COLS = `id, owner_id AS "ownerId", name, type, description, email, phone, address, logo, slug,
  store_settings AS "storeSettings", dashboard_config AS "dashboardConfig",
  chatbot_config AS "chatbotConfig", created_at AS "createdAt"`;

// Public storefront never exposes owner or dashboard data
const PUBLIC_BUSINESS_COLS = `id, name, type, description, email, phone, address, logo, slug,
  store_settings AS "storeSettings", chatbot_config AS "chatbotConfig", created_at AS "createdAt"`;

const PRODUCT_COLS = `id, business_id AS "businessId", name, description, category,
  price::float8 AS price, stock, status, featured, image, created_at AS "createdAt"`;

const ORDER_COLS = `id, business_id AS "businessId", number, customer, items, notes,
  total::float8 AS total, status, created_at AS "createdAt"`;

// analytics.js and chatbot.js expect createdAt as an ISO string, but pg returns a Date
const withIsoDates = (rows) => rows.map((r) => ({ ...r, createdAt: new Date(r.createdAt).toISOString() }));

async function assertOwner(businessId, userId) {
  if (!UUID_RE.test(businessId)) throw new HttpError(404, 'Business not found.');
  const { rowCount } = await pool.query('SELECT 1 FROM businesses WHERE id=$1 AND owner_id=$2', [businessId, userId]);
  if (!rowCount) throw new HttpError(404, 'Business not found.');
}

// Defaults created for every new business
const SUGGESTED = [
  'What products are available?', 'Can you recommend a gift under Rs. 2000?',
  'What are your delivery options?', 'Can I customize this product?',
];
const buildDefaults = (name, email, phone) => ({
  storeSettings: { published: false, brandColor: '#0f4c3a', tagline: '', banner: '', contactEmail: email, contactPhone: phone },
  dashboardConfig: { modules: ['overview', 'products', 'orders', 'inventory', 'analytics', 'assistant', 'store'] },
  chatbotConfig: {
    enabled: true, name: `${name} assistant`,
    welcomeMessage: `Hi! I can help you find products at ${name}.`,
    about: '', faqs: [], suggestedQuestions: SUGGESTED,
    appearance: { position: 'right', color: '#0f4c3a' },
  },
});

function cleanProduct(d) {
  const p = {
    name: str(d.name), description: str(d.description), category: str(d.category),
    price: Number(d.price), stock: parseInt(d.stock, 10),
    status: str(d.status) || 'active', featured: !!d.featured,
    image: typeof d.image === 'string' ? d.image : '',
  };
  if (!p.name) throw new HttpError(400, 'Enter a product name.');
  if (!Number.isFinite(p.price) || p.price < 0) throw new HttpError(400, 'Enter a valid price.');
  if (!Number.isInteger(p.stock) || p.stock < 0) throw new HttpError(400, 'Enter a valid stock quantity.');
  if (p.status.length > 20) throw new HttpError(400, 'Invalid status.');
  return p;
}

// ---------- Health ----------
app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true });
});

// ---------- Auth ----------
app.post('/api/auth/signup', async (req, res) => {
  const name = str(req.body.name);
  const email = str(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!name) throw new HttpError(400, 'Enter your full name.');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email.');
  if (password.length < 8) throw new HttpError(400, 'Use at least 8 characters.');
  try {
    const hash = await bcrypt.hash(password, 12);
    const { rows } = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1,$2,$3) RETURNING id, name, email',
      [name, email, hash]);
    setSession(res, sign(rows[0]));
    res.status(201).json(rows[0]);
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'An account with this email already exists.');
    throw e;
  }
});

app.post('/api/auth/login', async (req, res) => {
  const email = str(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const { rows } = await pool.query('SELECT * FROM users WHERE lower(email) = $1', [email]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(password, u.password_hash)))
    throw new HttpError(401, 'Incorrect email or password.');
  setSession(res, sign(u));
  res.json({ id: u.id, name: u.name, email: u.email });
});

app.get('/api/auth/me', auth, async (req, res) => {
  const { rows } = await pool.query('SELECT id, name, email FROM users WHERE id = $1', [req.userId]);
  if (!rows[0]) throw new HttpError(401, 'Account not found.');
  res.json(rows[0]);
});

app.post('/api/auth/logout', (_req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

// Always answers ok, so the page never reveals which emails have accounts
app.post('/api/auth/forgot-password', async (req, res) => {
  const email = str(req.body.email).toLowerCase();
  if (EMAIL_RE.test(email)) {
    const u = (await pool.query('SELECT id, name FROM users WHERE lower(email) = $1', [email])).rows[0];
    if (u) {
      const token = crypto.randomBytes(32).toString('hex');
      await pool.query('DELETE FROM password_resets WHERE user_id = $1', [u.id]);
      await pool.query(
        `INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '1 hour')`,
        [u.id, hashToken(token)]);
      const link = `${process.env.APP_URL || 'http://localhost:5173'}/reset-password?token=${token}`;
      sendMail({
        to: email, subject: 'Reset your Taventra password',
        html: `<p>Hi ${u.name},</p><p>Use this link to choose a new password. It works once and expires in 1 hour.</p><p><a href="${link}">${link}</a></p><p>If you didn't ask for this, ignore this email.</p>`,
      }).catch((e) => console.error('Reset email failed:', e.message));
    }
  }
  res.json({ ok: true });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const token = str(req.body.token);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (password.length < 8) throw new HttpError(400, 'Use at least 8 characters.');
  const hash = await bcrypt.hash(password, 12);
  // Deletes the token and updates the password in one statement, so a link works only once
  const r = await pool.query(
    `WITH t AS (DELETE FROM password_resets WHERE token_hash = $1 AND expires_at > now() RETURNING user_id)
     UPDATE users SET password_hash = $2 FROM t WHERE users.id = t.user_id RETURNING users.id`,
    [hashToken(token), hash]);
  if (!r.rowCount) throw new HttpError(400, 'This reset link is invalid or has expired.');
  res.json({ ok: true });
});

// ---------- Businesses (owner) ----------
app.post('/api/businesses', auth, async (req, res) => {
  const name = str(req.body.name);
  const type = str(req.body.type);
  const description = str(req.body.description);
  const email = str(req.body.email);
  const phone = str(req.body.phone);
  const address = str(req.body.address);
  const logo = typeof req.body.logo === 'string' ? req.body.logo : '';

  if (name.length < 2) throw new HttpError(400, 'Enter your business name.');
  if (!type) throw new HttpError(400, 'Choose a category.');
  if (description.length < 10) throw new HttpError(400, 'Write at least 10 characters.');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a business email.');
  if (!phone) throw new HttpError(400, 'Enter a contact number.');
  if (logo && !validImage(logo)) throw new HttpError(400, 'Logo must be an image under 300 KB.');
  const logoUrl = await storeImage(logo);

  const d = buildDefaults(name, email, phone);
  const base = slugify(name);
  for (let i = 0; i < 5; i++) {
    const slug = i === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      const { rows } = await pool.query(
        `INSERT INTO businesses (owner_id, name, type, description, email, phone, address, logo, slug,
                                 store_settings, dashboard_config, chatbot_config)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12::jsonb) RETURNING ${BUSINESS_COLS}`,
        [req.userId, name, type, description, email, phone, address, logoUrl, slug,
         JSON.stringify(d.storeSettings), JSON.stringify(d.dashboardConfig), JSON.stringify(d.chatbotConfig)]);
      return res.status(201).json(rows[0]);
    } catch (e) {
      if (e.code !== '23505') throw e; // slug taken: retry with a suffix
    }
  }
  throw new HttpError(500, 'Could not reserve a store address. Try again.');
});

app.get('/api/businesses', auth, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${BUSINESS_COLS} FROM businesses WHERE owner_id = $1 ORDER BY created_at DESC`, [req.userId]);
  res.json(rows);
});

app.get('/api/businesses/:id', auth, async (req, res) => {
  await assertOwner(req.params.id, req.userId);
  const { rows } = await pool.query(`SELECT ${BUSINESS_COLS} FROM businesses WHERE id = $1`, [req.params.id]);
  res.json(rows[0]);
});

// Store settings (publish/unpublish, brand colour, ...) - merged into the JSON column
app.patch('/api/businesses/:id/settings', auth, async (req, res) => {
  await assertOwner(req.params.id, req.userId);
  if (!isObj(req.body)) throw new HttpError(400, 'Invalid settings.');
  const { rows } = await pool.query(
    `UPDATE businesses SET store_settings = store_settings || $2::jsonb WHERE id = $1 RETURNING ${BUSINESS_COLS}`,
    [req.params.id, JSON.stringify(req.body)]);
  res.json(rows[0]);
});

// Chatbot config
app.patch('/api/businesses/:id/chatbot', auth, async (req, res) => {
  await assertOwner(req.params.id, req.userId);
  if (!isObj(req.body)) throw new HttpError(400, 'Invalid chatbot settings.');
  const { rows } = await pool.query(
    `UPDATE businesses SET chatbot_config = chatbot_config || $2::jsonb WHERE id = $1 RETURNING ${BUSINESS_COLS}`,
    [req.params.id, JSON.stringify(req.body)]);
  res.json(rows[0]);
});

// Store settings page: profile + branding in one save. `published` is ignored here.
app.patch('/api/businesses/:id/branding', auth, async (req, res) => {
  await assertOwner(req.params.id, req.userId);
  const profile = isObj(req.body.profile) ? req.body.profile : {};
  const settings = isObj(req.body.settings) ? req.body.settings : {};
  const { published: _ignored, ...safeSettings } = settings;

  if (profile.name !== undefined && str(profile.name).length < 2)
    throw new HttpError(400, 'Business name must be at least 2 characters.');
  if (profile.logo && !validImage(profile.logo)) throw new HttpError(400, 'Logo must be an image under 300 KB.');
  if (safeSettings.banner && !validImage(safeSettings.banner, 3 * 1024 * 1024))
    throw new HttpError(400, 'Banner image is too large.');

  const logo = profile.logo === undefined ? null : await storeImage(profile.logo);
  if (safeSettings.banner) safeSettings.banner = await storeImage(safeSettings.banner);

  const val = (v) => (v === undefined ? null : typeof v === 'string' ? v.trim() : v);
  const { rows } = await pool.query(
    `UPDATE businesses SET
       name        = COALESCE($2, name),
       description = COALESCE($3, description),
       address     = COALESCE($4, address),
       logo        = COALESCE($5, logo),
       store_settings = store_settings || $6::jsonb
     WHERE id = $1 RETURNING ${BUSINESS_COLS}`,
    [req.params.id, val(profile.name), val(profile.description), val(profile.address),
     logo, JSON.stringify(safeSettings)]);
  res.json(rows[0]);
});

// ---------- Products (owner) ----------
app.get('/api/businesses/:id/products', auth, async (req, res) => {
  await assertOwner(req.params.id, req.userId);
  const { rows } = await pool.query(
    `SELECT ${PRODUCT_COLS} FROM products WHERE business_id = $1 ORDER BY created_at`, [req.params.id]);
  res.json(rows);
});

app.get('/api/businesses/:id/products/:pid', auth, async (req, res) => {
  await assertOwner(req.params.id, req.userId);
  if (!UUID_RE.test(req.params.pid)) throw new HttpError(404, 'Product not found.');
  const { rows } = await pool.query(
    `SELECT ${PRODUCT_COLS} FROM products WHERE id = $1 AND business_id = $2`, [req.params.pid, req.params.id]);
  if (!rows[0]) throw new HttpError(404, 'Product not found.');
  res.json(rows[0]);
});

app.post('/api/businesses/:id/products', auth, async (req, res) => {
  await assertOwner(req.params.id, req.userId);
  const p = cleanProduct(req.body);
  if (p.image && !validImage(p.image, 3 * 1024 * 1024)) throw new HttpError(400, 'Product image is too large.');
  p.image = await storeImage(p.image);
  const { rows } = await pool.query(
    `INSERT INTO products (business_id, name, description, category, price, stock, status, featured, image)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING ${PRODUCT_COLS}`,
    [req.params.id, p.name, p.description, p.category, p.price, p.stock, p.status, p.featured, p.image]);
  res.status(201).json(rows[0]);
});

app.put('/api/products/:id', auth, async (req, res) => {
  if (!UUID_RE.test(req.params.id)) throw new HttpError(404, 'Product not found. It may have been deleted.');
  const found = await pool.query(
    `SELECT p.name, p.description, p.category, p.price::float8 AS price, p.stock, p.status, p.featured, p.image
     FROM products p JOIN businesses b ON b.id = p.business_id
     WHERE p.id = $1 AND b.owner_id = $2`, [req.params.id, req.userId]);
  if (!found.rows[0]) throw new HttpError(404, 'Product not found. It may have been deleted.');
  const p = cleanProduct({ ...found.rows[0], ...req.body });
  if (p.image && !validImage(p.image, 3 * 1024 * 1024)) throw new HttpError(400, 'Product image is too large.');
  p.image = await storeImage(p.image);
  const { rows } = await pool.query(
    `UPDATE products SET name=$2, description=$3, category=$4, price=$5, stock=$6, status=$7, featured=$8, image=$9
     WHERE id = $1 RETURNING ${PRODUCT_COLS}`,
    [req.params.id, p.name, p.description, p.category, p.price, p.stock, p.status, p.featured, p.image]);
  res.json(rows[0]);
});

app.delete('/api/products/:id', auth, async (req, res) => {
  if (!UUID_RE.test(req.params.id)) return res.json({ ok: true });
  await pool.query(
    `DELETE FROM products USING businesses
     WHERE products.id = $1 AND products.business_id = businesses.id AND businesses.owner_id = $2`,
    [req.params.id, req.userId]);
  res.json({ ok: true });
});

// ---------- Orders (owner) ----------
app.get('/api/businesses/:id/orders', auth, async (req, res) => {
  await assertOwner(req.params.id, req.userId);
  const { rows } = await pool.query(
    `SELECT ${ORDER_COLS} FROM orders WHERE business_id = $1 ORDER BY created_at DESC`, [req.params.id]);
  res.json(rows);
});

// Cancelling restores stock. A cancelled order is final.
app.patch('/api/orders/:id/status', auth, async (req, res) => {
  const status = str(req.body.status);
  if (!ORDER_STATUSES.includes(status)) throw new HttpError(400, 'Unknown order status.');
  if (!UUID_RE.test(req.params.id)) throw new HttpError(404, 'Order not found.');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query(
      `SELECT o.id, o.status, o.items FROM orders o JOIN businesses b ON b.id = o.business_id
       WHERE o.id = $1 AND b.owner_id = $2 FOR UPDATE OF o`, [req.params.id, req.userId]);
    const order = found.rows[0];
    if (!order) throw new HttpError(404, 'Order not found.');
    if (order.status === 'Cancelled') throw new HttpError(400, 'Cancelled orders cannot be changed.');
    if (status === 'Cancelled') {
      for (const it of order.items) {
        if (!UUID_RE.test(it.productId)) continue;
        await client.query('UPDATE products SET stock = stock + $2 WHERE id = $1', [it.productId, it.quantity]);
      }
    }
    const { rows } = await client.query(
      `UPDATE orders SET status = $2 WHERE id = $1 RETURNING ${ORDER_COLS}`, [req.params.id, status]);
    await client.query('COMMIT');
    res.json(rows[0]);
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
});

// ---------- Analytics (owner) ----------
app.get('/api/businesses/:id/analytics', auth, async (req, res) => {
  await assertOwner(req.params.id, req.userId);
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 365);
  const [p, o] = await Promise.all([
    pool.query(`SELECT ${PRODUCT_COLS} FROM products WHERE business_id = $1`, [req.params.id]),
    pool.query(`SELECT ${ORDER_COLS} FROM orders WHERE business_id = $1 ORDER BY created_at DESC`, [req.params.id]),
  ]);
  res.json(computeAnalytics(withIsoDates(p.rows), withIsoDates(o.rows), days));
});

// ---------- Public storefront ----------
app.get('/api/store/:slug', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_BUSINESS_COLS} FROM businesses WHERE slug = $1`, [req.params.slug]);
  if (!rows[0]) throw new HttpError(404, 'Store not found.');
  res.json(rows[0]); // includes storeSettings.published so the storefront can show "not open"
});

app.get('/api/public/businesses/:id/products', async (req, res) => {
  if (!UUID_RE.test(req.params.id)) return res.json([]);
  const { rows } = await pool.query(
    `SELECT ${PRODUCT_COLS} FROM products WHERE business_id = $1 AND status = 'active' ORDER BY created_at`,
    [req.params.id]);
  res.json(rows);
});

app.get('/api/public/businesses/:id/products/:pid', async (req, res) => {
  if (!UUID_RE.test(req.params.id) || !UUID_RE.test(req.params.pid)) throw new HttpError(404, 'Product not found.');
  const { rows } = await pool.query(
    `SELECT ${PRODUCT_COLS} FROM products WHERE id = $1 AND business_id = $2 AND status = 'active'`,
    [req.params.pid, req.params.id]);
  if (!rows[0]) throw new HttpError(404, 'Product not found.');
  res.json(rows[0]);
});

app.get('/api/public/businesses/:id/best-sellers', async (req, res) => {
  if (!UUID_RE.test(req.params.id)) return res.json([]);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 4, 1), 20);
  const { rows } = await pool.query(
    `SELECT ${PRODUCT_COLS}
     FROM products p
     JOIN (
       SELECT it->>'productId' AS pid, SUM((it->>'quantity')::int) AS units
       FROM orders o, jsonb_array_elements(o.items) it
       WHERE o.business_id = $1 AND o.status <> 'Cancelled'
       GROUP BY 1
     ) s ON s.pid = p.id::text
     WHERE p.business_id = $1 AND p.status = 'active'
     ORDER BY s.units DESC LIMIT $2`, [req.params.id, limit]);
  res.json(rows);
});

// Checkout: the client sends only productId + quantity. Names and prices come from the database.
app.post('/api/public/businesses/:id/orders', async (req, res) => {
  const businessId = req.params.id;
  if (!UUID_RE.test(businessId)) throw new HttpError(404, 'This store could not be found.');

  const c = req.body.customer || {};
  const customer = { name: str(c.name), phone: str(c.phone), email: str(c.email), address: str(c.address) };
  if (!customer.name || !customer.phone || !customer.address)
    throw new HttpError(400, 'Enter your name, phone number and delivery address.');
  const notes = str(req.body.notes);

  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (!items.length) throw new HttpError(400, 'Your cart is empty.');
  const wanted = new Map(); // productId -> total quantity
  for (const it of items) {
    const qty = Math.floor(Number(it.quantity));
    if (!UUID_RE.test(String(it.productId))) throw new HttpError(400, 'An item in your cart is no longer available.');
    if (!(qty >= 1)) throw new HttpError(400, 'Invalid quantity.');
    wanted.set(it.productId, (wanted.get(it.productId) || 0) + qty);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Lock the business row: serialises order numbering and the open/closed check
    const biz = (await client.query(
      'SELECT id, store_settings FROM businesses WHERE id = $1 FOR UPDATE', [businessId])).rows[0];
    if (!biz) throw new HttpError(404, 'This store could not be found.');
    if (!biz.store_settings?.published)
      throw new HttpError(403, 'This store is not open for orders right now.', 'STORE_CLOSED');

    const lines = [];
    for (const [productId, qty] of wanted) {
      const p = (await client.query(
        `SELECT id, name, price::float8 AS price, stock FROM products
         WHERE id = $1 AND business_id = $2 AND status = 'active' FOR UPDATE`, [productId, businessId])).rows[0];
      if (!p) throw new HttpError(400, 'An item in your cart is no longer available.');
      if (p.stock < qty)
        throw new HttpError(400, p.stock <= 0 ? `${p.name} is out of stock.` : `Only ${p.stock} of ${p.name} left in stock.`);
      await client.query('UPDATE products SET stock = stock - $2 WHERE id = $1', [p.id, qty]);
      lines.push({ productId: p.id, name: p.name, price: p.price, quantity: qty });
    }

    const count = (await client.query('SELECT COUNT(*)::int AS n FROM orders WHERE business_id = $1', [businessId])).rows[0].n;
    const total = lines.reduce((s, l) => s + l.price * l.quantity, 0);
    const { rows } = await client.query(
      `INSERT INTO orders (business_id, number, customer, items, notes, total)
       VALUES ($1,$2,$3::jsonb,$4::jsonb,$5,$6) RETURNING ${ORDER_COLS}`,
      [businessId, `ORD-${1001 + count}`, JSON.stringify(customer), JSON.stringify(lines), notes, total]);
    await client.query('COMMIT');
    res.status(201).json(rows[0]);
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
});

// ---------- Storefront chatbot (public) ----------
app.post('/api/public/businesses/:id/chat', async (req, res) => {
  if (!UUID_RE.test(req.params.id)) throw new HttpError(404, 'This store could not be found.');
  const message = String(req.body.message ?? '').slice(0, 300);
  if (!message.trim()) throw new HttpError(400, 'Type a message first.');

  const biz = (await pool.query(`SELECT ${PUBLIC_BUSINESS_COLS} FROM businesses WHERE id = $1`, [req.params.id])).rows[0];
  if (!biz) throw new HttpError(404, 'This store could not be found.');
  const cfg = biz.chatbotConfig;
  if (!cfg?.enabled) throw new HttpError(403, 'The assistant is turned off for this store.');

  const [p, o] = await Promise.all([
    pool.query(`SELECT ${PRODUCT_COLS} FROM products WHERE business_id = $1 AND status = 'active'`, [req.params.id]),
    pool.query('SELECT status, items FROM orders WHERE business_id = $1', [req.params.id]),
  ]);
  try {
    const reply = await generateAssistantReply(
      message,
      { business: biz, cfg, products: withIsoDates(p.rows), orders: o.rows },
      req.body.context?.productId,
    );
    res.json(reply);
  } catch (error) {
    if (error instanceof AssistantConfigurationError)
      throw new HttpError(503, error.message, 'AI_UNAVAILABLE');
    if (error instanceof AssistantProviderError) {
      console.error('AI service request failed:', error.cause || error);
      throw new HttpError(502, 'The AI assistant is temporarily unavailable. Please try again.', 'AI_PROVIDER_ERROR');
    }
    throw error;
  }
});

// ---------- 404 and error handlers ----------
app.use((_req, _res, next) => next(new HttpError(404, 'Not found.')));

app.use((err, _req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message, code: err.code });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

if (!process.env.VERCEL) {
  const port = process.env.PORT || 4000;
  app.listen(port, () => console.log(`API on port ${port}`));
}
export default app;