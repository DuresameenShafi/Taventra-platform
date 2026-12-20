import { Link } from 'react-router-dom';
import './Button.css';

// variant: primary | secondary | ghost | danger. Pass `to` to render a router link.
export default function Button({ variant = 'primary', to, loading, children, className = '', ...rest }) {
  const cls = `btn btn--${variant} ${className}`;
  if (to) return <Link to={to} className={cls} {...rest}>{children}</Link>;
  return (
    <button className={cls} disabled={loading || rest.disabled} {...rest}>
      {loading ? 'Please wait…' : children}
    </button>
  );
}
