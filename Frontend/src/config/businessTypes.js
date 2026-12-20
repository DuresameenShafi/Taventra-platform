import { LayoutDashboard, Package, ShoppingBag, Boxes, BarChart3, Bot, Palette } from 'lucide-react';

// Each business type declares its own dashboard modules. Adding "restaurant"
// later means adding an entry here (menu, reservations...) plus its pages;
// auth, routing and layouts stay untouched.
export const BUSINESS_TYPES = {
  ecommerce: {
    id: 'ecommerce',
    label: 'E-commerce',
    active: true,
    nav: [
      { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/dashboard/products', label: 'Products', icon: Package },
      { to: '/dashboard/orders', label: 'Orders', icon: ShoppingBag },
      { to: '/dashboard/inventory', label: 'Inventory', icon: Boxes },
      { to: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/dashboard/assistant', label: 'AI assistant', icon: Bot },
      { to: '/dashboard/store', label: 'Store settings', icon: Palette },
    ],
  },
  restaurant: { id: 'restaurant', label: 'Restaurant', active: false, nav: [] },
  other: { id: 'other', label: 'Other', active: false, nav: [] },
};

export const getBusinessType = (id) => BUSINESS_TYPES[id] || BUSINESS_TYPES.ecommerce;
