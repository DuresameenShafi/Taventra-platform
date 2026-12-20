import { LOW_STOCK_THRESHOLD } from './constants.js';

// Match Frontend/src/utils/format.js if your formatPrice looks different
const formatPrice = (n) => `Rs. ${Math.round(Number(n)).toLocaleString('en-US')}`;

const SYN = { customise: 'customize', customised: 'customize', custom: 'customize', personalise: 'customize', personalize: 'customize', engrave: 'customize', engraving: 'customize',
  shipping: 'delivery', deliver: 'delivery', delivered: 'delivery', courier: 'delivery', dispatch: 'delivery', postage: 'delivery',
  pay: 'payment', paying: 'payment', cod: 'payment', refund: 'return', returns: 'return', exchange: 'return', hours: 'hour', timings: 'hour' };
const STOP = new Set('a an the is are do does can i you your we our of to for in on at me my it this that and or with what which any have has be about please tell show want need would like get how many there here'.split(' '));
const GENERIC = new Set(['product', 'item', 'store', 'shop', 'available', 'price', 'cost', 'much', 'option']);
const stem = (w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const tokens = (s) => [...new Set(String(s).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean)
  .map((w) => SYN[w] || w).map(stem).filter((w) => w.length > 1 && !STOP.has(w)))];

const card = (p) => ({ id: p.id, name: p.name, price: p.price, stock: p.stock, category: p.category });
const availText = (p) => (p.stock <= 0 ? 'currently out of stock' : p.stock <= LOW_STOCK_THRESHOLD ? `in stock, but only ${p.stock} left` : 'in stock');
const parseBudget = (msg) => {
  const m = msg.match(/(?:under|below|less than|within|upto|up to|budget(?: of)?|max(?:imum)?|around)\s*(?:rs\.?|pkr|rupees)?\s*([\d,]+(?:\.\d+)?)\s*(k)?/i)
    || msg.match(/(?:rs\.?|pkr)\s*([\d,]+(?:\.\d+)?)\s*(k)?\s*(?:or less|budget)/i);
  if (!m) return null;
  const n = parseFloat(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1);
  return n > 0 ? n : null;
};

