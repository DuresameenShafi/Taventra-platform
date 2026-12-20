import { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { PackageX } from 'lucide-react';
import useAsync from '../../hooks/useAsync';
import { getStoreProduct, getStoreProducts } from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { formatPrice, availability } from '../../utils/format';
import StoreImage from '../../components/storefront/StoreImage';
import ProductCard from '../../components/storefront/ProductCard';
import QuantityStepper from '../../components/storefront/QuantityStepper';
import Section from '../../components/storefront/Section';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import '../../components/storefront/Storefront.css';

function Gallery({ product }) {
  const imgs = product.images?.length ? product.images : product.image ? [product.image] : [];
  const [i, setI] = useState(0);
  const current = imgs.length ? { ...product, image: imgs[i] } : product;
  return (
    <div className="gallery">
      <div className="gallery__main"><StoreImage product={current} /></div>
      {imgs.length > 1 && (
        <div className="gallery__thumbs">
          {imgs.map((src, n) => (
            <button key={n} aria-label={`Show image ${n + 1}`} aria-current={n === i} onClick={() => setI(n)}><img src={src} alt="" /></button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProductDetail() {
  const { business } = useOutletContext();
  const { productId } = useParams();
  const base = `/store/${business.slug}`;
  const { add } = useCart();
  const { notify } = useToast();
  const [qty, setQty] = useState(1);
  const { data, loading, error, reload } = useAsync(async () => {
    const [product, all] = await Promise.all([getStoreProduct(business.id, productId), getStoreProducts(business.id)]);
    return { product, all };
  }, [business.id, productId]);

  if (loading && !data) return <Spinner label="Loading product" />;
  if (error) return <EmptyState title="Could not load this product" text={error} action={<button className="sf-btn" onClick={reload}>Try again</button>} />;
  const { product, all } = data;
  if (!product) return <EmptyState icon={PackageX} title="Product not found" text="It may have been removed or is no longer for sale." action={<Link className="sf-btn" to={`${base}/products`}>Back to shop</Link>} />;

  const a = availability(product.stock);
  const sameCategory = all.filter((p) => p.id !== product.id && p.category === product.category);
  const related = [...sameCategory, ...all.filter((p) => p.id !== product.id && p.category !== product.category)].slice(0, 4);

  const onAdd = () => {
    const r = add(product, qty);
    if (!r.ok) return notify(r.message, 'error');
    notify(r.capped ? `Added to cart. Only ${product.stock} are available, so that is your maximum.` : `${qty} × ${product.name} added to your cart.`);
  };

  return (
    <div>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to={`${base}/products`}>Shop</Link> / <Link to={`${base}/products?category=${encodeURIComponent(product.category)}`}>{product.category}</Link> / {product.name}
      </nav>
      <div className="detail">
        <Gallery key={product.id} product={product} />
        <div className="detail__info">
          <h1>{product.name}</h1>
          <p className="detail__price">{formatPrice(product.price)}</p>
          <p><span className={`avail avail--${a.tone}`}>{a.label}</span></p>
          <p>{product.description}</p>
          <div className="detail__buy">
            {product.stock > 0 && <QuantityStepper value={qty} max={product.stock} onChange={setQty} />}
            <button className="sf-btn" disabled={product.stock <= 0} onClick={onAdd}>{product.stock <= 0 ? 'Out of stock' : 'Add to cart'}</button>
          </div>
          <Link to={`${base}/cart`} className="sf-btn sf-btn--outline">Go to cart</Link>
        </div>
      </div>
      {related.length > 0 && (
        <Section title="You may also like">
          <div className="pgrid">{related.map((p) => <ProductCard key={p.id} product={p} base={base} />)}</div>
        </Section>
      )}
    </div>
  );
}
