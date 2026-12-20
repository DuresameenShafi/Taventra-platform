import { Link, useLocation, useOutletContext } from 'react-router-dom';
import { CheckCircle2, ReceiptText } from 'lucide-react';
import { formatPrice } from '../../utils/format';
import EmptyState from '../../components/common/EmptyState';
import '../../components/storefront/Storefront.css';

// The order arrives via router state. A real backend would return a confirmation by an unguessable token.
export default function OrderConfirmation() {
  const { business } = useOutletContext();
  const base = `/store/${business.slug}`;
  const order = useLocation().state?.order;

  if (!order) {
    return <EmptyState icon={ReceiptText} title="No recent order to show" text="If you just placed an order, the store will contact you to confirm it."
      action={<Link className="sf-btn" to={`${base}/products`}>Continue shopping</Link>} />;
  }
  return (
    <div className="confirm">
      <CheckCircle2 size={44} className="confirm__icon" aria-hidden="true" />
      <h1>Thank you, {order.customer.name.split(' ')[0]}</h1>
      <p>Your order <strong>{order.number}</strong> has been received by {business.name}. Its status is <strong>{order.status}</strong>. They will contact you on {order.customer.phone} to confirm delivery.</p>
      <div className="summary confirm__card">
        <ul className="summary__items">
          {order.items.map((i) => <li key={i.productId}><span>{i.name} × {i.quantity}</span><span>{formatPrice(i.price * i.quantity)}</span></li>)}
        </ul>
        <dl><div className="summary__total"><dt>Total to pay on delivery</dt><dd>{formatPrice(order.total)}</dd></div></dl>
        <p><strong>Delivering to:</strong> {order.customer.address}</p>
      </div>
      <Link className="sf-btn" to={`${base}/products`}>Continue shopping</Link>
    </div>
  );
}
