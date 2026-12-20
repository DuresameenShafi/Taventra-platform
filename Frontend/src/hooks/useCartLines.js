import { useEffect, useMemo } from 'react';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { getStoreProducts } from '../services/api';
import useAsync from './useAsync';

// Joins cart items with fresh product data and keeps the cart consistent with stock.
export default function useCartLines(businessId) {
  const { items, reconcile } = useCart();
  const { notify } = useToast();
  const { data: products, loading, error, reload } = useAsync(() => getStoreProducts(businessId), [businessId]);
  const byId = useMemo(() => Object.fromEntries((products || []).map((p) => [p.id, p])), [products]);

  useEffect(() => {
    if (!products) return;
    reconcile(byId).forEach((n) => notify(n, 'error'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);

  const lines = items.filter((i) => byId[i.productId]).map((i) => ({ ...i, product: byId[i.productId] }));
  const subtotal = lines.reduce((s, l) => s + l.product.price * l.quantity, 0);
  return { lines, subtotal, loading: loading && !products, error, reload };
}
