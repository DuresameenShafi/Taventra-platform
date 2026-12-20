import 'dotenv/config';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined,
  max: 3,
});

// Must match the demo login you want to use
const DEMO = { name: 'Demo Owner', email: 'demo@taventra.app', password: process.env.SEED_PASSWORD || 'secret~+removed' };

const SUGGESTED = ['What products are available?', 'Can you recommend a gift under Rs. 2000?',
  'What are your delivery options?', 'Can I customize this product?'];

const defaults = (name, email, phone, faqs) => ({
  storeSettings: { published: true, brandColor: '#0f4c3a', tagline: '', banner: '', contactEmail: email, contactPhone: phone },
  dashboardConfig: { modules: ['overview', 'products', 'orders', 'inventory', 'analytics', 'assistant', 'store'] },
  chatbotConfig: { enabled: true, name: `${name} assistant`, welcomeMessage: `Hi! I can help you find products at ${name}.`,
    about: '', faqs, suggestedQuestions: SUGGESTED, appearance: { position: 'right', color: '#0f4c3a' } },
});

const faq = (id, question, answer) => ({ id, question, answer });

const BUSINESSES = [
  {
    name: 'Petals & Pearl', slug: 'petals-and-pearl', type: 'ecommerce',
    description: 'Handmade jewellery crafted in small batches from freshwater pearls and recycled silver.',
    email: 'hello@petalsandpearl.example', phone: '+92 300 1112233', address: 'Karachi, Pakistan',
    faqs: [
      faq('f1', 'What are your delivery options?', 'We ship across Pakistan with courier partners. Orders are dispatched within 2 working days and usually arrive in 3 to 5 working days.'),
      faq('f2', 'Can I customize or personalize a product?', 'Yes, we can add initials or a short engraving to most silver pieces. Message us after placing your order and we will confirm the details.'),
      faq('f3', 'How can I pay?', 'Payment is cash on delivery. You do not pay anything online when you place your order.'),
      faq('f4', 'What is your returns policy?', 'Unworn jewellery can be returned within 7 days of delivery. Personalized pieces cannot be returned.'),
    ],
    PRODUCTS: [
      { name: 'Freshwater Pearl Studs', category: 'Earrings', price: 1800, stock: 20, featured: true, description: 'Classic pearl studs set in recycled silver.' },
      { name: 'Silver Initial Pendant', category: 'Gifts', price: 2500, stock: 12, featured: true, description: 'Personalized initial pendant on a fine chain.' },
      { name: 'Pearl Drop Bracelet', category: 'Bracelets', price: 3200, stock: 8, featured: false, description: 'Adjustable bracelet with hand-strung pearls.' },
    ],
  },
  {
    name: 'Urban Nook', slug: 'urban-nook', type: 'ecommerce',
    description: 'Everyday home, lifestyle and gadget essentials delivered across Pakistan.',
    email: 'support@urbannook.example', phone: '+92 321 4445566', address: 'Lahore, Pakistan',
    faqs: [
      faq('f1', 'What are your delivery options?', 'We deliver nationwide through courier partners. Orders are dispatched within 1 to 2 working days and take 2 to 4 working days to arrive.'),
      faq('f2', 'Can I customize or personalize a product?', 'Most items are sold as listed and cannot be customized. For bulk or gift orders, contact us and we will see what we can do.'),
      faq('f3', 'How can I pay?', 'Payment is cash on delivery. You do not pay anything online when you place your order.'),
      faq('f4', 'What is your returns policy?', 'Unused items can be returned within 7 days of delivery in their original packaging.'),
    ],
    PRODUCTS: [
      { name: 'Ceramic Mug Set', category: 'Home', price: 1500, stock: 30, featured: true, description: 'Set of two glazed ceramic mugs.' },
      { name: 'LED Desk Lamp', category: 'Gadgets', price: 4200, stock: 10, featured: true, description: 'Dimmable lamp with USB charging port.' },
      { name: 'Canvas Tote Bag', category: 'Lifestyle', price: 900, stock: 3, featured: false, description: 'Sturdy everyday tote.' },
    ],
  },
];

const client = await pool.connect();
try {
  await client.query('BEGIN');
  let user = (await client.query('SELECT id FROM users WHERE lower(email)=$1', [DEMO.email])).rows[0];
  if (!user) {
    const hash = await bcrypt.hash(DEMO.password, 12);
    user = (await client.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1,$2,$3) RETURNING id', [DEMO.name, DEMO.email, hash])).rows[0];
    console.log('Created demo user', DEMO.email);
  }
  for (const b of BUSINESSES) {
    if ((await client.query('SELECT 1 FROM businesses WHERE slug=$1', [b.slug])).rowCount) {
      console.log('Skipping existing store', b.slug); continue;
    }
    const d = defaults(b.name, b.email, b.phone, b.faqs);
    const biz = (await client.query(
      `INSERT INTO businesses (owner_id,name,type,description,email,phone,address,logo,slug,store_settings,dashboard_config,chatbot_config)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'',$8,$9::jsonb,$10::jsonb,$11::jsonb) RETURNING id`,
      [user.id, b.name, b.type, b.description, b.email, b.phone, b.address, b.slug,
       JSON.stringify(d.storeSettings), JSON.stringify(d.dashboardConfig), JSON.stringify(d.chatbotConfig)])).rows[0];
    for (const p of b.PRODUCTS) {
      await client.query(
        `INSERT INTO products (business_id,name,description,category,price,stock,status,featured)
         VALUES ($1,$2,$3,$4,$5,$6,'active',$7)`,
        [biz.id, p.name, p.description, p.category, p.price, p.stock, p.featured]);
    }
    console.log('Created store', b.name);
  }
  await client.query('COMMIT');
} catch (e) {
  await client.query('ROLLBACK');
  console.error(e);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}