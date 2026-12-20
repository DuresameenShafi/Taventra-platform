import { useEffect, useState } from 'react';
import { Outlet, Link, NavLink, useParams, useLocation } from 'react-router-dom';
import { ShoppingBag, Store, Eye } from 'lucide-react';
import { getBusinessBySlug } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { CartProvider, useCart } from '../context/CartContext';
import { readableOn } from '../utils/color';
import ChatWidget from '../components/chatbot/ChatWidget';
import Spinner from '../components/common/Spinner';
import EmptyState from '../components/common/EmptyState';
import './StorefrontLayout.css';

function StoreShell({ business, preview }) {
  const { count } = useCart();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const s = business.storeSettings;
  const base = `/store/${business.slug}`;
  const email = s.contactEmail || business.email;
  const phone = s.contactPhone || business.phone;

  return (
    <div className="store" style={{ '--brand': s.brandColor, '--brand-contrast': readableOn(s.brandColor) }}>
      {preview && (
        <div className="store__preview" role="status">
          <Eye size={16} aria-hidden="true" />
          <span><strong>Draft preview.</strong> Only you can see this store. Customers cannot visit it or place orders until you publish.</span>
          <Link to="/dashboard/store">Open store settings</Link>
        </div>
      )}
      <header className="store__header">
        <Link to={base} className="store__name">
          {business.logo && <img src={business.logo} alt="" className="store__logo" />}{business.name}
        </Link>
        <nav className="store__nav" aria-label="Store">
          <NavLink to={base} end>Home</NavLink>
          <NavLink to={`${base}/products`}>Shop</NavLink>
          <NavLink to={`${base}/cart`} className="store__cart" aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}>
            <ShoppingBag size={20} />{count > 0 && <span className="store__badge">{count}</span>}
          </NavLink>
        </nav>
      </header>
      <main className="store__main"><Outlet context={{ business }} /></main>
      <footer className="store__footer">
        <div className="store__footer-grid">
          <div><strong>{business.name}</strong><p>{business.description}</p></div>
          <div>
            <strong>Contact</strong>
            <p><a href={`mailto:${email}`}>{email}</a><br /><a href={`tel:${phone.replace(/\s/g, '')}`}>{phone}</a>{business.address && <><br />{business.address}</>}</p>
          </div>
          <div>
            <strong>Shop</strong>
            <p><Link to={`${base}/products`}>All products</Link><br /><Link to={`${base}/cart`}>Your cart</Link></p>
          </div>
        </div>
        <p className="store__powered">Powered by Taventra</p>
      </footer>
      <ChatWidget business={business} />
    </div>
  );
}

export default function StorefrontLayout() {
  const { businessSlug } = useParams();
  const { user } = useAuth();
  const [business, setBusiness] = useState();
  useEffect(() => { setBusiness(undefined); getBusinessBySlug(businessSlug).then(setBusiness).catch(() => setBusiness(null)); }, [businessSlug]);

  if (business === undefined) return <Spinner label="Loading store" />;
  const published = !!business?.storeSettings?.published;
  // Drafts are visible only to the owner (client-side check for the prototype; a real backend must enforce it).
  const isOwner = !!business && !!user && business.ownerId === user.id;
  if (!business || (!published && !isOwner)) {
    return (
      <div style={{ maxWidth: 560, margin: '12vh auto', padding: 'var(--sp-4)' }}>
        <EmptyState icon={Store} title={business ? 'This store is not open yet' : 'Store not found'}
          text={business ? 'The owner has not published it. Please check back soon.' : 'Check the address, or ask the store for its link.'} />
      </div>
    );
  }
  return <CartProvider businessId={business.id}><StoreShell business={business} preview={!published} /></CartProvider>;
}
