import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AssistantConfigurationError,
  generateAssistantReply,
} from './aiProxy.js';

const business = {
  id: 'business-1',
  name: 'Pearl Shop',
  type: 'ecommerce',
  description: 'Handmade jewellery.',
  email: 'hello@example.com',
  phone: '555-0100',
  storeSettings: {},
};
const cfg = {
  enabled: true,
  name: 'Pearl helper',
  about: 'Handmade jewellery shop.',
  faqs: [{ question: 'How long is delivery?', answer: 'Delivery takes three days.' }],
};
const product = {
  id: 'product-1',
  name: 'Pearl Studs',
  description: 'Freshwater pearls on silver.',
  category: 'Earrings',
  price: 1800,
  stock: 7,
  featured: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};
const data = {
  business,
  cfg,
  products: [product],
  orders: [{ status: 'Confirmed', customer: { email: 'private@example.com' }, items: [{ productId: product.id, quantity: 2 }] }],
};

test('keeps exact product price and stock answers on the existing path', async () => {
  let serviceCalled = false;
  const reply = await generateAssistantReply('How much are Pearl Studs?', data, undefined, {
    fetchImpl: async () => { serviceCalled = true; },
  });

  assert.match(reply.text, /Rs\. 1,800/);
  assert.match(reply.text, /in stock/);
  assert.equal(serviceCalled, false);
});

test('forwards only business-scoped public facts and filters product IDs', async () => {
  let forwarded;
  const reply = await generateAssistantReply('What kind of atmosphere does this brand represent?', data, undefined, {
    env: { AI_SERVICE_URL: 'http://127.0.0.1:8000', AI_SERVICE_TOKEN: 'test-token' },
    fetchImpl: async (_url, options) => {
      forwarded = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({
          text: 'Handmade jewellery with a classic style.',
          productIds: ['product-1', 'another-business-product'],
          suggestions: ['What is the price?'],
        }),
      };
    },
  });

  assert.equal(forwarded.business.name, 'Pearl Shop');
  assert.equal(forwarded.products[0].id, 'product-1');
  assert.equal(JSON.stringify(forwarded).includes('private@example.com'), false);
  assert.deepEqual(reply.products.map((item) => item.id), ['product-1']);
  assert.deepEqual(reply.suggestions, ['What is the price?']);
});

test('reports missing Python service configuration explicitly', async () => {
  await assert.rejects(
    generateAssistantReply('What kind of atmosphere does this brand represent?', data, undefined, {
      env: {},
    }),
    AssistantConfigurationError,
  );
});

test('reports Python service failures as an upstream error', async () => {
  await assert.rejects(
    generateAssistantReply('What kind of atmosphere does this brand represent?', data, undefined, {
      env: { AI_SERVICE_URL: 'http://127.0.0.1:8000', AI_SERVICE_TOKEN: 'test-token' },
      fetchImpl: async () => { throw new Error('connection refused'); },
    }),
    /Could not reach the AI service/,
  );
});

test('reports an unavailable Python AI provider explicitly', async () => {
  await assert.rejects(
    generateAssistantReply('What kind of atmosphere does this brand represent?', data, undefined, {
      env: { AI_SERVICE_URL: 'http://127.0.0.1:8000', AI_SERVICE_TOKEN: 'test-token' },
      fetchImpl: async () => ({ ok: false, status: 503 }),
    }),
    AssistantConfigurationError,
  );
});
