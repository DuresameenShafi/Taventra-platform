// Central API config. In production the API is served from the same domain under /api.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
export const USE_MOCK = false;