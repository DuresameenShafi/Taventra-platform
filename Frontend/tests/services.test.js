import { describe, it, expect } from 'vitest';
import { getProducts, getStoreProducts, getOrders, createOrder, getAnalytics, getChatbotResponse,
  registerBusiness, getBusinessBySlug, updateStoreSettings, updateStoreBranding, signup, login } from '../src/services/api';

const cust = { name: 'Test Buyer', phone: '+92 300 1234567', email: 'buyer@example.com', address: 'House 1, Street 2, Karachi' };

describe('multi-tenant data isolation', () => {
  it('products and orders are scoped to their business', async () => {
    const [pp, up] = [await getProducts('b_petals'), await getProducts('b_urban')];
    expect(pp.length).toBeGreaterThan(0); expect(up.length).toBeGreaterThan(0);
    expect(pp.every((p) => p.businessId === 'b_petals')).toBe(true);
    expect(up.every((p) => p.businessId === 'b_urban')).toBe(true);
    const [po, uo] = [await getOrders('b_petals'), await getOrders('b_urban')];
    expect(po.every((o) => o.businessId === 'b_petals')).toBe(true);
    expect(uo.every((o) => o.businessId === 'b_urban')).toBe(true);
    expect(new Set([...po, ...uo].map((o) => o.id)).size).toBe(po.length + uo.length);
  });

  it("checkout cannot buy another business's product", async () => {
    const urbanProduct = (await getProducts('b_urban'))[0];
    await expect(createOrder('b_petals', { customer: cust, items: [{ productId: urbanProduct.id, quantity: 1 }] }))
      .rejects.toThrow(/no longer available/i);
  });

  it('analytics for a new business never include demo data', async () => {
    const owner = await signup({ name: 'Zed', email: 'zed@example.com', password: 'secret12' });
    const biz = await registerBusiness(owner.id, { name: 'Zed Shop', type: 'ecommerce', description: 'Things Zed sells.', email: 'z@example.com', phone: '+92 300 0000000' });
    const a = await getAnalytics(biz.id, { days: 30 });
    expect(a.orderCount).toBe(0); expect(a.revenue).toBe(0); expect(a.productCount).toBe(0); expect(a.bestSellers).toEqual([]);
    expect(await getOrders(biz.id)).toEqual([]);
  });
});

describe('business registration', () => {
  it('creates unique ids and slugs, workspace defaults, and starts as Draft', async () => {
    const a = await registerBusiness('u_demo', { name: 'Petals & Pearl', type: 'ecommerce', description: 'Duplicate name test.', email: 'a@example.com', phone: '+92 300 1111111' });
    const b = await registerBusiness('u_demo', { name: 'Petals & Pearl', type: 'ecommerce', description: 'Duplicate name test.', email: 'b@example.com', phone: '+92 300 2222222' });
    expect(a.slug).toBe('petals-and-pearl-2'); expect(b.slug).toBe('petals-and-pearl-3');
    expect(new Set([a.id, b.id, 'b_petals']).size).toBe(3);
    for (const x of [a, b]) {
      expect(x.storeSettings.published).toBe(false);
      expect(x.chatbotConfig.enabled).toBe(true);
      expect(x.dashboardConfig.modules.length).toBeGreaterThan(3);
    }
    expect((await getBusinessBySlug('petals-and-pearl')).id).toBe('b_petals');
    expect((await getBusinessBySlug('petals-and-pearl-2')).id).toBe(a.id);
  });

  it('rejects duplicate signup emails and bad logins', async () => {
    await signup({ name: 'A', email: 'dup@example.com', password: 'secret12' });
    await expect(signup({ name: 'B', email: 'DUP@example.com', password: 'secret12' })).rejects.toThrow(/already exists/i);
    await expect(login({ email: 'dup@example.com', password: 'wrong' })).rejects.toThrow(/incorrect/i);
  });
});

