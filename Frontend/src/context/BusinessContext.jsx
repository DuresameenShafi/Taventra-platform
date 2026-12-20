import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { getBusinessesByOwner } from '../services/api';

const ACTIVE_KEY = 'taventra.activeBusiness';
const BusinessContext = createContext(null);

// Owner-scoped list + active business. The UI only ever shows businesses the
// service returns for this owner; real authorization must live on the backend.
export function BusinessProvider({ children }) {
  const { user } = useAuth();
  const [businesses, setBusinesses] = useState([]);
  const [loadedFor, setLoadedFor] = useState(null); // which user id the list belongs to
  const [activeId, setActiveId] = useState(() => localStorage.getItem(ACTIVE_KEY));

  const refresh = useCallback(async () => {
    if (!user) return [];
    const list = await getBusinessesByOwner(user.id);
    setBusinesses(list);
    setLoadedFor(user.id);
    return list;
  }, [user]);

  useEffect(() => {
    if (!user) { setBusinesses([]); setLoadedFor(null); return; }
    refresh();
  }, [user, refresh]);

  // Derived, so there is no render where a logged-in user looks "loaded but empty".
  const loading = !!user && loadedFor !== user.id;

  const switchBusiness = (id) => { localStorage.setItem(ACTIVE_KEY, id); setActiveId(id); };
  const activeBusiness = businesses.find((b) => b.id === activeId) || businesses[0] || null;

  return (
    <BusinessContext.Provider value={{ businesses, activeBusiness, loading, switchBusiness, refresh }}>
      {children}
    </BusinessContext.Provider>
  );
}
export const useBusiness = () => useContext(BusinessContext);
