import { useMemo, useState } from 'react';
import { useBusiness } from '../../context/BusinessContext';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import { getProducts, updateProduct } from '../../services/api';
import { stockLevel } from '../../config/constants';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import StatusBadge from '../../components/dashboard/StatusBadge';
import ProductImage from '../../components/products/ProductImage';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import Button from '../../components/common/Button';
import { Boxes, TriangleAlert, PackageX } from 'lucide-react';
import '../../components/dashboard/Dashboard.css';

function StockRow({ product: p, onSave }) {
  const [val, setVal] = useState(String(p.stock));
  const [busy, setBusy] = useState(false);
  const valid = /^\d+$/.test(val);
  const changed = valid && Number(val) !== p.stock;
  const level = stockLevel(p.stock);
  return (
    <tr>
      <td><div className="cell-product"><ProductImage product={p} /><strong>{p.name}</strong></div></td>
      <td>{p.category}</td>
      <td><StatusBadge status={level === 'out' ? 'Out of stock' : level === 'low' ? 'Low stock' : 'In stock'} tone={level === 'out' ? 'cancelled' : level === 'low' ? 'pending' : 'delivered'} /></td>
      <td>
        <div className="stock-edit">
          <input type="number" min="0" step="1" value={val} aria-label={`Stock for ${p.name}`} aria-invalid={!valid} onChange={(e) => setVal(e.target.value)} />
          <Button variant="secondary" disabled={!changed} loading={busy} onClick={async () => { setBusy(true); await onSave(p, Number(val)); setBusy(false); }}>Update</Button>
        </div>
      </td>
    </tr>
  );
}

export default function Inventory() {
  const { activeBusiness: b } = useBusiness();
  const { notify } = useToast();
  const { data: products, loading, error, reload } = useAsync(() => getProducts(b.id), [b.id]);
  const [filter, setFilter] = useState('all');

  const counts = useMemo(() => {
    const c = { ok: 0, low: 0, out: 0 };
    (products || []).forEach((p) => { c[stockLevel(p.stock)] += 1; });
    return c;
  }, [products]);
  const rows = useMemo(() => (products || []).filter((p) => filter === 'all' || stockLevel(p.stock) === filter).sort((a, b2) => a.stock - b2.stock), [products, filter]);

  const save = async (p, stock) => {
    try { await updateProduct(p.id, { stock }); notify(`${p.name} stock set to ${stock}.`); reload(); }
    catch (e) { notify(e.message, 'error'); }
  };

  if (loading && !products) return <Spinner label="Loading inventory" />;
  if (error) return <EmptyState title="Could not load inventory" text={error} action={<Button onClick={reload}>Try again</Button>} />;
  if (products.length === 0) return <div><PageHeader title="Inventory" /><EmptyState icon={Boxes} title="No products to track" text="Add products first, then manage their stock here." action={<Button to="/dashboard/products">Go to products</Button>} /></div>;

  return (
    <div>
      <PageHeader title="Inventory" subtitle="Low stock means 5 or fewer units left." />
      <div className="stat-grid">
        <StatCard icon={Boxes} label="In stock" value={counts.ok} />
        <StatCard icon={TriangleAlert} label="Low stock" value={counts.low} tone={counts.low ? 'warn' : undefined} />
        <StatCard icon={PackageX} label="Out of stock" value={counts.out} tone={counts.out ? 'danger' : undefined} />
      </div>
      <div className="tabs" role="group" aria-label="Filter by stock level">
        {[['all', 'All'], ['low', 'Low stock'], ['out', 'Out of stock']].map(([k, label]) => (
          <button key={k} className={`tab ${filter === k ? 'is-active' : ''}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}</button>
        ))}
      </div>
      {rows.length === 0 ? <EmptyState title="Nothing here" text="No products match this filter." /> : (
        <div className="table-wrap card card--flush"><table className="table">
          <thead><tr><th>Product</th><th>Category</th><th>Level</th><th>Update stock</th></tr></thead>
          <tbody>{rows.map((p) => <StockRow key={`${p.id}-${p.stock}`} product={p} onSave={save} />)}</tbody>
        </table></div>
      )}
    </div>
  );
}
