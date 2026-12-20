import { Link, useOutletContext } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import useCartLines from '../../hooks/useCartLines';
import { formatPrice } from '../../utils/format';
import StoreImage from '../../components/storefront/StoreImage';
import QuantityStepper from '../../components/storefront/QuantityStepper';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import '../../components/storefront/Storefront.css';

export default function Cart() {
  const { business } = useOutletContext();
  const base = `/store/${business.slug}`;
  const { setQty, remove } = useCart();
  const { lines, subtotal, loading, error, reload } = useCartLines(business.id);

  if (loading) return <Spinner label="Loading your cart" />;
  if (error) return <EmptyState title="Could not load your cart" text={error} action={<button className="sf-btn" onClick={reload}>Try again</button>} />;
  if (lines.length === 0) {
    return <EmptyState icon={ShoppingBag} title="Your cart is empty" text="Browse the shop and add something you like." action={<Link className="sf-btn" to={`${base}/products`}>Start shopping</Link>} />;
  }

  return (
    <div>
      <h1>Your cart</h1>
      <div className="cart">
        <div className="cart__lines">
          {lines.map(({ product: p, quantity }) => (
            <div className="cline" key={p.id}>
              <Link to={`${base}/product/${p.id}`}><StoreImage product={p} /></Link>
              <div>
                <h3><Link to={`${base}/product/${p.id}`}>{p.name}</Link></h3>
                <p className="cline__unit">{formatPrice(p.price)} each</p>
                <div className="cline__controls">
                  <QuantityStepper label={`Quantity of ${p.name}`} value={quantity} max={p.stock} onChange={(q) => setQty(p.id, q, p.stock)} />
                  <button className="link-danger" onClick={() => remove(p.id)} aria-label={`Remove ${p.name}`}>Remove</button>
                </div>
              </div>
              <div className="cline__total">{formatPrice(p.price * quantity)}</div>
            </div>
          ))}
        </div>
        <aside className="summary" aria-label="Order summary">
          <h2>Summary</h2>
          <dl>
            <div><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
            <div className="summary__total"><dt>Total</dt><dd>{formatPrice(subtotal)}</dd></div>
          </dl>
          <Link to={`${base}/checkout`} className="sf-btn">Proceed to checkout</Link>
          <p>You pay no money online. You'll enter your delivery details on the next step.</p>
        </aside>
      </div>
    </div>
  );
}
