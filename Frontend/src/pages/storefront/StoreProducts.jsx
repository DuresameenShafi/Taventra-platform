import { useMemo } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import useAsync from '../../hooks/useAsync';
import { getStoreProducts } from '../../services/api';
import { formatPrice } from '../../utils/format';
import ProductCard from '../../components/storefront/ProductCard';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import '../../components/storefront/Storefront.css';

const SORTS = {
  featured: ['Featured first', (a, b) => Number(b.featured) - Number(a.featured) || b.createdAt.localeCompare(a.createdAt)],
  newest: ['Newest', (a, b) => b.createdAt.localeCompare(a.createdAt)],
  priceAsc: ['Price: low to high', (a, b) => a.price - b.price],
  priceDesc: ['Price: high to low', (a, b) => b.price - a.price],
  name: ['Name A to Z', (a, b) => a.name.localeCompare(b.name)],
};

export default function StoreProducts() {
  const { business } = useOutletContext();
  const base = `/store/${business.slug}`;
  const { data: products, loading, error, reload } = useAsync(() => getStoreProducts(business.id), [business.id]);
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || 'all';
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'featured';
  const maxPrice = Number(params.get('maxPrice')) || 0;
  const onlyFeatured = params.get('featured') === '1';

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (!value || value === 'all' || (key === 'sort' && value === 'featured')) next.delete(key); else next.set(key, value);
    setParams(next, { replace: true });
  };

  const categories = useMemo(() => [...new Set((products || []).map((p) => p.category))].sort(), [products]);
  const visible = useMemo(() => (products || []).filter((p) =>
    (category === 'all' || p.category === category) && (!onlyFeatured || p.featured) && (!maxPrice || p.price <= maxPrice) &&
    `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(q.trim().toLowerCase())
  ).sort(SORTS[sort][1]), [products, category, onlyFeatured, maxPrice, q, sort]);

  if (loading && !products) return <Spinner label="Loading products" />;
  if (error) return <EmptyState title="Could not load products" text={error} action={<button className="sf-btn" onClick={reload}>Try again</button>} />;

  return (
    <div>
      <h1>Shop</h1>
      <div className="shop-controls">
        <div className="shop-controls__row">
          <input type="search" className="shop-search" placeholder="Search products" aria-label="Search products" value={q} onChange={(e) => setParam('q', e.target.value)} />
          <select className="shop-select" aria-label="Sort products" value={sort} onChange={(e) => setParam('sort', e.target.value)}>
            {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
          </select>
          <label className="toggle"><input type="checkbox" checked={onlyFeatured} onChange={(e) => setParam('featured', e.target.checked ? '1' : '')} /> Featured only</label>
        </div>
        <div className="chips" role="group" aria-label="Filter by category">
          <button className="chip" aria-pressed={category === 'all'} onClick={() => setParam('category', 'all')}>All</button>
          {categories.map((c) => <button key={c} className="chip" aria-pressed={category === c} onClick={() => setParam('category', c)}>{c}</button>)}
          {maxPrice > 0 && <button className="chip" aria-pressed="true" onClick={() => setParam('maxPrice', '')}>Under {formatPrice(maxPrice)} ✕</button>}
        </div>
      </div>
      <p className="result-count" aria-live="polite">{visible.length} {visible.length === 1 ? 'product' : 'products'}</p>
      {visible.length === 0 ? (
        <EmptyState icon={SearchX} title="No products found" text="Try a different search, or clear your filters." action={<button className="sf-btn" onClick={() => setParams({}, { replace: true })}>Clear filters</button>} />
      ) : (
        <div className="pgrid">{visible.map((p) => <ProductCard key={p.id} product={p} base={base} />)}</div>
      )}
    </div>
  );
}
