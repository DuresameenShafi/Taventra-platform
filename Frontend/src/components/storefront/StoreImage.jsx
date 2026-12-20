export default function StoreImage({ product, className = '' }) {
  if (product.image) return <img src={product.image} alt={product.name} className={`sf-img ${className}`} loading="lazy" />;
  return <div className={`sf-img sf-img--empty ${className}`} role="img" aria-label={product.name}><span>{product.name.charAt(0)}</span></div>;
}
