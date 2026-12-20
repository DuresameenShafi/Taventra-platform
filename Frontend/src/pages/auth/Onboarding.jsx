import { useEffect, useState } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { getBusinessById } from '../../services/api';
import Spinner from '../../components/common/Spinner';
import Button from '../../components/common/Button';
import './Onboarding.css';

const STEPS = ['Business profile created', 'Store settings initialised (Draft)', 'Dashboard configured', 'AI assistant configured', 'Public storefront address reserved'];

export default function Onboarding() {
  const { businessId } = useParams();
  const [business, setBusiness] = useState();
  const [done, setDone] = useState(0);

  useEffect(() => { getBusinessById(businessId).then((b) => setBusiness(b)); }, [businessId]);
  useEffect(() => {
    if (!business || done >= STEPS.length) return;
    const t = setTimeout(() => setDone((d) => d + 1), 350);
    return () => clearTimeout(t);
  }, [business, done]);

  if (business === undefined) return <Spinner label="Preparing workspace" />;
  if (business === null) return <Navigate to="/dashboard" replace />;
  const finished = done >= STEPS.length;
  const url = `${window.location.origin}/store/${business.slug}`;

  return (
    <>
      <h1>{finished ? `${business.name} is ready` : 'Setting up your workspace'}</h1>
      <ul className="steps" aria-live="polite">
        {STEPS.map((s, i) => (
          <li key={s} className={i < done ? 'is-done' : ''}>
            {i < done ? <CheckCircle2 size={18} /> : <Loader2 size={18} className={i === done ? 'spin' : ''} />} {s}
          </li>
        ))}
      </ul>
      {finished && (
        <>
          <p>Your store link: <code className="store-url">{url}</code></p>
          <p>It stays in Draft until you publish it from Store settings.</p>
          <Button to="/dashboard" className="form-submit">Open dashboard</Button>
        </>
      )}
    </>
  );
}
