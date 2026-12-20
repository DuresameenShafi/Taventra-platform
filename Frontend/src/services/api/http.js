const BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

// The login lives in an httpOnly cookie, so every request sends credentials: 'include'
async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new Error('Cannot reach the server.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.message || 'Request failed.');
    e.status = res.status;
    e.code = data.code; // e.g. STORE_CLOSED, used by Checkout
    throw e;
  }
  return data;
}
const nullOn404 = async (fn) => {
  try { return await fn(); } catch (e) { if (e.status === 404) return null; throw e; }
};

// ---- Auth ----
export const signup = ({ name, email, password }) =>
  request('/auth/signup', { method: 'POST', body: { name, email, password } });
export const login = ({ email, password }) =>
  request('/auth/login', { method: 'POST', body: { email, password } });
export const getMe = () => request('/auth/me');
export const logoutRequest = () => request('/auth/logout', { method: 'POST' });
export const requestPasswordReset = (arg) =>
  request('/auth/forgot-password', { method: 'POST', body: { email: typeof arg === 'string' ? arg : arg?.email } });
export const resetPassword = ({ token, password }) =>
  request('/auth/reset-password', { method: 'POST', body: { token, password } });

// ---- Businesses ----
export const registerBusiness = (_ownerId, form) => request('/businesses', { method: 'POST', body: form });
export const getBusinessesByOwner = (_ownerId) => request('/businesses');
export const getBusinessById = (id) => nullOn404(() => request(`/businesses/${id}`));
export const getBusinessBySlug = (slug) => nullOn404(() => request(`/store/${slug}`));
export const updateStoreSettings = (businessId, settings) =>
  request(`/businesses/${businessId}/settings`, { method: 'PATCH', body: settings });
export const updateChatbotConfig = (businessId, config) =>
  request(`/businesses/${businessId}/chatbot`, { method: 'PATCH', body: config });
export const updateStoreBranding = (businessId, { profile = {}, settings = {} }) =>
  request(`/businesses/${businessId}/branding`, { method: 'PATCH', body: { profile, settings } });

// ---- Products (owner) ----
export const getProducts = (businessId) => request(`/businesses/${businessId}/products`);
export const getProductById = (businessId, id) =>
  nullOn404(() => request(`/businesses/${businessId}/products/${id}`));
export const createProduct = (businessId, data) =>
  request(`/businesses/${businessId}/products`, { method: 'POST', body: data });
export const updateProduct = (id, data) => request(`/products/${id}`, { method: 'PUT', body: data });
export const deleteProduct = async (id) => { await request(`/products/${id}`, { method: 'DELETE' }); return true; };

// ---- Storefront (public) ----
export const getStoreProducts = (businessId) =>
  request(`/public/businesses/${businessId}/products`);
export const getStoreProduct = (businessId, id) =>
  nullOn404(() => request(`/public/businesses/${businessId}/products/${id}`));
export const getBestSellers = (businessId, limit = 4) =>
  request(`/public/businesses/${businessId}/best-sellers?limit=${limit}`);

// ---- Orders ----
export const getOrders = (businessId) => request(`/businesses/${businessId}/orders`);
export const createOrder = (businessId, payload) =>
  request(`/public/businesses/${businessId}/orders`, { method: 'POST', body: payload });
export const updateOrderStatus = (orderId, status) =>
  request(`/orders/${orderId}/status`, { method: 'PATCH', body: { status } });

// ---- Analytics (owner) ----
export const getAnalytics = (businessId, { days = 30 } = {}) =>
  request(`/businesses/${businessId}/analytics?days=${days}`);

// ---- Storefront chatbot (public) ----
export const getChatbotResponse = (businessId, message, context = {}) =>
  request(`/public/businesses/${businessId}/chat`, { method: 'POST', body: { message, context } });