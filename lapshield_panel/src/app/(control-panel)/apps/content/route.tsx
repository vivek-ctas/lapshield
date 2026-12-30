import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Image as ImageIcon,
  Layers,
  ListOrdered,
  MessageSquareQuote,
  Pencil,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Alert,
  Button,
  ConfirmDialog,
  Drawer,
  EmptyState,
  FormField,
  ListingHeader,
  Skeleton,
  Tabs,
  inputClass,
} from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';
import { resolveAssetUrl } from '@/utils/api';
import { useToast } from '@/contexts/ToastContext';
import { uploadImage } from '../products/api/products.api';

type SectionKey = 'home_gallery' | 'pillars' | 'install_steps' | 'reviews' | 'stats';

interface FieldDef {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'image';
  defaultValue: any;
  required?: boolean;
}

const SECTION_ICONS: Record<SectionKey, React.ReactNode> = {
  home_gallery: <ImageIcon size={14} />,
  pillars: <ShieldCheck size={14} />,
  install_steps: <ListOrdered size={14} />,
  reviews: <MessageSquareQuote size={14} />,
  stats: <BarChart3 size={14} />,
};

const SECTION_CONFIG: Record<SectionKey, { label: string; fields: FieldDef[] }> = {
  home_gallery: {
    label: 'Home Gallery',
    fields: [
      { key: 'id', label: 'ID', type: 'text', defaultValue: 'item', required: true },
      { key: 'title', label: 'Title', type: 'text', defaultValue: '', required: true },
      { key: 'image', label: 'Image URL', type: 'image', defaultValue: '', required: true },
    ],
  },
  pillars: {
    label: 'Pillars (Advantage)',
    fields: [
      { key: 'id', label: 'ID', type: 'text', defaultValue: 'pillar', required: true },
      { key: 'title', label: 'Title', type: 'text', defaultValue: '', required: true },
      { key: 'desc', label: 'Description', type: 'textarea', defaultValue: '', required: true },
    ],
  },
  install_steps: {
    label: 'Install Steps',
    fields: [
      { key: 'num', label: 'Step Number', type: 'text', defaultValue: '01', required: true },
      { key: 'title', label: 'Title', type: 'text', defaultValue: '', required: true },
      { key: 'desc', label: 'Description', type: 'textarea', defaultValue: '', required: true },
    ],
  },
  reviews: {
    label: 'Reviews',
    fields: [
      { key: 'id', label: 'ID', type: 'number', defaultValue: 1, required: true },
      { key: 'author', label: 'Author', type: 'text', defaultValue: '', required: true },
      { key: 'role', label: 'Role', type: 'text', defaultValue: '', required: true },
      { key: 'rating', label: 'Rating (1-5)', type: 'number', defaultValue: 5, required: true },
      { key: 'quote', label: 'Quote', type: 'textarea', defaultValue: '', required: true },
    ],
  },
  stats: {
    label: 'Standards Stats',
    fields: [
      { key: 'value', label: 'Value', type: 'text', defaultValue: '', required: true },
      { key: 'label', label: 'Label', type: 'text', defaultValue: '', required: true },
    ],
  },
};

