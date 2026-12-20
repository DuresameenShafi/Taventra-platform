export default function ProductImage({ product, className = 'thumb' }) {
  if (product.image) return <img src={product.image} alt={product.name} className={className} />;
  return <div className={`${className} thumb--empty`} role="img" aria-label={product.name}>{product.name.charAt(0)}</div>;
}
