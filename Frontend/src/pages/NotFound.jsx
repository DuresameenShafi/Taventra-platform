import EmptyState from '../components/common/EmptyState';
import Button from '../components/common/Button';
import { SearchX } from 'lucide-react';
export default function NotFound() {
  return (
    <div style={{ padding: 'var(--sp-6)', maxWidth: 560, margin: '10vh auto' }}>
      <EmptyState icon={SearchX} title="Page not found" text="The address may be mistyped, or the page has moved." action={<Button to="/login">Go to log in</Button>} />
    </div>
  );
}
