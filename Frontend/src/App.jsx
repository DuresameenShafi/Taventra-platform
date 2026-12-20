import { Routes, Route, Navigate } from 'react-router-dom';
import AuthLayout from './layouts/AuthLayout';
import DashboardLayout from './layouts/DashboardLayout';
import StorefrontLayout from './layouts/StorefrontLayout';
import ProtectedRoute from './components/common/ProtectedRoute';
import Login from './pages/auth/Login';
import Signup from './pages/auth/Signup';
import ForgotPassword from './pages/auth/ForgotPassword';
import RegisterBusiness from './pages/auth/RegisterBusiness';
import Onboarding from './pages/auth/Onboarding';
import DashboardHome from './pages/dashboard/DashboardHome';
import Products from './pages/dashboard/Products';
import Inventory from './pages/dashboard/Inventory';
import Orders from './pages/dashboard/Orders';
import StoreHome from './pages/storefront/StoreHome';
import StoreProducts from './pages/storefront/StoreProducts';
import ProductDetail from './pages/storefront/ProductDetail';
import Cart from './pages/storefront/Cart';
import Checkout from './pages/storefront/Checkout';
import OrderConfirmation from './pages/storefront/OrderConfirmation';
import Assistant from './pages/dashboard/Assistant';
import Analytics from './pages/dashboard/Analytics';
import StoreSettings from './pages/dashboard/StoreSettings';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/register-business" element={<RegisterBusiness />} />
          <Route path="/onboarding/:businessId" element={<Onboarding />} />
        </Route>
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<DashboardHome />} />
          <Route path="products" element={<Products />} />
          <Route path="orders" element={<Orders />} />
          <Route path="inventory" element={<Inventory />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="store" element={<StoreSettings />} />
        </Route>
      </Route>

      <Route path="/store/:businessSlug" element={<StorefrontLayout />}>
        <Route index element={<StoreHome />} />
        <Route path="products" element={<StoreProducts />} />
        <Route path="product/:productId" element={<ProductDetail />} />
        <Route path="cart" element={<Cart />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="order/confirmed" element={<OrderConfirmation />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
