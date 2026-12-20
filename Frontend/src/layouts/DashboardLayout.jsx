import { useState } from 'react';
import { NavLink, Outlet, Navigate, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBusiness } from '../context/BusinessContext';
import { getBusinessType } from '../config/businessTypes';
import Spinner from '../components/common/Spinner';
import './DashboardLayout.css';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { businesses, activeBusiness, loading, switchBusiness } = useBusiness();

  if (loading) return <Spinner label="Loading your workspace" />;
  if (!activeBusiness) return <Navigate to="/register-business" replace />;
  const type = getBusinessType(activeBusiness.type);
  const slug = activeBusiness.slug;

  return (
    <div className="dash">
      <header className="dash__topbar">
        <button className="dash__burger" onClick={() => setOpen(true)} aria-label="Open navigation"><Menu size={22} /></button>
        <span className="dash__brand">{activeBusiness.name}</span>
      </header>

      {open && <div className="dash__scrim" onClick={() => setOpen(false)} />}
      <aside className={`dash__sidebar ${open ? 'is-open' : ''}`} aria-label="Dashboard navigation">
        <div className="dash__sidebar-head">
          <span className="dash__brand">Taventra</span>
          <button className="dash__close" onClick={() => setOpen(false)} aria-label="Close navigation"><X size={20} /></button>
        </div>
        <div className="dash__switch">
          <label htmlFor="biz-switch" className="visually-hidden">Active business</label>
          <select id="biz-switch" value={activeBusiness.id} onChange={(e) => { switchBusiness(e.target.value); navigate('/dashboard'); setOpen(false); }}>
            {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <NavLink to="/register-business" className="dash__add" onClick={() => setOpen(false)}>Add another business</NavLink>
        </div>
        <nav className="dash__nav">
          {type.nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)} className="dash__link">
              <Icon size={18} aria-hidden="true" /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="dash__foot">
          {<NavLink to={`/store/${slug}`} className="dash__link"><ExternalLink size={18} /> {activeBusiness.storeSettings?.published ? 'View store' : 'Preview store (draft)'}</NavLink>}
          <button className="dash__link dash__logout" onClick={() => { logout(); navigate('/login'); }}>
            <LogOut size={18} /> Log out
          </button>
        </div>
      </aside>

      <main className="dash__main" key={activeBusiness.id}><Outlet /></main>
    </div>
  );
}