describe('orders, stock and publish state', () => {
  it('server side re-prices the order, decrements stock, and cancelling restores it', async () => {
    const p = (await getStoreProducts('b_petals')).find((x) => x.stock >= 3);
    const order = await createOrder('b_petals', { customer: cust, items: [{ productId: p.id, quantity: 2, price: 1 }] });
    expect(order.total).toBe(p.price * 2); // client-sent price ignored
    expect(order.businessId).toBe('b_petals'); expect(order.status).toBe('Pending');
    expect((await getProducts('b_petals')).find((x) => x.id === p.id).stock).toBe(p.stock - 2);
    const { updateOrderStatus } = await import('../src/services/api');
    await updateOrderStatus(order.id, 'Cancelled');
    expect((await getProducts('b_petals')).find((x) => x.id === p.id).stock).toBe(p.stock);
  });

  it('refuses to oversell', async () => {
    const p = (await getStoreProducts('b_petals')).find((x) => x.stock > 0);
    await expect(createOrder('b_petals', { customer: cust, items: [{ productId: p.id, quantity: p.stock + 1 }] })).rejects.toThrow(/only \d+/i);
  });

  it('a draft (unpublished) store does not accept orders; publishing re-opens it', async () => {
    const p = (await getStoreProducts('b_petals'))[0];
    await updateStoreSettings('b_petals', { published: false });
    await expect(createOrder('b_petals', { customer: cust, items: [{ productId: p.id, quantity: 1 }] })).rejects.toMatchObject({ code: 'STORE_CLOSED' });
    await updateStoreSettings('b_petals', { published: true });
    await expect(createOrder('b_petals', { customer: cust, items: [{ productId: p.id, quantity: 1 }] })).resolves.toMatchObject({ businessId: 'b_petals' });
  });

  it('branding save is atomic, keeps the slug, and cannot flip published', async () => {
    const before = await getBusinessBySlug('urban-nook');
    const after = await updateStoreBranding('b_urban', { profile: { name: 'Urban Nook Renamed', logo: 'data:image/png;base64,AAAA' }, settings: { tagline: 'Hello', brandColor: '#112233', published: false } });
    expect(after.slug).toBe(before.slug);
    expect(after.name).toBe('Urban Nook Renamed'); expect(after.logo).toMatch(/^data:image/);
    expect(after.storeSettings.tagline).toBe('Hello'); expect(after.storeSettings.brandColor).toBe('#112233');
    expect(after.storeSettings.published).toBe(true);
    await expect(updateStoreBranding('b_urban', { profile: { name: 'x' } })).rejects.toThrow(/at least 2/i);
  });
});

describe('business-specific chatbot', () => {
  const ask = (id, q, ctx) => getChatbotResponse(id, q, ctx);

  it('only ever recommends products from its own business', async () => {
    const urbanIds = new Set((await getProducts('b_urban')).map((p) => p.id));
    const petalIds = new Set((await getProducts('b_petals')).map((p) => p.id));
    for (const q of ['What products are available?', 'Can you recommend a gift under Rs. 2000?', 'best sellers', 'show me something cheap']) {
      const pr = (await ask('b_petals', q)).products; const ur = (await ask('b_urban', q)).products;
      expect(pr.every((p) => petalIds.has(p.id))).toBe(true);
      expect(ur.every((p) => urbanIds.has(p.id))).toBe(true);
    }
  });

  it('answers budget questions with in-stock products at or under the budget', async () => {
    const r = await ask('b_petals', 'Can you recommend a gift under Rs. 2000?');
    expect(r.products.length).toBeGreaterThan(0);
    expect(r.products.every((p) => p.price <= 2000 && p.stock > 0)).toBe(true);
  });

  it('gives accurate price and availability', async () => {
    const prods = await getProducts('b_urban');
    const out = prods.find((p) => p.stock === 0);
    const r = await ask('b_urban', `Is the ${out.name} in stock?`);
    expect(r.text).toMatch(/out of stock/i);
    const priced = await ask('b_urban', 'How much is the Bamboo Cutting Board?');
    expect(priced.text).toMatch(/1,600/);
  });

  it('answers FAQs from each business own FAQ text, and does not invent policies', async () => {
    const p = await ask('b_petals', 'What are your delivery options?'); const u = await ask('b_urban', 'What are your delivery options?');
    expect(p.text).toMatch(/2 working days/); expect(u.text).toMatch(/1 to 2 working days/);
    const owner = await signup({ name: 'Y', email: 'y@example.com', password: 'secret12' });
    const biz = await registerBusiness(owner.id, { name: 'Bare Shop', type: 'ecommerce', description: 'No FAQs configured here.', email: 'bare@example.com', phone: '+92 300 7777777' });
    const none = await ask(biz.id, 'What is your returns policy?');
    expect(none.text).toMatch(/don't have details/i); expect(none.text).toMatch(/bare@example.com/);
    expect(none.text).not.toMatch(/working days|7 days/);
  });

  it('refuses when the assistant is disabled and for unknown stores', async () => {
    const { updateChatbotConfig } = await import('../src/services/api');
    await updateChatbotConfig('b_petals', { enabled: false });
    await expect(ask('b_petals', 'hi')).rejects.toThrow(/turned off/i);
    await expect(ask('b_nope', 'hi')).rejects.toThrow(/not be found/i);
  });
});
