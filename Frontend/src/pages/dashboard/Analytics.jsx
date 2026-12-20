import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, ShoppingBag, Receipt, Users, BarChart3 } from 'lucide-react';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import { useBusiness } from '../../context/BusinessContext';
import useAsync from '../../hooks/useAsync';
import { getAnalytics } from '../../services/api';
import { formatPrice } from '../../utils/format';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import StatusBadge from '../../components/dashboard/StatusBadge';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import Button from '../../components/common/Button';
import '../../components/dashboard/Dashboard.css';
import './Analytics.css';

const PERIODS = [{ days: 7, label: 'Last 7 days' }, { days: 30, label: 'Last 30 days' }, { days: 90, label: 'Last 90 days' }];
const axisTick = { fontSize: 12, fill: '#76817b' };
const kFormat = (v) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : v);

export default function Analytics() {
  const { activeBusiness: b } = useBusiness();
  const [days, setDays] = useState(30);
  const { data: a, loading, error, reload } = useAsync(() => getAnalytics(b.id, { days }), [b.id, days]);

  if (loading && !a) return <Spinner label="Loading analytics" />;
  if (error) return <EmptyState title="Could not load analytics" text={error} action={<Button onClick={reload}>Try again</Button>} />;

  const period = PERIODS.find((p) => p.days === days).label.toLowerCase();
  const interval = Math.max(0, Math.ceil(days / 7) - 1);
  const maxStatus = Math.max(1, ...Object.values(a.statusCounts));
  const maxCat = Math.max(1, ...a.categoryPerformance.map((c) => c.revenue));
  const cancelled = a.statusCounts.Cancelled || 0;
  const hasOrders = a.orderCount > 0;

  return (
    <div aria-busy={loading}>
      <PageHeader title="Analytics" subtitle="Cancelled orders are excluded from revenue, best sellers and category totals."
        action={
          <div className="tabs" role="group" aria-label="Time period">
            {PERIODS.map((p) => (
              <button key={p.days} type="button" className={`tab ${p.days === days ? 'is-active' : ''}`} aria-pressed={p.days === days} onClick={() => setDays(p.days)}>{p.label}</button>
            ))}
          </div>
        } />

      <div className={`an ${loading ? 'an--loading' : ''}`}>
        <div className="stat-grid">
          <StatCard icon={Wallet} label="Revenue" value={formatPrice(a.revenue)} note={`${period}`} />
          <StatCard icon={ShoppingBag} label="Orders" value={a.orderCount} note={cancelled ? `${cancelled} cancelled` : 'None cancelled'} />
          <StatCard icon={Receipt} label="Average order" value={formatPrice(a.avgOrderValue)} note="Excludes cancelled" />
          <StatCard icon={Users} label="Customers" value={a.customerCount} note={`${a.returningCustomers} returning`} />
        </div>

        {!hasOrders && (
          <section className="card">
            <EmptyState icon={BarChart3} title={`No orders in the ${period}`}
              text="Charts and best sellers fill in as soon as customers place orders. Try a longer period, or share your store link."
              action={<Button to={`/store/${b.slug}`} variant="secondary">{b.storeSettings?.published ? 'Open my store' : 'Preview my store'}</Button>} />
          </section>
        )}

        {hasOrders && (
          <>
            <div className="an-row">
              <section className="card">
                <h2>Revenue</h2>
                <div className="chart" role="img" aria-label={`Daily revenue over the ${period}. Total ${formatPrice(a.revenue)} from ${a.orderCount} orders.`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={a.series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke="#eceeeb" vertical={false} />
                      <XAxis dataKey="date" tick={axisTick} interval={interval} tickLine={false} axisLine={false} />
                      <YAxis tick={axisTick} tickFormatter={kFormat} tickLine={false} axisLine={false} width={40} />
                      <Tooltip formatter={(v) => [formatPrice(v), 'Revenue']} />
                      <Area type="monotone" dataKey="revenue" stroke="#0f4c3a" fill="#dcebe4" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="card">
                <h2>Orders by status</h2>
                <ul className="bars">
                  {Object.entries(a.statusCounts).map(([s, n]) => (
                    <li key={s}><span>{s}</span><div className="bars__track"><div className="bars__fill" style={{ width: `${(n / maxStatus) * 100}%` }} /></div><strong>{n}</strong></li>
                  ))}
                </ul>
              </section>
            </div>

            <div className="an-row">
              <section className="card">
                <h2>Orders per day</h2>
                <div className="chart chart--short" role="img" aria-label={`Number of orders per day over the ${period}.`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={a.series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke="#eceeeb" vertical={false} />
                      <XAxis dataKey="date" tick={axisTick} interval={interval} tickLine={false} axisLine={false} />
                      <YAxis tick={axisTick} allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                      <Tooltip formatter={(v) => [v, 'Orders']} />
                      <Bar dataKey="orders" fill="#17644d" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="card">
                <h2>Customers</h2>
                <dl className="kv">
                  <div><dt>Total customers</dt><dd>{a.customerCount}</dd></div>
                  <div><dt>New</dt><dd>{a.newCustomers}</dd></div>
                  <div><dt>Returning</dt><dd>{a.returningCustomers}</dd></div>
                </dl>
                <p className="muted small">A returning customer has ordered from your store more than once, matched by email.</p>
              </section>
            </div>

            <div className="an-row">
              <section className="card">
                <h2>Best-selling products</h2>
                {a.bestSellers.length === 0 ? <p className="muted">Best sellers appear once orders are not cancelled.</p> : (
                  <div className="table-wrap"><table className="table">
                    <caption className="visually-hidden">Best-selling products in the {period}</caption>
                    <thead><tr><th scope="col">#</th><th scope="col">Product</th><th scope="col">Units sold</th><th scope="col">Revenue</th><th scope="col">Share</th></tr></thead>
                    <tbody>{a.bestSellers.map((p, i) => (
                      <tr key={p.productId}>
                        <td>{i + 1}</td><td>{p.name}</td><td>{p.units}</td><td>{formatPrice(p.revenue)}</td>
                        <td>{a.revenue ? `${Math.round((p.revenue / a.revenue) * 100)}%` : '0%'}</td>
                      </tr>
                    ))}</tbody>
                  </table></div>
                )}
              </section>

              <section className="card">
                <h2>Revenue by category</h2>
                {a.categoryPerformance.length === 0 ? <p className="muted">No category sales yet.</p> : (
                  <ul className="bars bars--wide">
                    {a.categoryPerformance.map((c) => (
                      <li key={c.category}><span>{c.category}</span><div className="bars__track"><div className="bars__fill" style={{ width: `${(c.revenue / maxCat) * 100}%` }} /></div><strong>{formatPrice(c.revenue)}</strong></li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}

        <section className="card">
          <div className="card__head"><h2>Stock alerts</h2><Link to="/dashboard/inventory">Manage inventory</Link></div>
          {a.lowStockProducts.length === 0 ? <p className="muted">All {a.productCount} products are well stocked.</p> : (
            <ul className="rank">{a.lowStockProducts.map((p) => (
              <li key={p.id}><span>{p.name}</span><StatusBadge status={p.stock === 0 ? 'Out of stock' : `${p.stock} left`} tone={p.stock === 0 ? 'cancelled' : 'pending'} /></li>
            ))}</ul>
          )}
        </section>
      </div>
    </div>
  );
}
