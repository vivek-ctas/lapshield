import React, { useEffect, useState } from 'react';
import { Upload, Plus, Trash2 } from 'lucide-react';
import { Alert, Button, Drawer, FormField, Switch, inputClass } from '@/components/ui';
import { resolveAssetUrl } from '@/utils/api';
import { useToast } from '@/contexts/ToastContext';
import { clsx } from 'clsx';
import {
  createProduct,
  updateProduct,
  uploadImage,
  type AdminProduct,
  type ProductImage,
} from '../api/products.api';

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
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  product: AdminProduct | null;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [ribbon, setRibbon] = useState('');
  const [price, setPrice] = useState('1299');
  const [size, setSize] = useState('14.2');
  const [productType, setProductType] = useState('PRIVACY');
  const [fullHtml, setFullHtml] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [status, setStatus] = useState<number>(1);
  const [images, setImages] = useState<ProductImage[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (product) {
      setName(product.name || '');
      setSlug(product.slug || '');
      setSubtitle(product.subtitle || '');
      setRibbon(product.ribbon || '');
      setPrice(String(product.price ?? 0));
      setSize(product.size || '14.2');
      setProductType(product.product_type || 'PRIVACY');
      setFullHtml(product.full_html || product.description || '');
      setIsAvailable(product.is_available ?? true);
      setStatus(product.status ?? 1);
      setImages(product.images || []);
    } else {
      setName('');
      setSlug('');
      setSubtitle('');
      setRibbon('Best Seller');
      setPrice('1299');
      setSize('14.2');
      setProductType('PRIVACY');
      setFullHtml('');
      setIsAvailable(true);
      setStatus(1);
      setImages([]);
    }
    setImageUrlInput('');
    setError('');
    setTouched({});
    setSubmitted(false);
  }, [product, open]);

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
        full_html: fullHtml,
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
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={product ? 'Edit Product' : 'Add Product'}
      subtitle={product ? `Slug: ${product.slug}` : 'Create a new screen guard listing'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="product-form" loading={saving} disabled={saving}>
            {product ? 'Save Changes' : 'Create Product'}
          </Button>
        </>
      }
    >
      <form id="product-form" noValidate onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert tone="error" message={error} />}

        <FormField label="Product Name" required error={show('name') ? nameError : undefined}>
          <input
            value={name}
            onChange={(e) => { setName(e.target.value); if (error) setError(''); }}
            onBlur={() => setTouched((t) => ({ ...t, name: true }))}
            aria-invalid={show('name') && !!nameError}
            className={controlClass(show('name') && !!nameError)}
            placeholder="e.g. MacBook Pro 14.2 Inch Privacy Screen Guard"
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Price (₹)" required error={show('price') ? priceError : undefined}>
            <input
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
          <FormField label="Type">
            <select value={productType} onChange={(e) => setProductType(e.target.value)} className={inputClass}>
              <option value="PRIVACY">PRIVACY</option>
              <option value="MATTE">MATTE</option>
              <option value="BLUE_LIGHT">BLUE_LIGHT</option>
              <option value="CLEAR">CLEAR</option>
            </select>
          </FormField>
          <FormField label="Ribbon Tag">
            <input value={ribbon} onChange={(e) => setRibbon(e.target.value)} className={inputClass} placeholder="Best Seller" />
          </FormField>
        </div>

        <FormField label="Subtitle">
          <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className={inputClass} placeholder="Short one-line summary" />
        </FormField>

        <FormField
          label="URL Slug"
          hint={product ? 'Changing a published slug will break existing product links.' : 'Leave blank to auto-generate from product name.'}
          error={show('slug') ? slugError : undefined}
        >
          <input
            value={slug}
            onChange={(e) => { setSlug(e.target.value); if (error) setError(''); }}
            onBlur={() => setTouched((t) => ({ ...t, slug: true }))}
            aria-invalid={show('slug') && !!slugError}
            className={clsx(controlClass(show('slug') && !!slugError), 'font-mono text-xs')}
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center rounded-xl border border-border bg-white p-4">
          <Switch checked={isAvailable} onChange={setIsAvailable} label="In Stock / Available" />
          <FormField label="Publish Status">
            <select value={status} onChange={(e) => setStatus(Number(e.target.value))} className={inputClass}>
              <option value={1}>Published</option>
              <option value={0}>Draft</option>
            </select>
          </FormField>
        </div>
      </form>
    </Drawer>
  );
}
