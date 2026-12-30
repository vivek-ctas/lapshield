import {
  Activity,
  LayoutDashboard,
  ShoppingBag,
  Package,
  FileText,
  MessageSquare,
  Layers,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  path: string;
  matchPaths?: string[];
  icon: LucideIcon;
  right?: string;
}

export const navigationConfig: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/dashboard',
    icon: LayoutDashboard,
    right: 'viewDashboard',
  },
  { id: 'orders', label: 'Orders', path: '/orders', icon: ShoppingBag, right: 'manageOrders' },
  {
    id: 'catalog',
    label: 'Catalog',
    path: '/products',
    matchPaths: ['/products', '/categories', '/brands', '/devices'],
    icon: Package,
    right: 'manageProducts',
  },
  { id: 'blog', label: 'Blog', path: '/blog', icon: FileText, right: 'manageBlog' },
  { id: 'leads', label: 'Enquiries', path: '/leads', icon: MessageSquare, right: 'manageLeads' },
  { id: 'content', label: 'Site Content', path: '/content', icon: Layers, right: 'manageContent' },
  { id: 'settings', label: 'Settings', path: '/settings', icon: Settings, right: 'manageSettings' },
  {
    id: 'system-logs',
    label: 'System Logs',
    path: '/system-logs',
    icon: Activity,
    right: 'viewSystemLogs',
  },
  { id: 'users', label: 'Users', path: '/users', icon: Users, right: 'getUsers' },
];
