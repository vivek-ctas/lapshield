import './styles/index.css';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import App from './app/App';
import LoginPage from './app/(public)/route';
import ControlPanelLayout from './app/(control-panel)/route';
import DashboardRoute from './app/(control-panel)/apps/dashboard/route';
import OrdersRoute from './app/(control-panel)/apps/orders/route';
import ProductsRoute from './app/(control-panel)/apps/products/route';
import CategoriesRoute from './app/(control-panel)/apps/categories/route';
import BrandsRoute from './app/(control-panel)/apps/brands/route';
import DevicesRoute from './app/(control-panel)/apps/devices/route';
import BlogRoute from './app/(control-panel)/apps/blog/route';
import LeadsRoute from './app/(control-panel)/apps/leads/route';
import ContentRoute from './app/(control-panel)/apps/content/route';
import SettingsRoute from './app/(control-panel)/apps/settings/route';
import SystemLogsRoute from './app/(control-panel)/apps/system-logs/route';
import UsersRoute from './app/(control-panel)/apps/users/route';

const container = document.getElementById('root') || document.getElementById('app');

if (!container) {
  throw new Error('Failed to find the root element');
}

const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/',
    element: <ControlPanelLayout />,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <DashboardRoute /> },
      { path: 'orders', element: <OrdersRoute /> },
      { path: 'products', element: <ProductsRoute /> },
      { path: 'categories', element: <CategoriesRoute /> },
      { path: 'brands', element: <BrandsRoute /> },
      { path: 'devices', element: <DevicesRoute /> },
      { path: 'blog', element: <BlogRoute /> },
      { path: 'leads', element: <LeadsRoute /> },
      { path: 'content', element: <ContentRoute /> },
      { path: 'settings', element: <SettingsRoute /> },
      { path: 'system-logs', element: <SystemLogsRoute /> },
      { path: 'users', element: <UsersRoute /> },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/dashboard" replace />,
  },
]);

createRoot(container).render(
  <App>
    <RouterProvider router={router} />
  </App>,
);
