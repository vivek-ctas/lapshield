import { useNavigate } from 'react-router-dom';
import { Award, FolderTree, Laptop, Package } from 'lucide-react';
import { Tabs } from '@/components/ui';

export type CatalogTabId = 'products' | 'categories' | 'brands' | 'devices';

const CATALOG_ROUTES: Record<CatalogTabId, string> = {
  products: '/products',
  categories: '/categories',
  brands: '/brands',
  devices: '/devices',
};

export function CatalogTabs({ active }: { active: CatalogTabId }) {
  const navigate = useNavigate();

  return (
    <Tabs
      variant="dark"
      label="Catalog sections"
      value={active}
      onChange={(id) => {
        const next = CATALOG_ROUTES[id as CatalogTabId];
        if (next && id !== active) navigate(next);
      }}
      tabs={[
        { id: 'products', label: 'Products', icon: <Package size={13} /> },
        { id: 'brands', label: 'Brands', icon: <Award size={13} /> },
        { id: 'categories', label: 'Categories', icon: <FolderTree size={13} /> },
        { id: 'devices', label: 'Devices', icon: <Laptop size={13} /> },
      ]}
    />
  );
}
