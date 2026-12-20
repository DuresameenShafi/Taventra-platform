// Demo seed. Products/orders for these businesses arrive in Phase 3.
// The demo password is stored in plain text ONLY because this is a throwaway
// prototype. A real backend must hash passwords (e.g. argon2/bcrypt).
const SUGGESTED = ['What products are available?', 'Can you recommend a gift under Rs. 2000?', 'What are your delivery options?', 'Can I customize this product?'];
const defaults = (name) => ({
  storeSettings: { published: true, brandColor: '#0f4c3a', tagline: '', banner: '', contactEmail: '', contactPhone: '' },
  dashboardConfig: { modules: ['overview', 'products', 'orders', 'inventory', 'analytics', 'assistant', 'store'] },
  chatbotConfig: {
    enabled: true, name: `${name} assistant`, welcomeMessage: `Hi! I can help you find products at ${name}.`,
    about: '', faqs: [], suggestedQuestions: SUGGESTED,
    appearance: { position: 'right', color: '#0f4c3a' },
  },
});

export const SEED_USERS = [
  { id: 'u_demo', name: 'Demo Owner', email: 'demo@taventra.app', password: 'demo1234' },
];

export const SEED_BUSINESSES = [
  {
    id: 'b_petals', ownerId: 'u_demo', name: 'Petals & Pearl', slug: 'petals-and-pearl', type: 'ecommerce',
    description: 'Handmade jewellery crafted in small batches from freshwater pearls and recycled silver.',
    email: 'hello@petalsandpearl.example', phone: '+92 300 1112233', address: 'Karachi, Pakistan', logo: '',
    createdAt: '2026-01-12T09:00:00.000Z', ...defaults('Petals & Pearl'),
  },
  {
    id: 'b_urban', ownerId: 'u_demo', name: 'Urban Nook', slug: 'urban-nook', type: 'ecommerce',
    description: 'Everyday home, lifestyle and gadget essentials delivered across Pakistan.',
    email: 'support@urbannook.example', phone: '+92 321 4445566', address: 'Lahore, Pakistan', logo: '',
    createdAt: '2026-02-03T09:00:00.000Z', ...defaults('Urban Nook'),
  },
];

export { defaults as buildBusinessDefaults };

// Demo FAQs. Owners edit these in Dashboard > AI assistant. The mock chatbot answers
// delivery, payment, returns and customization questions ONLY from these entries.
export const SEED_CHATBOT = {
  b_petals: {
    suggestedQuestions: SUGGESTED,
    faqs: [
      { id: 'f1', question: 'What are your delivery options?', answer: 'We ship across Pakistan with courier partners. Orders are dispatched within 2 working days and usually arrive in 3 to 5 working days.' },
      { id: 'f2', question: 'Can I customize or personalize a product?', answer: 'Yes, we can add initials or a short engraving to most silver pieces. Message us after placing your order and we will confirm the details.' },
      { id: 'f3', question: 'How can I pay?', answer: 'Payment is cash on delivery. You do not pay anything online when you place your order.' },
      { id: 'f4', question: 'What is your returns policy?', answer: 'Unworn jewellery can be returned within 7 days of delivery. Personalized pieces cannot be returned.' },
    ],
  },
  b_urban: {
    suggestedQuestions: SUGGESTED,
    faqs: [
      { id: 'f1', question: 'What are your delivery options?', answer: 'We deliver nationwide through courier partners. Orders are dispatched within 1 to 2 working days and take 2 to 4 working days to arrive.' },
      { id: 'f2', question: 'Can I customize or personalize a product?', answer: 'Most items are sold as listed and cannot be customized. For bulk or gift orders, contact us and we will see what we can do.' },
      { id: 'f3', question: 'How can I pay?', answer: 'Payment is cash on delivery. You do not pay anything online when you place your order.' },
      { id: 'f4', question: 'What is your returns policy?', answer: 'Unused items can be returned within 7 days of delivery in their original packaging.' },
    ],
  },
};
