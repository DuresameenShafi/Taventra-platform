import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext';
import { BusinessProvider } from '../src/context/BusinessContext';
import { ToastProvider } from '../src/context/ToastContext';
import App from '../src/App';

export const renderApp = (path = '/') => render(
  <MemoryRouter initialEntries={[path]}>
    <AuthProvider><BusinessProvider><ToastProvider><App /></ToastProvider></BusinessProvider></AuthProvider>
  </MemoryRouter>,
);
export const loginAsDemo = () => localStorage.setItem('taventra.session', JSON.stringify({ id: 'u_demo', name: 'Demo Owner', email: 'demo@taventra.app' }));
export const table = (name) => JSON.parse(localStorage.getItem(`taventra.db.${name}`) || '[]');
