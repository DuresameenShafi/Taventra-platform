import { useMemo, useState } from 'react';
import { Eye, ShoppingBag } from 'lucide-react';
import { useBusiness } from '../../context/BusinessContext';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import { getOrders, updateOrderStatus } from '../../services/api';
import { ORDER_STATUSES } from '../../config/constants';
import { formatPrice, formatDate } from '../../utils/format';
import PageHeader from '../../components/dashboard/PageHeader';
import StatusBadge from '../../components/dashboard/StatusBadge';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import Button from '../../components/common/Button';
import '../../components/dashboard/Dashboard.css';

export default function Orders() {
  const { activeBusiness: b } = useBusiness();
  const { notify } = useToast();
  const { data: orders, loading, error, reload } = useAsync(() => getOrders(b.id), [b.id]);
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const [saving, setSaving] = useState(false);

  const visible = useMemo(() => (orders || []).filter((o) =>
    (status === 'all' || o.status === status) &&
    `${o.number} ${o.customer.name}`.toLowerCase().includes(q.trim().toLowerCase())), [orders, status, q]);
  const open = orders?.find((o) => o.id === openId);

  const change = async (order, next) => {
    if (next === order.status) return;
    setSaving(true);
    try { await updateOrderStatus(order.id, next); notify(`${order.number} marked ${next}.`); reload(); }
    catch (e) { notify(e.message, 'error'); } finally { setSaving(false); }
  };

  if (loading && !orders) return <Spinner label="Loading orders" />;
  if (error) return <EmptyState title="Could not load orders" text={error} action={<Button onClick={reload}>Try again</Button>} />;

  return (
    <div>
      <PageHeader title="Orders" subtitle={`${orders.length} orders in total`} />
      {orders.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="No orders yet" text="Orders placed on your store will appear here." />
      ) : (
        <>
          <div className="toolbar">
            <input type="search" className="search-input" placeholder="Search by order number or customer" aria-label="Search orders" value={q} onChange={(e) => setQ(e.target.value)} />
            <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All statuses</option>{ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          {visible.length === 0 ? <EmptyState title="No matching orders" text="Try a different search or status." /> : (
            <div className="table-wrap card card--flush"><table className="table">
              <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
              <tbody>{visible.map((o) => (
                <tr key={o.id}>
                  <td><strong>{o.number}</strong></td><td>{o.customer.name}</td><td>{formatDate(o.createdAt)}</td>
                  <td>{o.items.reduce((s, i) => s + i.quantity, 0)}</td><td>{formatPrice(o.total)}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td className="actions"><button className="icon-btn" aria-label={`View ${o.number}`} onClick={() => setOpenId(o.id)}><Eye size={18} /></button></td>
                </tr>))}
              </tbody>
            </table></div>
          )}
        </>
      )}

      <Modal open={!!open} onClose={() => setOpenId(null)} title={open ? `Order ${open.number}` : ''} wide>
        {open && (
          <div className="order-detail">
            <div className="order-detail__grid">
              <div><h3>Customer</h3><p>{open.customer.name}<br />{open.customer.phone}<br />{open.customer.email}</p></div>
              <div><h3>Delivery address</h3><p>{open.customer.address}</p></div>
              <div><h3>Placed</h3><p>{formatDate(open.createdAt)}</p></div>
            </div>
            <div className="table-wrap"><table className="table table--compact">
              <thead><tr><th>Item</th><th>Price</th><th>Qty</th><th>Subtotal</th></tr></thead>
              <tbody>{open.items.map((it) => (
                <tr key={it.productId}><td>{it.name}</td><td>{formatPrice(it.price)}</td><td>{it.quantity}</td><td>{formatPrice(it.price * it.quantity)}</td></tr>))}
              </tbody>
              <tfoot><tr><td colSpan="3"><strong>Total</strong></td><td><strong>{formatPrice(open.total)}</strong></td></tr></tfoot>
            </table></div>
            {open.notes && <p><strong>Customer note:</strong> {open.notes}</p>}
            <div className="status-edit">
              <label htmlFor="order-status">Order status</label>
              <select id="order-status" value={open.status} disabled={saving || open.status === 'Cancelled'} onChange={(e) => change(open, e.target.value)}>
                {ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
              {open.status === 'Cancelled' && <span className="muted small">Cancelled orders cannot be changed.</span>}
              {open.status !== 'Cancelled' && <span className="muted small">Choosing Cancelled returns items to stock.</span>}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