// products must be ACTIVE products with ISO-string createdAt; orders need { status, items }
export function answer(raw, { business, cfg, products, orders }, contextProductId) {
  const msg = raw.toLowerCase();
  const sig = tokens(raw);
  const s = business.storeSettings || {};
  const contact = `${s.contactEmail || business.email} or ${s.contactPhone || business.phone}`;
  const reply = (text, list = [], extra = {}) => ({ text, products: list.slice(0, 3).map(card), ...extra });
  const inStock = products.filter((p) => p.stock > 0);
  const byStockThenFeatured = (a, b) => Number(b.featured) - Number(a.featured) || b.createdAt.localeCompare(a.createdAt);

  // 1. Greetings and thanks
  if (raw.trim().split(/\s+/).length <= 5 && /^\s*(hi|hello|hey|hola|salam|assalam[\w\s-]*|aoa|good (morning|afternoon|evening))\b/.test(msg)) {
    return reply(`Hello! I'm ${cfg.name}. I can help with products, prices and availability. What are you looking for?`);
  }
  if (/\b(thanks|thank you|thx)\b/.test(msg)) return reply('You are welcome! Let me know if you need anything else.');

  // 2. Budget / gift requests
  const budget = parseBudget(raw);
  if (budget) {
    const gift = /\bgift/.test(msg);
    const pool = inStock.filter((p) => p.price <= budget);
    pool.sort((a, b) => (gift ? Number(/gift/i.test(b.category)) - Number(/gift/i.test(a.category)) : 0) || byStockThenFeatured(a, b) || b.price - a.price);
    if (!pool.length) {
      const cheapest = [...inStock].sort((a, b) => a.price - b.price)[0];
      return reply(`Nothing in stock is priced at ${formatPrice(budget)} or less right now.${cheapest ? ` The lowest price is ${formatPrice(cheapest.price)} for ${cheapest.name}.` : ''}`, cheapest ? [cheapest] : []);
    }
    return reply(`${gift ? 'Gift ideas' : 'Options'} at ${formatPrice(budget)} or less, all in stock (${pool.length} in total):`, pool);
  }

  // 3. Owner-written FAQs (best token overlap)
  const sigNoGeneric = sig.filter((t) => !GENERIC.has(t));
  let bestFaq = null, bestScore = 0;
  (cfg.faqs || []).forEach((f) => {
    const ft = tokens(f.question).filter((t) => !GENERIC.has(t));
    const hit = ft.filter((t) => sigNoGeneric.includes(t)).length;
    const score = ft.length ? hit / ft.length : 0;
    if (hit >= 1 && score >= 0.5 && score > bestScore) { bestFaq = f; bestScore = score; }
  });
  if (bestFaq) return reply(bestFaq.answer);

  // 4. Policy topics the owner has not documented: do not guess
  if (/(deliver|shipping|courier|payment|\bpay\b|return|refund|exchange|customi[sz]e|personali[sz]e|engrav|warranty|\bcod\b)/.test(msg)) {
    return reply(`I don't have details about that for this store. Please contact them directly at ${contact}.`);
  }

  // 5. About / contact
  if (/(tell me about|about (you|the store|this store|your store)|who are you|what is this (store|shop))/.test(msg)) return reply(cfg.about || business.description);
  if (/\b(contact|email|phone|call|whatsapp|address|location|where are you|reach)\b/.test(msg)) {
    return reply(`You can reach ${business.name} at ${contact}.${business.address ? ` We are based in ${business.address}.` : ''}`);
  }

  // 6. Specific product (by name, or the product page the customer is viewing)
  const scored = products.map((p) => {
    const t = tokens(p.name); const hit = t.filter((x) => sig.includes(x)).length;
    return { p, hit, ratio: t.length ? hit / t.length : 0 };
  }).filter((x) => x.hit > 0).sort((a, b) => b.ratio - a.ratio || b.hit - a.hit);
  const strongHit = scored[0] && scored[0].ratio >= 0.5 && (scored.length === 1 || scored[1].ratio < scored[0].ratio) ? scored[0].p : null;
  const priceI = /\b(prices?|costs?|how much|rs|pkr|rupees?|expensive|cheap|pricing)\b/.test(msg);
  const stockI = /\b(stock|available|availability|left|sold out|in stock)\b/.test(msg);
  const overviewI = /(products|items|catalog|catalogue|collection|browse|what do you (sell|have)|what('?s| is| are)? (available|in stock)|(anything|something) (available|in stock)|do you have anything)/.test(msg);
  const ctxP = products.find((p) => p.id === contextProductId);
  const target = strongHit || (ctxP && (priceI || stockI || /\b(this|it|that)\b/.test(msg)) ? ctxP : null);
  if (target) {
    const p = target;
    if (priceI && !stockI) return reply(`${p.name} costs ${formatPrice(p.price)}. It is ${availText(p)}.`, [p]);
    if (stockI && !priceI) return reply(`${p.name} is ${availText(p)}.`, [p]);
    return reply(`${p.name} (${p.category}) costs ${formatPrice(p.price)} and is ${availText(p)}. ${p.description}`, [p]);
  }
  if (!products.length) return reply(`${business.name} hasn't added any products yet. Please check back soon.`);
  if (stockI && !priceI && !scored.length && !overviewI) {
    const out = products.filter((p) => p.stock <= 0).map((p) => p.name);
    return reply(`Which product are you asking about?${out.length ? ` Currently out of stock: ${out.join(', ')}.` : ' Everything in the catalogue is currently in stock.'}`);
  }
  if (priceI && !scored.length) {
    const prices = products.map((p) => p.price);
    return reply(`Which product would you like the price of? Prices here range from ${formatPrice(Math.min(...prices))} to ${formatPrice(Math.max(...prices))}.`, [...inStock].sort(byStockThenFeatured));
  }

  // 7. Category
  const catNames = [...new Set(products.map((p) => p.category))];
  const cat = catNames.map((c) => ({ c, t: tokens(c) })).filter(({ t }) => t.length && t.every((x) => sig.includes(x))).sort((a, b) => b.t.length - a.t.length)[0]?.c;
  if (cat) {
    const list = products.filter((p) => p.category === cat).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || byStockThenFeatured(a, b));
    const prices = list.map((p) => p.price);
    return reply(`We have ${list.length} ${list.length === 1 ? 'product' : 'products'} in ${cat}, priced from ${formatPrice(Math.min(...prices))} to ${formatPrice(Math.max(...prices))}. Here are a few:`, list);
  }

  // 8. Catalogue overview and recommendations
  if (overviewI) {
    const counts = catNames.map((c) => `${c} (${products.filter((p) => p.category === c).length})`).join(', ');
    return reply(`We currently have ${products.length} ${products.length === 1 ? 'product' : 'products'} across ${catNames.length} ${catNames.length === 1 ? 'category' : 'categories'}: ${counts}. Here are some picks:`, [...inStock].sort(byStockThenFeatured));
  }
  if (/(recommend|suggest|popular|best.?sell|top pick|favou?rite|gift)/.test(msg)) {
    const units = {};
    orders.filter((o) => o.status !== 'Cancelled').forEach((o) => o.items.forEach((i) => { units[i.productId] = (units[i.productId] || 0) + i.quantity; }));
    const sellers = inStock.filter((p) => units[p.id]).sort((a, b) => units[b.id] - units[a.id]);
    return sellers.length
      ? reply('These are our best sellers right now:', sellers)
      : reply('Here are some of our featured picks:', [...inStock].sort(byStockThenFeatured));
  }

  // 9. Partial product-name matches
  if (scored.length) return reply('Here are products that match what you asked about:', scored.map((x) => x.p));

  // 10. Honest fallback
  return reply(`I'm not sure I can answer that from this store's information. You can ask me about products, prices or availability, or contact the store at ${contact}.`, [], { suggestions: (cfg.suggestedQuestions || []).slice(0, 3) });
}