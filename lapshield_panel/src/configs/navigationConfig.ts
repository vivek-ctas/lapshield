import {
  Award,
  Laptop,
  LayoutDashboard,
  ShoppingBag,
  Package,
  FolderTree,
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
  { id: 'products', label: 'Products', path: '/products', icon: Package, right: 'manageProducts' },
  {
    id: 'categories',
    label: 'Categories',
    path: '/categories',
    icon: FolderTree,
    right: 'manageProducts',
  },
  { id: 'brands', label: 'Brands', path: '/brands', icon: Award, right: 'manageProducts' },
  { id: 'devices', label: 'Devices', path: '/devices', icon: Laptop, right: 'manageProducts' },
  { id: 'blog', label: 'Blog', path: '/blog', icon: FileText, right: 'manageBlog' },
  { id: 'leads', label: 'Enquiries', path: '/leads', icon: MessageSquare, right: 'manageLeads' },
  { id: 'content', label: 'Site Content', path: '/content', icon: Layers, right: 'manageContent' },
  { id: 'settings', label: 'Settings', path: '/settings', icon: Settings, right: 'manageSettings' },
  { id: 'users', label: 'Users', path: '/users', icon: Users, right: 'getUsers' },
];
