import { Outlet, Link } from 'react-router-dom';
import './AuthLayout.css';

export default function AuthLayout() {
  return (
    <div className="auth">
      <aside className="auth__brand">
        <Link to="/" className="auth__logo">Taventra</Link>
        <p className="auth__tagline">Open your online store and run it from one place.</p>
      </aside>
      <main className="auth__panel"><div className="auth__card"><Outlet /></div></main>
    </div>
  );
}
