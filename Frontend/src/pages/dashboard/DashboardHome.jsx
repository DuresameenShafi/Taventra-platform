import { Link } from 'react-router-dom';
import { Wallet, ShoppingBag, Package, Users, TriangleAlert } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import { useBusiness } from '../../context/BusinessContext';
import useAsync from '../../hooks/useAsync';
import { getAnalytics } from '../../services/api';
import { formatPrice, formatDate } from '../../utils/format';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import StatusBadge from '../../components/dashboard/StatusBadge';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import Button from '../../components/common/Button';
import '../../components/dashboard/Dashboard.css';

export default function DashboardHome() {
  const { activeBusiness: b } = useBusiness();
  const { data: a, loading, error, reload } = useAsync(() => getAnalytics(b.id, { days: 30 }), [b.id]);

  if (loading && !a) return <Spinner label="Loading overview" />;
  if (error) return <EmptyState title="Could not load your overview" text={error} action={<Button onClick={reload}>Try again</Button>} />;
  const maxStatus = Math.max(1, ...Object.values(a.statusCounts));

  return (
    <div>
      <PageHeader title={b.name} subtitle="Performance over the last 30 days. Cancelled orders are excluded from revenue." />
      <div className="stat-grid">
        <StatCard icon={Wallet} label="Revenue" value={formatPrice(a.revenue)} note={`Avg. order ${formatPrice(a.avgOrderValue)}`} />
        <StatCard icon={ShoppingBag} label="Orders" value={a.orderCount} />
        <StatCard icon={Package} label="Products" value={a.productCount} note={`${a.outOfStockCount} out of stock`} />
        <StatCard icon={Users} label="Customers" value={a.customerCount} note={`${a.returningCustomers} returning`} />
        <StatCard icon={TriangleAlert} label="Low stock" value={a.lowStockCount} tone={a.lowStockCount ? 'warn' : undefined} note="5 or fewer left" />
      </div>

      <div className="overview-grid">
        <section className="card">
          <h2>Revenue</h2>
          {a.revenue === 0 ? <EmptyState title="No sales yet" text="Revenue appears here after your first order." /> : (
            <div className="chart" role="img" aria-label="Daily revenue for the last 30 days">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={a.series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#eceeeb" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#76817b' }} interval={4} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#76817b' }} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} tickLine={false} axisLine={false} width={40} />
                  <Tooltip formatter={(v) => formatPrice(v)} />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#0f4c3a" fill="#dcebe4" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="card">
          <h2>Orders by status</h2>
          {a.orderCount === 0 ? <p className="muted">No orders in this period.</p> : (
            <ul className="bars">
              {Object.entries(a.statusCounts).map(([s, n]) => (
                <li key={s}><span>{s}</span><div className="bars__track"><div className="bars__fill" style={{ width: `${(n / maxStatus) * 100}%` }} /></div><strong>{n}</strong></li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2>Best sellers</h2>
          {a.bestSellers.length === 0 ? <p className="muted">Best sellers appear once orders come in.</p> : (
            <ol className="rank">{a.bestSellers.map((p) => (
              <li key={p.productId}><span>{p.name}</span><span className="muted">{p.units} sold · {formatPrice(p.revenue)}</span></li>
            ))}</ol>
          )}
        </section>

        <section className="card">
          <div className="card__head"><h2>Low stock</h2><Link to="/dashboard/inventory">Manage inventory</Link></div>
          {a.lowStockProducts.length === 0 ? <p className="muted">All products are well stocked.</p> : (
            <ul className="rank">{a.lowStockProducts.map((p) => (
              <li key={p.id}><span>{p.name}</span><StatusBadge status={p.stock === 0 ? 'Out of stock' : `${p.stock} left`} tone={p.stock === 0 ? 'cancelled' : 'pending'} /></li>
            ))}</ul>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card__head"><h2>Recent orders</h2><Link to="/dashboard/orders">View all orders</Link></div>
        {a.recentOrders.length === 0 ? <p className="muted">No orders yet. Share your store link to get started.</p> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>{a.recentOrders.map((o) => (
              <tr key={o.id}><td>{o.number}</td><td>{o.customer.name}</td><td>{formatDate(o.createdAt)}</td><td>{formatPrice(o.total)}</td><td><StatusBadge status={o.status} /></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
