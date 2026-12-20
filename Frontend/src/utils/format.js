import { LOW_STOCK_THRESHOLD } from '../config/constants';
export const formatPrice = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;
export const formatDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const availability = (stock) =>
  stock <= 0 ? { label: 'Out of stock', tone: 'out' }
    : stock <= LOW_STOCK_THRESHOLD ? { label: `Only ${stock} left`, tone: 'low' }
    : { label: 'In stock', tone: 'ok' };
