import { Component } from 'react';
import { TriangleAlert } from 'lucide-react';
import EmptyState from './EmptyState';
import Button from './Button';

// Catches unexpected render errors so a bug shows a recovery screen instead of a blank page.
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('Taventra UI error:', error, info?.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ maxWidth: 560, margin: '12vh auto', padding: 'var(--sp-4)' }}>
        <EmptyState icon={TriangleAlert} title="Something went wrong" text="An unexpected error stopped this page. Your saved data is safe. Reload to try again."
          action={<Button onClick={() => window.location.reload()}>Reload page</Button>} />
      </div>
    );
  }
}
