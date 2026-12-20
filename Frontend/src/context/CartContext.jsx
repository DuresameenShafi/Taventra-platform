import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

// One cart per business. Stores only { productId, quantity }; names, prices and
// stock are always read fresh from the product service, never trusted from storage.
const CartContext = createContext(null);
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } };

export function CartProvider({ businessId, children }) {
  const key = `taventra.cart.${businessId}`;
  const [items, setItems] = useState(() => read(key));
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(items)); } catch { /* storage full or blocked */ } }, [items, key]);

  const add = useCallback((product, qty = 1) => {
    if (product.stock <= 0) return { ok: false, message: `${product.name} is out of stock.` };
    const cur = items.find((i) => i.productId === product.id)?.quantity || 0;
    if (cur >= product.stock) return { ok: false, message: `You already have all ${product.stock} available in your cart.` };
    const next = Math.min(cur + qty, product.stock);
    setItems((list) => cur
      ? list.map((i) => (i.productId === product.id ? { ...i, quantity: next } : i))
      : [...list, { productId: product.id, quantity: next }]);
    return { ok: true, capped: cur + qty > product.stock };
  }, [items]);

  const setQty = useCallback((productId, qty, max) => {
    const q = Math.max(1, Math.min(qty, max));
    setItems((list) => list.map((i) => (i.productId === productId ? { ...i, quantity: q } : i)));
  }, []);
  const remove = useCallback((productId) => setItems((l) => l.filter((i) => i.productId !== productId)), []);
  const clear = useCallback(() => setItems([]), []);

  // Drops unavailable items and trims quantities to current stock. Returns messages for the customer.
  const reconcile = useCallback((byId) => {
    const notes = [], next = [];
    items.forEach((i) => {
      const p = byId[i.productId];
      if (!p || p.stock <= 0) { notes.push(`${p?.name || 'An item'} is no longer available and was removed from your cart.`); return; }
      if (i.quantity > p.stock) { notes.push(`${p.name}: only ${p.stock} left, so the quantity was reduced.`); next.push({ ...i, quantity: p.stock }); return; }
      next.push(i);
    });
    if (notes.length) setItems(next);
    return notes;
  }, [items]);

  const count = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items]);
  return <CartContext.Provider value={{ items, count, add, setQty, remove, clear, reconcile }}>{children}</CartContext.Provider>;
}
export const useCart = () => useContext(CartContext);
