import { Hammer } from 'lucide-react';
import EmptyState from './EmptyState';

// Temporary: replaced page by page in later phases.
export default function PagePlaceholder({ title, phase }) {
  return (
    <div>
      <h1>{title}</h1>
      <EmptyState icon={Hammer} title="Not built yet" text={`This screen is scheduled for Phase ${phase}.`} />
    </div>
  );
}
