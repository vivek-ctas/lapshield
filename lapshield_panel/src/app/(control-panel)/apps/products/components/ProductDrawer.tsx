import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Upload, Plus, Trash2, X } from 'lucide-react';
import {
  Alert,
  Button,
  DetailGrid,
  Drawer,
  DrawerSection,
  FormField,
  StatusBadge,
  Switch,
  Tabs,
  inputClass,
} from '@/components/ui';
import { resolveAssetUrl } from '@/utils/api';
import { slugify } from '@/lib/slugify';
import { useToast } from '@/contexts/ToastContext';
import { clsx } from 'clsx';
import {
  createProduct,
  getProductOptions,
  listAdminCategories,
  listAdminDevices,
  updateProduct,
  uploadImage,
  type AdminCategoryOption,
  type AdminDeviceOption,
  type AdminProduct,
  type ProductImage,
} from '../api/products.api';
import { TagInput } from './TagInput';

const normalizeKeywordTag = (raw: string): string | null => raw.trim() || null;

/**
 * Client-side mirror of server computeProductCategoryIds (§3.4 / §5 "appears in" preview).
 * Only used for instant preview; the server always recomputes authoritative category_ids on save.
 */
function computePreviewCategoryIds(
  product: {
    device_type: string;
    brand: string;
    is_privacy: boolean;
    category_overrides: string[];
  },
  categories: AdminCategoryOption[],
): Set<string> {
  const active = categories.filter((c) => c.status === 1);
  const byId = new Map(active.map((c) => [c.id, c]));
  const childrenByParent = new Map<string, AdminCategoryOption[]>();
  for (const cat of active) {
    const key = cat.parent_id || 'root';
    const arr = childrenByParent.get(key) || [];
    arr.push(cat);
    childrenByParent.set(key, arr);
  }

  const pDevice = (product.device_type || '').toLowerCase();
  const pBrand = (product.brand || '').trim().toLowerCase();
  const pPrivacy = product.is_privacy;
  const matched = new Set<string>();

  const addWithAncestors = (catId: string) => {
    let curr: AdminCategoryOption | undefined = byId.get(catId);
    let guard = 0;
    while (curr && guard < 5) {
      matched.add(curr.id);
      curr = curr.parent_id ? byId.get(curr.parent_id) : undefined;
      guard += 1;
    }
  };

  for (const cat of active) {
    const rule = cat.rule || {};
    const hasExplicitRule =
      Boolean(rule.device_type) ||
      Boolean(rule.brand) ||
      (rule.privacy !== null && rule.privacy !== undefined) ||
      Boolean(rule.other);

    if (cat.level === 0 && !hasExplicitRule) {
      matched.add(cat.id);
      continue;
    }

    if (rule.device_type && rule.device_type !== pDevice) continue;
    if (rule.privacy !== null && rule.privacy !== undefined && rule.privacy !== pPrivacy) continue;

    if (rule.other) {
      if (!pDevice) continue;
      const siblings = childrenByParent.get(cat.parent_id || 'root') || [];
      const siblingBrands = new Set(
        siblings
          .filter((s) => s.id !== cat.id && s.rule?.brand)
          .map((s) => String(s.rule.brand).trim().toLowerCase()),
      );
      if (pBrand && siblingBrands.has(pBrand)) continue;
      addWithAncestors(cat.id);
      continue;
    }

    if (rule.brand) {
      if (!pBrand || pBrand !== rule.brand.trim().toLowerCase()) continue;
    }

    if (hasExplicitRule) addWithAncestors(cat.id);
  }

  for (const overrideId of product.category_overrides || []) {
    if (byId.has(overrideId)) addWithAncestors(overrideId);
  }

  return matched;
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const controlClass = (invalid = false) =>
  clsx(
    inputClass,
    invalid
      ? 'border-destructive focus:border-destructive focus:ring-destructive/20'
      : 'border-input focus:border-primary focus:ring-primary/20',
  );

export function ProductDrawer({
  open,
  onClose,
  product,
  initialTab,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  product: AdminProduct | null;
  initialTab?: 'view' | 'edit';
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'view' | 'edit'>('edit');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManual, setSlugManual] = useState(false);
  const [subtitle, setSubtitle] = useState('');
  const [ribbon, setRibbon] = useState('');
  const [price, setPrice] = useState('1299');
  const [size, setSize] = useState('14.2');
  const [productType, setProductType] = useState('PRIVACY');
  const [deviceType, setDeviceType] = useState<'laptop' | 'tablet' | 'mobile'>('laptop');
  const [brand, setBrand] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [series, setSeries] = useState('');
  const [modelNumbers, setModelNumbers] = useState<string[]>([]);
  const [modelYears, setModelYears] = useState<string[]>([]);
  const [aspectRatio, setAspectRatio] = useState('');
  const [finish, setFinish] = useState('');
  const [keywords, setKeywords] = useState<string[]>([]);
  const [categoryOverrides, setCategoryOverrides] = useState<string[]>([]);
  const [overridePickerOpen, setOverridePickerOpen] = useState(false);
  const [fullHtml, setFullHtml] = useState('');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [featuresText, setFeaturesText] = useState('');
  const [specsList, setSpecsList] = useState<Array<{ label: string; value: string }>>([]);
  const [selectedDeviceIds, setSelectedDeviceIds] = useState<string[]>([]);
  const [devicesSyncedForProduct, setDevicesSyncedForProduct] = useState<string | null>(null);
  const [initialDeviceIds, setInitialDeviceIds] = useState<string[]>([]);
  const [isAvailable, setIsAvailable] = useState(true);
  const [status, setStatus] = useState<number>(1);
  const [images, setImages] = useState<ProductImage[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);

  const optionsQuery = useQuery({
    queryKey: ['product-options'],
    queryFn: getProductOptions,
    enabled: open,
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin-categories'],
    queryFn: listAdminCategories,
    enabled: open,
  });

  const devicesQuery = useQuery({
    queryKey: ['admin-devices-for-product'],
    queryFn: listAdminDevices,
    enabled: open,
  });

  useEffect(() => {
    if (product) {
      setName(product.name || '');
      setSlug(product.slug || '');
      setSlugManual(true);
      setSubtitle(product.subtitle || '');
      setRibbon(product.ribbon || '');
      setPrice(String(product.price ?? 0));
      setSize(product.size || '14.2');
      setProductType(product.product_type || 'PRIVACY');
      setDeviceType(product.device_type || 'laptop');
      setBrand(product.brand || '');
      setDeviceName(product.device_name || '');
      setSeries(product.series || '');
      setModelNumbers(product.model_numbers || []);
      setModelYears((product.model_years || []).map(String));
      setAspectRatio(product.aspect_ratio || '');
      setFinish(product.finish || '');
      setKeywords(product.search_keywords || []);
      setCategoryOverrides(product.category_overrides || []);
      setFullHtml(product.full_html || product.description || '');
      setMetaTitle(product.meta_title || '');
      setMetaDescription(product.meta_description || '');
      setFeaturesText((product.features || []).join('\n'));
      setSpecsList((product.specs || []).map((s) => ({ label: s.label, value: s.value })));
      setIsAvailable(product.is_available ?? true);
      setStatus(product.status ?? 1);
      setImages(product.images || []);
    } else {
      setName('');
      setSlug('');
      setSlugManual(false);
      setSubtitle('');
      setRibbon('Best Seller');
      setPrice('1299');
      setSize('14.2');
      setProductType('PRIVACY');
      setDeviceType('laptop');
      setBrand('');
      setDeviceName('');
      setSeries('');
      setModelNumbers([]);
      setModelYears([]);
      setAspectRatio('');
      setFinish('');
      setKeywords([]);
      setCategoryOverrides([]);
      setFullHtml('');
      setMetaTitle('');
      setMetaDescription('');
      setFeaturesText('');
      setSpecsList([]);
      setIsAvailable(true);
      setStatus(1);
      setImages([]);
    }
    setImageUrlInput('');
    setOverridePickerOpen(false);
    setSelectedDeviceIds([]);
    setDevicesSyncedForProduct(null);
    setInitialDeviceIds([]);
    setActiveTab(product ? initialTab || 'view' : 'edit');
    setError('');
    setTouched({});
    setSubmitted(false);
  }, [product, open, initialTab]);

  // Populate selectedDeviceIds once devicesQuery loads for the current product
  useEffect(() => {
    if (!open || !devicesQuery.data) return;
    const pid = product?.id || '__new__';
    if (devicesSyncedForProduct === pid) return;
    if (product?.id) {
      const linked = devicesQuery.data
        .filter((d) => (d.compatible_product_ids || []).includes(product.id))
        .map((d) => d.id);
      setSelectedDeviceIds(linked);
      setInitialDeviceIds(linked);
    } else {
      setSelectedDeviceIds([]);
      setInitialDeviceIds([]);
    }
    setDevicesSyncedForProduct(pid);
  }, [open, product?.id, devicesQuery.data, devicesSyncedForProduct]);

  const availableDevices = useMemo(() => {
    const list: AdminDeviceOption[] = (devicesQuery.data || []).filter((d) => d.status === 1);
    const bLower = brand.trim().toLowerCase();
    const matching = list.filter((d) => {
      if (deviceType && d.device_type !== deviceType) return false;
      if (bLower && d.brand.toLowerCase() !== bLower) return false;
      return true;
    });
    return [...matching].sort((a, b) => a.device_name.localeCompare(b.device_name));
  }, [devicesQuery.data, brand, deviceType]);

  const selectedDevices = useMemo(() => {
    const byId = new Map((devicesQuery.data || []).map((d) => [d.id, d]));
    return selectedDeviceIds.map((id) => byId.get(id)).filter((d): d is AdminDeviceOption => Boolean(d));
  }, [devicesQuery.data, selectedDeviceIds]);

  const applySelectedDevices = (nextIds: string[]) => {
    setSelectedDeviceIds(nextIds);
    const byId = new Map((devicesQuery.data || []).map((d) => [d.id, d]));
    const normModel = (m: string) => (m || '').trim().toUpperCase().replace(/[\s\-_]+/g, '');
    const toDeviceList = (ids: string[]) =>
      ids.map((id) => byId.get(id)).filter((d): d is AdminDeviceOption => Boolean(d));
    const picked = toDeviceList(nextIds);
    const initiallyLinked = toDeviceList(initialDeviceIds);

    // Preserve manual model numbers/years (not owned by originally linked devices); recompute device-derived ones
    const initialDeviceModels = new Set(initiallyLinked.map((d) => normModel(d.model_number)).filter(Boolean));
    const initialDeviceYears = new Set(initiallyLinked.flatMap((d) => d.model_years || []));
    const manualModels = (product?.model_numbers || []).map(normModel).filter((m) => m && !initialDeviceModels.has(m));
    const manualYears = (product?.model_years || []).filter((y) => !initialDeviceYears.has(y));

    const nextModels = Array.from(
      new Set([...manualModels, ...picked.map((d) => normModel(d.model_number)).filter(Boolean)]),
    ).slice(0, 50);
    const nextYears = Array.from(
      new Set([...manualYears, ...picked.flatMap((d) => d.model_years || [])]),
    )
      .filter((y) => Number.isInteger(y) && y >= 1990 && y <= 2100)
      .sort((a, b) => a - b)
      .slice(0, 20);
    setModelNumbers(nextModels);
    setModelYears(nextYears.map(String));

    // device_name must stay a single clean label (max 120 chars) for website device facets & search
    setDeviceName(picked.length > 0 ? picked[0]!.device_name.slice(0, 120) : product?.device_name || '');

    const first = picked[0];
    if (!first) return;
    if (!series && first.series) setSeries(first.series);
    if (!aspectRatio && first.aspect_ratio) setAspectRatio(first.aspect_ratio);
    if ((!size || size === '14.2') && first.screen_size) setSize(String(first.screen_size));
    if (!brand && first.brand) setBrand(first.brand);
  };

  const previewCategories = useMemo(() => {
    const cats = categoriesQuery.data || [];
    const ids = computePreviewCategoryIds(
      {
        device_type: deviceType,
        brand,
        is_privacy: productType === 'PRIVACY',
        category_overrides: categoryOverrides,
      },
      cats,
    );
    return cats
      .filter((c) => c.status === 1 && ids.has(c.id))
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  }, [categoriesQuery.data, deviceType, brand, productType, categoryOverrides]);

  const nameTrim = name.trim();
  const slugTrim = slug.trim();
  const sizeTrim = size.trim();
  const priceNum = Number(price);
  const priceError = price === '' || Number.isNaN(priceNum) ? 'Price is required.' : priceNum < 0 ? 'Price cannot be negative.' : '';
  const nameError = !nameTrim ? 'Product name is required.' : nameTrim.length < 2 ? 'Name must be at least 2 characters.' : '';
  const sizeError = !sizeTrim ? 'Screen size is required.' : '';
  const slugError = slugTrim && !SLUG_RE.test(slugTrim) ? 'Slug can contain lowercase letters, numbers, and hyphens only.' : '';
  const show = (key: string) => submitted || !!touched[key];

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setImages((prev) => [...prev, { url, alt: name || file.name }]);
    } catch (err: any) {
      setError(err?.message || 'Image upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    setImages((prev) => [...prev, { url: trimmed, alt: name || 'Product image' }]);
    setImageUrlInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');
    if (nameError || priceError || sizeError || slugError) return;
    setSaving(true);
    try {
      const payload: Partial<AdminProduct> = {
        name: nameTrim,
        ...(slugTrim ? { slug: slugTrim } : {}),
        subtitle: subtitle.trim(),
        ribbon: ribbon.trim(),
        price: priceNum,
        size: sizeTrim,
        product_type: productType.trim(),
        device_type: deviceType,
        brand: brand.trim(),
        device_name: deviceName.trim(),
        series: series.trim(),
        model_numbers: modelNumbers,
        model_years: modelYears.map(Number),
        aspect_ratio: aspectRatio,
        finish,
        search_keywords: keywords,
        category_overrides: categoryOverrides,
        compatible_device_ids: selectedDeviceIds,
        full_html: fullHtml,
        meta_title: metaTitle.trim(),
        meta_description: metaDescription.trim(),
        features: featuresText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        specs: specsList
          .filter((s) => s.label.trim() && s.value.trim())
          .map((s) => ({ label: s.label.trim(), value: s.value.trim() })),
        is_available: isAvailable,
        status,
        images: images.map((img) => ({ url: img.url, alt: img.alt || '' })),
      };
      if (product) {
        await updateProduct(product.id, payload);
        toast.success('Product updated.');
      } else {
        await createProduct(payload);
        toast.success('Product created.');
      }
      queryClient.invalidateQueries({ queryKey: ['admin-devices'] });
      queryClient.invalidateQueries({ queryKey: ['admin-devices-for-product'] });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const isViewMode = Boolean(product) && activeTab === 'view';
  const viewCategories = useMemo(() => {
    const cats = categoriesQuery.data || [];
    if (product?.category_ids) {
      const savedIds = new Set(product.category_ids);
      return cats.filter((c) => savedIds.has(c.id)).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
    }
    return previewCategories;
  }, [categoriesQuery.data, product?.category_ids, previewCategories]);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={product ? (isViewMode ? 'Product Details' : 'Edit Product') : 'Add Product'}
      subtitle={product ? `Slug: ${product.slug}` : 'Create a new screen guard listing'}
      footer={
        isViewMode ? (
          <>
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button onClick={() => setActiveTab('edit')}>
              <Pencil size={14} /> Edit Details
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="product-form" loading={saving} disabled={saving}>
              {product ? 'Save Changes' : 'Create Product'}
            </Button>
          </>
        )
      }
    >
      {product && (
        <div className="mb-4">
          <Tabs
            stretch
            value={activeTab}
            onChange={(id) => setActiveTab(id as 'view' | 'edit')}
            tabs={[
              { id: 'view', label: 'View Details', icon: <Eye size={14} /> },
              { id: 'edit', label: 'Edit Details', icon: <Pencil size={14} /> },
            ]}
          />
        </div>
      )}

      {isViewMode && product ? (
        <div className="space-y-4">
          {images.length > 0 && (
            <div className="grid grid-cols-3 gap-2.5">
              {images.map((img, idx) => (
                <div key={`${img.url}-${idx}`} className="rounded-xl border border-border bg-white p-2">
                  <img
                    src={resolveAssetUrl(img.url)}
                    alt={img.alt || product.name}
                    className="h-20 w-full object-contain rounded-lg"
                  />
                </div>
              ))}
            </div>
          )}

          <DetailGrid
            items={[
              { label: 'Product Name', value: product.name, full: true },
              { label: 'URL Slug', value: product.slug, mono: true, copyValue: product.slug, full: true },
              { label: 'Price', value: `₹${Number(product.price).toFixed(2)}` },
              { label: 'Screen Size', value: `${product.size}"` },
              {
                label: 'Stock',
                value: (
                  <StatusBadge
                    label={product.is_available ? 'In stock' : 'Out of stock'}
                    tone={product.is_available ? 'success' : 'warning'}
                  />
                ),
              },
              {
                label: 'Status',
                value: (
                  <StatusBadge
                    label={product.status === 1 ? 'Published' : 'Draft'}
                    tone={product.status === 1 ? 'success' : 'neutral'}
                  />
                ),
              },
              { label: 'Brand', value: product.brand || '—' },
              { label: 'Device Type', value: product.device_type || 'laptop' },
              { label: 'Product Type', value: product.product_type || 'PRIVACY' },
              { label: 'Finish', value: product.finish || '—' },
              { label: 'Aspect Ratio', value: product.aspect_ratio || '—' },
              { label: 'Ribbon', value: product.ribbon || '—' },
              ...(product.subtitle ? [{ label: 'Subtitle', value: product.subtitle, full: true }] : []),
            ]}
          />

          <DrawerSection title="Compatible Devices">
            {selectedDevices.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {selectedDevices.map((d) => (
                  <span
                    key={d.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
                  >
                    {d.device_name} ({d.model_number})
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No compatible devices linked yet.</p>
            )}
          </DrawerSection>

          <DrawerSection title="Categories">
            {(viewCategories.length > 0) ? (
              <div className="flex flex-wrap gap-1.5">
                {viewCategories.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-foreground"
                  >
                    {c.name}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No categories matched.</p>
            )}
          </DrawerSection>

          {(product.meta_title || product.meta_description) && (
            <DrawerSection title="SEO Metadata">
              <DetailGrid
                items={[
                  { label: 'Meta Title', value: product.meta_title || '—', full: true },
                  { label: 'Meta Description', value: product.meta_description || '—', full: true },
                ]}
              />
            </DrawerSection>
          )}
        </div>
      ) : (
      <form id="product-form" noValidate onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert tone="error" message={error} />}

        <FormField label="Product Name" required error={show('name') ? nameError : undefined}>
          <input
            aria-label="Product name"
            value={name}
            onChange={(e) => {
              const val = e.target.value;
              setName(val);
              if (!slugManual) setSlug(slugify(val));
              if (error) setError('');
            }}
            onBlur={() => setTouched((t) => ({ ...t, name: true }))}
            aria-invalid={show('name') && !!nameError}
            className={controlClass(show('name') && !!nameError)}
            placeholder="e.g. MacBook Pro 14.2 Inch Privacy Screen Guard"
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Price (₹)" required error={show('price') ? priceError : undefined}>
            <input
              aria-label="Product price"
              type="number"
              min="0"
              step="1"
              value={price}
              onChange={(e) => { setPrice(e.target.value); if (error) setError(''); }}
              onBlur={() => setTouched((t) => ({ ...t, price: true }))}
              aria-invalid={show('price') && !!priceError}
              className={controlClass(show('price') && !!priceError)}
            />
          </FormField>
          <FormField label="Screen Size (inches)" required error={show('size') ? sizeError : undefined}>
            <input
              aria-label="Screen size"
              value={size}
              onChange={(e) => { setSize(e.target.value); if (error) setError(''); }}
              onBlur={() => setTouched((t) => ({ ...t, size: true }))}
              aria-invalid={show('size') && !!sizeError}
              className={controlClass(show('size') && !!sizeError)}
              placeholder="14.2"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Type" hint={productType === 'PRIVACY' ? 'Privacy filter: Yes (derived)' : 'Privacy filter: No (derived)'}>
            <select aria-label="Product type" value={productType} onChange={(e) => setProductType(e.target.value)} className={inputClass}>
              {(optionsQuery.data?.product_types || ['PRIVACY', 'SCREEN_PROTECTOR', 'MATTE', 'GLOSSY', 'BLUE_LIGHT', 'CLEAR']).map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Ribbon Tag">
            <input aria-label="Ribbon tag" value={ribbon} onChange={(e) => setRibbon(e.target.value)} className={inputClass} placeholder="Best Seller" />
          </FormField>
        </div>

        <FormField label="Subtitle">
          <input aria-label="Subtitle" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className={inputClass} placeholder="Short one-line summary" />
        </FormField>

        <FormField
          label="URL Slug"
          hint={product ? 'Changing a published slug will break existing product links.' : 'Leave blank to auto-generate from product name.'}
          error={show('slug') ? slugError : undefined}
        >
          <input
            value={slug}
            onChange={(e) => {
              const val = e.target.value;
              setSlug(val);
              setSlugManual(val.trim().length > 0);
              if (error) setError('');
            }}
            onBlur={() => setTouched((t) => ({ ...t, slug: true }))}
            aria-invalid={show('slug') && !!slugError}
            className={clsx(controlClass(show('slug') && !!slugError), 'font-mono text-xs')}
            aria-label="URL slug"
            placeholder="auto-generated-from-name"
          />
        </FormField>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-foreground">Product Images</label>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary">
              <Upload size={14} />
              {uploading ? 'Uploading...' : 'Upload Image'}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUploadFile} className="hidden" disabled={uploading} />
            </label>
            <div className="flex flex-1 min-w-[200px] gap-2">
              <input
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Or paste image URL..."
                className={`${inputClass} py-2 text-xs`}
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAddImageUrl}>
                <Plus size={14} /> Add
              </Button>
            </div>
          </div>

          {images.length > 0 && (
            <div className="grid grid-cols-3 gap-3 pt-2">
              {images.map((img, idx) => (
                <div key={`${img.url}-${idx}`} className="relative group rounded-xl border border-border bg-muted/30 p-2">
                  <img src={resolveAssetUrl(img.url)} alt={img.alt || 'Product'} className="h-20 w-full object-contain rounded-lg bg-white" />
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-1.5 right-1.5 rounded-full bg-white/90 p-1 text-destructive shadow-sm hover:bg-red-50"
                    aria-label="Remove image"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <FormField label="Description (HTML)">
          <textarea value={fullHtml} onChange={(e) => setFullHtml(e.target.value)} rows={5} className={inputClass} placeholder="<p>Product details...</p>" />
        </FormField>

        <DrawerSection
          title="Features & Specifications"
          description="Bullet features and spec rows shown on the product page"
        >
          <FormField label="Product Features" hint="One feature per line">
            <textarea
              aria-label="Product features"
              value={featuresText}
              onChange={(e) => setFeaturesText(e.target.value)}
              rows={4}
              className={inputClass}
              placeholder={'9H hardness coating\nAnti-fingerprint oleophobic layer\n99% optical clarity'}
            />
          </FormField>
          <FormField label="Specifications" hint="Label / value pairs (e.g. Hardness — 9H)">
            <div className="space-y-2">
              {specsList.map((s, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    aria-label={`Specification ${idx + 1} label`}
                    value={s.label}
                    onChange={(e) =>
                      setSpecsList((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row)),
                      )
                    }
                    className={`${inputClass} flex-1`}
                    placeholder="Label (e.g. Hardness)"
                  />
                  <input
                    aria-label={`Specification ${idx + 1} value`}
                    value={s.value}
                    onChange={(e) =>
                      setSpecsList((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, value: e.target.value } : row)),
                      )
                    }
                    className={`${inputClass} flex-1`}
                    placeholder="Value (e.g. 9H)"
                  />
                  <button
                    type="button"
                    aria-label={`Remove specification ${idx + 1}`}
                    onClick={() => setSpecsList((prev) => prev.filter((_, i) => i !== idx))}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border text-destructive hover:bg-red-50"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSpecsList((prev) => [...prev, { label: '', value: '' }])}
              >
                <Plus size={14} /> Add Specification
              </Button>
            </div>
          </FormField>
        </DrawerSection>

        <DrawerSection title="Device & Compatibility">
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Device Type">
                <select
                  aria-label="Device type"
                  value={deviceType}
                  onChange={(e) => setDeviceType(e.target.value as 'laptop' | 'tablet' | 'mobile')}
                  className={inputClass}
                >
                  <option value="laptop">Laptop</option>
                  <option value="tablet">Tablet</option>
                  <option value="mobile">Mobile</option>
                </select>
              </FormField>
              <FormField label="Brand">
                <select
                  aria-label="Product brand"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select Brand</option>
                  {(optionsQuery.data?.brands || []).map((b) => (
                    <option key={b.id} value={b.name}>{b.name}</option>
                  ))}
                  {brand && !(optionsQuery.data?.brands || []).some((b) => b.name === brand) && (
                    <option value={brand}>{brand}</option>
                  )}
                </select>
              </FormField>
            </div>

            <FormField
              label="Compatible Devices"
              hint="Select a device from the dropdown to link it and auto-fill model numbers, years & specs."
            >
              <select
                aria-label="Add compatible device"
                value=""
                onChange={(e) => {
                  const id = e.target.value;
                  if (!id || selectedDeviceIds.includes(id)) return;
                  applySelectedDevices([...selectedDeviceIds, id]);
                }}
                className={inputClass}
                disabled={devicesQuery.isLoading}
              >
                <option value="">
                  {devicesQuery.isLoading
                    ? 'Loading devices...'
                    : availableDevices.length === 0
                      ? 'No devices found for selected brand/type'
                      : '+ Select device to link...'}
                </option>
                {availableDevices
                  .filter((d) => !selectedDeviceIds.includes(d.id))
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.device_name} ({d.model_number}) — {d.screen_size}&quot;
                    </option>
                  ))}
              </select>

              {selectedDevices.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {selectedDevices.map((d) => (
                    <span
                      key={d.id}
                      className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
                    >
                      <span>{d.device_name}</span>
                      <span className="font-mono text-[10px] opacity-80">({d.model_number})</span>
                      <button
                        type="button"
                        onClick={() =>
                          applySelectedDevices(selectedDeviceIds.filter((id) => id !== d.id))
                        }
                        aria-label={`Remove ${d.device_name}`}
                        className="rounded-full p-0.5 hover:bg-primary/20"
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {(deviceName || modelNumbers.length > 0 || modelYears.length > 0 || series) && (
                <div className="mt-2 rounded-lg bg-slate-50 border border-border/70 px-3 py-2 text-[11px] text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
                  {deviceName && (
                    <span>
                      <strong className="text-foreground">Device:</strong> {deviceName}
                    </span>
                  )}
                  {series && (
                    <span>
                      <strong className="text-foreground">Series:</strong> {series}
                    </span>
                  )}
                  {modelNumbers.length > 0 && (
                    <span>
                      <strong className="text-foreground">Models:</strong>{' '}
                      <span className="font-mono">{modelNumbers.join(', ')}</span>
                    </span>
                  )}
                  {modelYears.length > 0 && (
                    <span>
                      <strong className="text-foreground">Years:</strong> {modelYears.join(', ')}
                    </span>
                  )}
                </div>
              )}
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Aspect Ratio">
                <select aria-label="Aspect ratio" value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)} className={inputClass}>
                  <option value="">Select Ratio</option>
                  {(optionsQuery.data?.aspect_ratios || ['16:9', '16:10', '3:2', '4:3', '21:9']).map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </FormField>
              <FormField label="Finish">
                <select aria-label="Finish" value={finish} onChange={(e) => setFinish(e.target.value)} className={inputClass}>
                  <option value="">Select Finish</option>
                  {(optionsQuery.data?.finish_types || ['Matte', 'Glossy']).map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </FormField>
            </div>

            <FormField label="Extra Search Keywords" hint="Press Enter or comma to add aliases">
              <TagInput
                ariaLabel="Extra search keywords tag input"
                values={keywords}
                onChange={setKeywords}
                normalize={normalizeKeywordTag}
                placeholder="anti-glare, retina, touch bar"
              />
            </FormField>

            <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-2">
              <p className="text-xs font-semibold text-foreground">
                Appears in ({previewCategories.length} categor{previewCategories.length === 1 ? 'y' : 'ies'})
              </p>
              {previewCategories.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {categoriesQuery.isLoading ? 'Loading categories…' : 'No matching categories yet.'}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5" data-testid="appears-in-preview">
                  {previewCategories.map((c) => (
                    <span
                      key={c.id}
                      title={`Level ${c.level} · ${c.slug}`}
                      className={clsx(
                        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border',
                        categoryOverrides.includes(c.id)
                          ? 'bg-primary text-white border-primary'
                          : 'bg-white text-foreground border-border',
                      )}
                    >
                      {c.name}
                    </span>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => setOverridePickerOpen((v) => !v)}
                className="text-xs font-medium text-primary hover:underline"
              >
                {overridePickerOpen
                  ? 'Hide manual category overrides'
                  : `Manual category overrides (${categoryOverrides.length})`}
              </button>
              {overridePickerOpen && (
                <div className="max-h-48 overflow-y-auto space-y-1 rounded-lg border border-border bg-white p-2">
                  {(categoriesQuery.data || [])
                    .filter((c) => c.status === 1 && c.level > 0)
                    .map((c) => (
                      <label key={c.id} className="flex items-center gap-2 text-xs cursor-pointer py-0.5">
                        <input
                          type="checkbox"
                          checked={categoryOverrides.includes(c.id)}
                          onChange={(e) =>
                            setCategoryOverrides((prev) =>
                              e.target.checked
                                ? Array.from(new Set([...prev, c.id]))
                                : prev.filter((id) => id !== c.id),
                            )
                          }
                        />
                        <span style={{ paddingLeft: `${(c.level - 1) * 12}px` }}>{c.name}</span>
                      </label>
                    ))}
                </div>
              )}
            </div>
          </div>
        </DrawerSection>

        <DrawerSection title="SEO Metadata" description="Custom search engine title &amp; description">
          <FormField label="Meta Title">
            <input value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} className={inputClass} placeholder="e.g., MacBook Air 15 Privacy Screen Guard (A3241)" />
          </FormField>
          <FormField label="Meta Description">
            <textarea value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} rows={2} className={inputClass} placeholder="Short summary for Google search results..." />
          </FormField>
        </DrawerSection>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center rounded-xl border border-border bg-white p-4">
          <Switch checked={isAvailable} onChange={setIsAvailable} label="In Stock / Available" />
          <FormField label="Publish Status">
            <select aria-label="Publish status" value={status} onChange={(e) => setStatus(Number(e.target.value))} className={inputClass}>
              <option value={1}>Published</option>
              <option value={0}>Draft</option>
            </select>
          </FormField>
        </div>
      </form>
      )}
    </Drawer>
  );
}
