import { Link } from 'react-router-dom';
export default function Section({ title, linkTo, linkLabel = 'See all', children }) {
  return (
    <section className="sf-section">
      <div className="sf-section__head"><h2>{title}</h2>{linkTo && <Link to={linkTo}>{linkLabel}</Link>}</div>
      {children}
    </section>
  );
}
