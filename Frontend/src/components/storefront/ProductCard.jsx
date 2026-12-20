import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { formatPrice, availability } from '../../utils/format';
import StoreImage from './StoreImage';

export default function ProductCard({ product, base }) {
  const { add } = useCart();
  const { notify } = useToast();
  const a = availability(product.stock);
  const onAdd = () => {
    const r = add(product, 1);
    notify(r.ok ? `${product.name} added to your cart.` : r.message, r.ok ? 'success' : 'error');
  };
  return (
    <article className="pcard">
      <Link to={`${base}/product/${product.id}`} className="pcard__link">
        <StoreImage product={product} />
        <div className="pcard__body">
          <span className="pcard__cat">{product.category}</span>
          <h3>{product.name}</h3>
          <p className="pcard__desc">{product.description}</p>
          <div className="pcard__row"><strong>{formatPrice(product.price)}</strong><span className={`avail avail--${a.tone}`}>{a.label}</span></div>
        </div>
      </Link>
      <button className="sf-btn sf-btn--block" disabled={product.stock <= 0} onClick={onAdd}>
        {product.stock <= 0 ? 'Out of stock' : 'Add to cart'}
      </button>
    </article>
  );
}