export default function ContentRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [activeKey, setActiveKey] = useState<SectionKey>('home_gallery');
  const [items, setItems] = useState<any[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-content'],
    queryFn: async () => {
      const res = await apiFetch<{ data: { sections: Array<{ key: string; items: any[] }> } }>(
        '/content',
      );
      return res.data.sections;
    },
  });

  useEffect(() => {
    const found = data?.find((s) => s.key === activeKey);
    setItems(found?.items ? JSON.parse(JSON.stringify(found.items)) : []);
  }, [data, activeKey]);

  const cfg = SECTION_CONFIG[activeKey];
  const controlClass = (invalid = false) =>
    `${inputClass} ${invalid ? 'border-destructive focus:border-destructive focus:ring-destructive/20' : 'border-input focus:border-primary focus:ring-primary/20'}`;

  const persistItems = async (nextItems: any[], successMsg: string) => {
    setSaving(true);
    try {
      await apiFetch(`/content/${activeKey}`, {
        method: 'PUT',
        body: JSON.stringify({ items: nextItems }),
      });
      setItems(nextItems);
      await queryClient.invalidateQueries({ queryKey: ['admin-content'] });
      toast.success(successMsg);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save section');
      throw e;
    } finally {
      setSaving(false);
    }
  };

  const openAddDrawer = () => {
    const blank: Record<string, any> = {};
    for (const f of cfg.fields) {
      blank[f.key] = f.key === 'id' && f.type === 'number' ? items.length + 1 : f.defaultValue;
    }
    setDraft(blank);
    setEditIndex(null);
    setTouched({});
    setSubmitted(false);
    setFormError('');
    setDrawerOpen(true);
  };

  const openEditDrawer = (idx: number) => {
    setDraft(JSON.parse(JSON.stringify(items[idx] || {})));
    setEditIndex(idx);
    setTouched({});
    setSubmitted(false);
    setFormError('');
    setDrawerOpen(true);
  };

  const fieldError = (f: FieldDef): string => {
    const val = draft[f.key];
    if (!f.required) return '';
    if (f.type === 'number') {
      if (val === '' || val === null || val === undefined || !Number.isFinite(Number(val)))
        return `${f.label} is required.`;
      if (
        f.key === 'rating' &&
        (!Number.isInteger(Number(val)) || Number(val) < 1 || Number(val) > 5)
      ) {
        return 'Rating must be a whole number between 1 and 5.';
      }
      return '';
    }
    const s = String(val ?? '').trim();
    if (!s) return `${f.label} is required.`;
    if (f.type === 'image') {
      if (/\s/.test(s) || !(s.startsWith('/') || /^https?:\/\/.+/i.test(s))) {
        return 'Enter a valid image URL or /uploads/... path.';
      }
    }
    return '';
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFormError('');
    const hasError = cfg.fields.some((f) => fieldError(f));
    if (hasError) {
      setFormError('Please fix the highlighted fields.');
      return;
    }
    const next = [...items];
    const normalized = { ...draft };
    for (const f of cfg.fields) {
      if (f.type === 'number') normalized[f.key] = Number(normalized[f.key]);
      else if (typeof normalized[f.key] === 'string') normalized[f.key] = normalized[f.key].trim();
    }
    if (editIndex === null) {
      next.push(normalized);
    } else {
      next[editIndex] = normalized;
    }
    try {
      await persistItems(
        next,
        editIndex === null ? `Added item to ${cfg.label}.` : `Updated item in ${cfg.label}.`,
      );
      setDrawerOpen(false);
    } catch (e: any) {
      setFormError(e?.message || 'Failed to save section.');
    }
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    const next = [...items];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    await persistItems(next, `Reordered ${cfg.label}.`);
  };

  const handleDelete = async () => {
    if (deleteIndex === null) return;
    const next = items.filter((_, i) => i !== deleteIndex);
    try {
      await persistItems(next, `Removed item from ${cfg.label}.`);
      setDeleteIndex(null);
    } catch {
      // handled
    }
  };

  const handleImageUpload = async (key: string, file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setDraft((prev) => ({ ...prev, [key]: url }));
      setTouched((p) => ({ ...p, [key]: true }));
      setFormError('');
      toast.success('Image uploaded.');
    } catch (e: any) {
      toast.error(e?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <ListingHeader
        icon={<Layers size={19} />}
        title="Site Content"
        subtitle="Edit homepage gallery, pillars, install steps, reviews, and standards stats"
        actions={
          <Button size="sm" onClick={openAddDrawer}>
            <Plus size={15} /> Add Item
          </Button>
        }
        filters={
          <div className="w-full flex items-center justify-between gap-3">
            <Tabs
              variant="dark"
              label="Site content sections"
              value={activeKey}
              onChange={(id) => setActiveKey(id as SectionKey)}
              tabs={(Object.keys(SECTION_CONFIG) as SectionKey[]).map((key) => ({
                id: key,
                label: SECTION_CONFIG[key].label,
                icon: SECTION_ICONS[key],
              }))}
            />
            <span className="hidden sm:inline rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-200 shrink-0">
              {items.length} item(s)
            </span>
          </div>
        }
      />

      {error && <Alert tone="error" message={(error as Error).message} />}

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-44 w-full rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={`No items in ${cfg.label}`}
          description="Click Add Item to create your first entry for this section."
          action={
            <Button onClick={openAddDrawer}>
              <Plus size={15} /> Add Item
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.map((item, idx) => (
            <article
              key={`${activeKey}-${idx}`}
              className="group flex flex-col rounded-2xl border border-border bg-white overflow-hidden shadow-sm hover:shadow-md transition-shadow"
            >
              {/* Card body tailored by section */}
              {activeKey === 'home_gallery' && (
                <>
                  <div className="relative aspect-[16/10] bg-slate-50 border-b border-border/70">
                    <img
                      src={resolveAssetUrl(item.image)}
                      alt={item.title || 'Gallery'}
                      className="absolute inset-0 h-full w-full object-contain p-2.5"
                    />
                    <span className="absolute top-2.5 left-2.5 rounded-md bg-white/95 border border-border px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                      {item.id}
                    </span>
                  </div>
                  <div className="p-4 flex-1">
                    <h3 className="font-display text-sm font-semibold text-foreground line-clamp-1">
                      {item.title}
                    </h3>
                  </div>
                </>
              )}

              {activeKey === 'pillars' && (
                <div className="p-4 flex-1 space-y-2">
                  <span className="inline-block rounded-md bg-accent px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                    {item.id}
                  </span>
                  <h3 className="font-display text-sm font-semibold text-foreground line-clamp-1">
                    {item.title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                    {item.desc}
                  </p>
                </div>
              )}

              {activeKey === 'install_steps' && (
                <div className="p-4 flex-1 space-y-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                    {item.num}
                  </span>
                  <h3 className="font-display text-sm font-semibold text-foreground line-clamp-1">
                    {item.title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                    {item.desc}
                  </p>
                </div>
              )}

              {activeKey === 'reviews' && (
                <div className="p-4 flex-1 space-y-2">
                  <div className="flex gap-0.5 text-amber-400">
                    {Array.from({ length: Number(item.rating || 5) }).map((_, i) => (
                      <Star key={i} size={13} fill="currentColor" />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                    “{item.quote}”
                  </p>
                  <div className="pt-1">
                    <p className="text-xs font-semibold text-foreground">{item.author}</p>
                    <p className="text-[11px] text-muted-foreground">{item.role}</p>
                  </div>
                </div>
              )}

              {activeKey === 'stats' && (
                <div className="p-5 flex-1 flex flex-col justify-center text-center">
                  <p className="font-display text-2xl font-bold text-primary">{item.value}</p>
                  <p className="mt-1 text-xs font-medium text-muted-foreground">{item.label}</p>
                </div>
              )}

              {/* Card footer actions */}
              <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-slate-50/70 px-3 py-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0 || saving}
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white hover:text-foreground disabled:opacity-30 disabled:pointer-events-none"
                    title="Move up"
                    aria-label="Move item up"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === items.length - 1 || saving}
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white hover:text-foreground disabled:opacity-30 disabled:pointer-events-none"
                    title="Move down"
                    aria-label="Move item down"
                  >
                    <ArrowDown size={13} />
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditDrawer(idx)}
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-primary transition-colors hover:bg-accent"
                    title="Edit item"
                    aria-label="Edit item"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteIndex(idx)}
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-destructive transition-colors hover:bg-red-50"
                    title="Delete item"
                    aria-label="Delete item"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editIndex === null ? `Add ${cfg.label} Item` : `Edit ${cfg.label} Item`}
        subtitle={`Section: ${cfg.label}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setDrawerOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="content-item-form" loading={saving}>
              {editIndex === null ? 'Add & Save' : 'Save Changes'}
            </Button>
          </>
        }
      >
        <form id="content-item-form" noValidate onSubmit={handleSaveDraft} className="space-y-4">
          {formError && <Alert tone="error" message={formError} />}
          {cfg.fields.map((f) => {
            const err = fieldError(f);
            const showErr = (submitted || touched[f.key]) && !!err;
            return (
              <FormField
                key={f.key}
                label={f.label}
                required={f.required}
                error={showErr ? err : undefined}
              >
                {f.type === 'textarea' ? (
                  <textarea
                    rows={4}
                    value={draft[f.key] ?? ''}
                    onChange={(e) => {
                      setDraft((prev) => ({ ...prev, [f.key]: e.target.value }));
                      if (formError) setFormError('');
                    }}
                    onBlur={() => setTouched((p) => ({ ...p, [f.key]: true }))}
                    aria-invalid={showErr || undefined}
                    className={controlClass(showErr)}
                  />
                ) : f.type === 'image' ? (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        value={draft[f.key] ?? ''}
                        onChange={(e) => {
                          setDraft((prev) => ({ ...prev, [f.key]: e.target.value }));
                          if (formError) setFormError('');
                        }}
                        onBlur={() => setTouched((p) => ({ ...p, [f.key]: true }))}
                        aria-invalid={showErr || undefined}
                        className={controlClass(showErr)}
                        placeholder="https://... or /uploads/..."
                      />
                      <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-medium hover:border-primary/40">
                        <Upload size={14} /> {uploading ? '...' : 'Upload'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          disabled={uploading}
                          onChange={(e) => handleImageUpload(f.key, e.target.files?.[0])}
                        />
                      </label>
                    </div>
                    {draft[f.key] && (
                      <img
                        src={resolveAssetUrl(draft[f.key])}
                        alt=""
                        className="h-32 w-full rounded-xl border border-border object-contain bg-white p-2"
                      />
                    )}
                  </div>
                ) : (
                  <input
                    type={f.type}
                    min={f.key === 'rating' ? 1 : undefined}
                    max={f.key === 'rating' ? 5 : undefined}
                    value={draft[f.key] ?? ''}
                    onChange={(e) => {
                      setDraft((prev) => ({
                        ...prev,
                        [f.key]:
                          f.type === 'number'
                            ? e.target.value === ''
                              ? ''
                              : Number(e.target.value)
                            : e.target.value,
                      }));
                      if (formError) setFormError('');
                    }}
                    onBlur={() => setTouched((p) => ({ ...p, [f.key]: true }))}
                    aria-invalid={showErr || undefined}
                    className={controlClass(showErr)}
                  />
                )}
              </FormField>
            );
          })}
        </form>
      </Drawer>

      <ConfirmDialog
        open={deleteIndex !== null}
        onClose={() => setDeleteIndex(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete item?"
        message={`Remove this item from ${cfg.label}?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
