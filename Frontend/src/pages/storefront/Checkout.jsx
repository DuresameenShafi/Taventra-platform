import { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import useCartLines from '../../hooks/useCartLines';
import useForm from '../../hooks/useForm';
import { createOrder } from '../../services/api';
import { required, minLength, email, phone } from '../../utils/validators';
import { formatPrice } from '../../utils/format';
import FormField from '../../components/common/FormField';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import '../../components/storefront/Storefront.css';

const rules = {
  name: [required('Enter your full name.')],
  phone: [required('Enter a phone number.'), phone()],
  email: [required('Enter your email.'), email()],
  address: [required('Enter your delivery address.'), minLength(10, 'Include street, area and city.')],
};

export default function Checkout() {
  const { business } = useOutletContext();
  const base = `/store/${business.slug}`;
  const navigate = useNavigate();
  const { clear } = useCart();
  const { lines, subtotal, loading, error, reload } = useCartLines(business.id);
  const { values, errors, handleChange, validate } = useForm({ name: '', phone: '', email: '', address: '', notes: '' }, rules);
  const [placing, setPlacing] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [closed, setClosed] = useState(false);

  if (loading) return <Spinner label="Loading checkout" />;
  if (error) return <EmptyState title="Could not load checkout" text={error} action={<button className="sf-btn" onClick={reload}>Try again</button>} />;
  if (lines.length === 0 && !placing) {
    return <EmptyState icon={ShoppingBag} title="Your cart is empty" text="Add something to your cart before checking out." action={<Link className="sf-btn" to={`${base}/products`}>Browse the shop</Link>} />;
  }

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) return;
    setPlacing(true);
    try {
      const order = await createOrder(business.id, {
        customer: { name: values.name, phone: values.phone, email: values.email, address: values.address },
        notes: values.notes, items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
      });
      clear();
      navigate(`${base}/order/confirmed`, { replace: true, state: { order } });
    } catch (err) {
      setSubmitError(err.message);
      setClosed(err.code === 'STORE_CLOSED');
      reload(); // refresh stock; the cart trims itself if needed
      setPlacing(false);
    }
  };

  return (
    <div>
      <h1>Checkout</h1>
      <div className="cart">
        <form className="sf-form" onSubmit={onSubmit} noValidate>
          {submitError && <div className="form-alert" role="alert">{submitError}{closed ? '' : ' Your cart has been updated, so please review it and try again.'}</div>}
          <h2>Your details</h2>
          <FormField label="Full name" name="name" autoComplete="name" value={values.name} onChange={handleChange} error={errors.name} />
          <div className="form-row">
            <FormField label="Phone number" name="phone" type="tel" autoComplete="tel" value={values.phone} onChange={handleChange} error={errors.phone} />
            <FormField label="Email" name="email" type="email" autoComplete="email" value={values.email} onChange={handleChange} error={errors.email} />
          </div>
          <FormField as="textarea" label="Delivery address" name="address" autoComplete="street-address" value={values.address} onChange={handleChange} error={errors.address} />
          <FormField as="textarea" label="Order notes (optional)" name="notes" value={values.notes} onChange={handleChange} />
          <button type="submit" className="sf-btn" disabled={placing}>{placing ? 'Placing order…' : `Place order · ${formatPrice(subtotal)}`}</button>
          <p className="muted small">No payment is taken online. This is a prototype order and nothing is charged.</p>
        </form>

        <aside className="summary" aria-label="Order summary">
          <h2>Order summary</h2>
          <ul className="summary__items">
            {lines.map(({ product: p, quantity }) => (
              <li key={p.id}><span>{p.name} × {quantity}</span><span>{formatPrice(p.price * quantity)}</span></li>
            ))}
          </ul>
          <dl>
            <div><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
            <div className="summary__total"><dt>Total</dt><dd>{formatPrice(subtotal)}</dd></div>
          </dl>
          <Link to={`${base}/cart`}>Edit cart</Link>
        </aside>
      </div>
    </div>
  );
}
