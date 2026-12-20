// Seed products and orders for the two demo businesses. Orders are generated
// deterministically (seeded PRNG) from each business's own products, so data stays isolated.
const make = (businessId, prefix, rows) => rows.map(([name, category, price, stock, featured, description], i) => ({
  id: `${prefix}_p${String(i + 1).padStart(2, '0')}`, businessId, name, category, price, stock, featured,
  description, status: 'active', image: '', createdAt: new Date(Date.now() - (60 - i * 3) * 864e5).toISOString(),
}));

const PETALS = make('b_petals', 'b_petals', [
  ['Freshwater Pearl Studs', 'Earrings', 2400, 18, true, 'Classic 8mm freshwater pearls on hypoallergenic sterling silver posts.'],
  ['Silver Petal Drop Earrings', 'Earrings', 3200, 9, false, 'Hand-cut silver petals that catch the light. Lightweight for all-day wear.'],
  ['Baroque Pearl Hoops', 'Earrings', 2800, 4, false, 'Irregular baroque pearls on slim recycled-silver hoops. Each pair is unique.'],
  ['Dainty Pearl Pendant', 'Necklaces', 3600, 12, true, 'A single pearl on a 45 cm silver chain with a 5 cm extender.'],
  ['Layered Chain Necklace', 'Necklaces', 4200, 7, false, 'Three fine chains of different lengths, joined at one clasp.'],
  ['Moonstone Choker', 'Necklaces', 3900, 0, false, 'Rainbow moonstone beads on a 35 cm adjustable choker.'],
  ['Adjustable Rose Ring', 'Rings', 1800, 25, false, 'Open-band silver ring with a hand-pressed rose motif. Fits sizes 6 to 9.'],
  ['Stackable Silver Band Set', 'Rings', 2600, 3, false, 'Set of three slim bands in hammered, polished and twisted finishes.'],
  ['Pearl Cluster Bracelet', 'Bracelets', 2900, 14, true, 'Seven freshwater pearls clustered on a silver cuff chain.'],
  ['Beaded Charm Bracelet', 'Bracelets', 1500, 30, false, 'Glass beads and a tiny silver charm on stretch cord.'],
  ['Bridesmaid Gift Set', 'Gift sets', 5500, 6, true, 'Pearl studs and a matching pendant in a linen-wrapped gift box.'],
  ["Mother's Day Pearl Set", 'Gift sets', 6800, 10, false, 'Necklace, earrings and bracelet in a keepsake box with a handwritten card.'],
]);

const URBAN = make('b_urban', 'b_urban', [
  ['Ceramic Pour-Over Set', 'Kitchen', 3400, 15, true, 'Dripper, carafe and two cups in matte stoneware.'],
  ['Bamboo Cutting Board', 'Kitchen', 1600, 40, false, 'Large 40 x 28 cm board with a juice groove. Oiled and ready to use.'],
  ['Insulated Steel Bottle 750ml', 'Lifestyle', 1900, 55, true, 'Keeps drinks cold for 24 hours or hot for 12. Leak-proof lid.'],
  ['Linen Throw Blanket', 'Home', 4800, 11, false, 'Stonewashed linen, 130 x 170 cm, with a soft fringed edge.'],
  ['Scented Soy Candle', 'Home', 1200, 3, false, 'Hand-poured soy wax in cedar and amber. About 40 hours of burn time.'],
  ['Wall Floating Shelf Pair', 'Home', 2700, 20, false, 'Two 60 cm oak-finish shelves with hidden fixings included.'],
  ['Wireless Charging Pad', 'Gadgets', 3100, 26, true, '15W fast charging pad with a non-slip surface. Works through slim cases.'],
  ['Mini Desk Fan USB', 'Gadgets', 1400, 0, false, 'Quiet three-speed fan powered by any USB port.'],
  ['Bluetooth Speaker Compact', 'Gadgets', 5900, 8, false, 'Pocket-size speaker with 12 hours of playtime and a splash-proof body.'],
  ['Canvas Weekender Bag', 'Lifestyle', 4500, 13, false, 'Heavy cotton canvas with leather handles and a zipped inner pocket.'],
  ['Glass Meal-Prep Containers', 'Kitchen', 2300, 4, false, 'Set of four oven-safe glass containers with snap-lock lids.'],
  ['LED Reading Lamp', 'Home', 3600, 17, true, 'Dimmable clip-on lamp with three colour temperatures.'],
]);

const CUSTOMERS = [
  ['Ayesha Khan', '+92 300 5551201', 'ayesha.khan@example.com', 'House 14, Street 6, DHA Phase 5, Karachi'],
  ['Bilal Ahmed', '+92 321 5551202', 'bilal.ahmed@example.com', 'Flat 3B, Gulberg III, Lahore'],
  ['Sana Malik', '+92 333 5551203', 'sana.malik@example.com', 'Sector F-7/2, Islamabad'],
  ['Hamza Siddiqui', '+92 301 5551204', 'hamza.s@example.com', 'Block 9, Clifton, Karachi'],
  ['Fatima Noor', '+92 345 5551205', 'fatima.noor@example.com', 'Model Town, Lahore'],
  ['Usman Raza', '+92 312 5551206', 'usman.raza@example.com', 'Satellite Town, Rawalpindi'],
  ['Mariam Tariq', '+92 302 5551207', 'mariam.tariq@example.com', 'Phase 2, Hayatabad, Peshawar'],
  ['Danish Iqbal', '+92 322 5551208', 'danish.iqbal@example.com', 'Bahadurabad, Karachi'],
];

function makeOrders(businessId, products) {
  let seed = [...businessId].reduce((a, c) => a + c.charCodeAt(0), 0) * 7919 + 13;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const ages = Array.from({ length: 18 }, () => Math.floor(rnd() * 45)).sort((a, b) => b - a);
  return ages.map((daysAgo, i) => {
    const count = 1 + Math.floor(rnd() * 3);
    const chosen = [];
    while (chosen.length < count) { const p = pick(products); if (!chosen.includes(p)) chosen.push(p); }
    const items = chosen.map((p) => ({ productId: p.id, name: p.name, price: p.price, quantity: 1 + Math.floor(rnd() * 2) }));
    const [name, phone, email, address] = pick(CUSTOMERS);
    const status = daysAgo > 14 ? (rnd() < 0.12 ? 'Cancelled' : 'Delivered')
      : daysAgo > 7 ? pick(['Shipped', 'Delivered', 'Processing'])
      : pick(['Pending', 'Confirmed', 'Processing']);
    return {
      id: `${businessId}_o${i + 1}`, businessId, number: `ORD-${1001 + i}`,
      customer: { name, phone, email, address }, items,
      total: items.reduce((s, it) => s + it.price * it.quantity, 0), status, notes: '',
      createdAt: new Date(Date.now() - daysAgo * 864e5 - Math.floor(rnd() * 10) * 36e5).toISOString(),
    };
  });
}

export const SEED_PRODUCTS = [...PETALS, ...URBAN];
export const SEED_ORDERS = [...makeOrders('b_petals', PETALS), ...makeOrders('b_urban', URBAN)];
