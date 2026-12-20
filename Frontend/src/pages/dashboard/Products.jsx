import { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Package } from 'lucide-react';
import { useBusiness } from '../../context/BusinessContext';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import { getProducts, createProduct, updateProduct, deleteProduct } from '../../services/api';
import { formatPrice } from '../../utils/format';
import { stockLevel } from '../../config/constants';
import PageHeader from '../../components/dashboard/PageHeader';
import StatusBadge from '../../components/dashboard/StatusBadge';
import ProductImage from '../../components/products/ProductImage';
import ProductForm from '../../components/products/ProductForm';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import Button from '../../components/common/Button';
import '../../components/dashboard/Dashboard.css';

const SORTS = {
  newest: ['Newest first', (a, b) => b.createdAt.localeCompare(a.createdAt)],
  name: ['Name A to Z', (a, b) => a.name.localeCompare(b.name)],
  priceAsc: ['Price: low to high', (a, b) => a.price - b.price],
  priceDesc: ['Price: high to low', (a, b) => b.price - a.price],
  stockAsc: ['Stock: low to high', (a, b) => a.stock - b.stock],
};
const STOCK_TONE = { ok: 'delivered', low: 'pending', out: 'cancelled' };
const STOCK_LABEL = (s) => (s <= 0 ? 'Out of stock' : `${s} in stock`);

export default function Products() {
  const { activeBusiness: b } = useBusiness();
  const { notify } = useToast();
  const { data: products, loading, error, reload } = useAsync(() => getProducts(b.id), [b.id]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [sort, setSort] = useState('newest');
  const [editing, setEditing] = useState(null); // null = closed, {} = new product, product = edit
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const categories = useMemo(() => [...new Set((products || []).map((p) => p.category))].sort(), [products]);
  const visible = useMemo(() => (products || [])
    .filter((p) => (cat === 'all' || p.category === cat) && p.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort(SORTS[sort][1]), [products, q, cat, sort]);

  const save = async (values) => {
    setBusy(true);
    try {
      if (editing.id) await updateProduct(editing.id, values); else await createProduct(b.id, values);
      notify(editing.id ? 'Product saved.' : 'Product added.');
      setEditing(null); reload();
    } catch (e) { notify(e.message, 'error'); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await deleteProduct(deleting.id); notify(`Deleted ${deleting.name}.`); setDeleting(null); reload(); }
    catch (e) { notify(e.message, 'error'); } finally { setBusy(false); }
  };

  if (loading && !products) return <Spinner label="Loading products" />;
  if (error) return <EmptyState title="Could not load products" text={error} action={<Button onClick={reload}>Try again</Button>} />;

  return (
    <div>
      <PageHeader title="Products" subtitle={`${products.length} products in your catalogue`}
        action={<Button onClick={() => setEditing({})}><Plus size={18} /> Add product</Button>} />

      {products.length === 0 ? (
        <EmptyState icon={Package} title="Add your first product" text="Products you add appear on your store once they are active."
          action={<Button onClick={() => setEditing({})}>Add product</Button>} />
      ) : (
        <>
          <div className="toolbar">
            <div className="search"><Search size={18} aria-hidden="true" />
              <input type="search" placeholder="Search products" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <select aria-label="Filter by category" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="all">All categories</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select aria-label="Sort products" value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </div>
          {visible.length === 0 ? <EmptyState title="No matching products" text="Try a different search or category." /> : (
            <div className="table-wrap card card--flush"><table className="table">
              <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
              <tbody>{visible.map((p) => (
                <tr key={p.id}>
                  <td><div className="cell-product"><ProductImage product={p} />
                    <div><strong>{p.name}</strong>{p.featured && <div className="muted small">Featured</div>}</div></div></td>
                  <td>{p.category}</td><td>{formatPrice(p.price)}</td>
                  <td><StatusBadge status={STOCK_LABEL(p.stock)} tone={STOCK_TONE[stockLevel(p.stock)]} /></td>
                  <td><StatusBadge status={p.status === 'active' ? 'Active' : 'Draft'} tone={p.status === 'active' ? 'delivered' : 'confirmed'} /></td>
                  <td className="actions">
                    <button className="icon-btn" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}><Pencil size={18} /></button>
                    <button className="icon-btn icon-btn--danger" aria-label={`Delete ${p.name}`} onClick={() => setDeleting(p)}><Trash2 size={18} /></button>
                  </td>
                </tr>))}
              </tbody>
            </table></div>
          )}
        </>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit product' : 'Add product'} wide>
        {editing && <ProductForm product={editing.id ? editing : null} categories={categories} saving={busy} onSubmit={save} onCancel={() => setEditing(null)} />}
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete product?" loading={busy} onConfirm={remove} onCancel={() => setDeleting(null)}
        message={deleting ? `${deleting.name} will be removed from your catalogue and store. Past orders keep their details. This cannot be undone.` : ''} />
    </div>
  );
}
