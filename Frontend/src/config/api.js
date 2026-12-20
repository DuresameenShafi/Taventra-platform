// Central API config. When a real backend exists, set VITE_API_BASE_URL and
// replace src/services/mock/* with HTTP calls to this base URL.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';
export const USE_MOCK = true;
