import React, { useEffect, useState } from 'react';
import { Eye, Pencil, Upload } from 'lucide-react';
import {
  Alert,
  Button,
  DetailGrid,
  Drawer,
  DrawerSection,
  FormField,
  Select,
  StatusBadge,
  Tabs,
  inputClass,
} from '@/components/ui';
import { resolveAssetUrl } from '@/utils/api';
import { slugify } from '@/lib/slugify';
import { useToast } from '@/contexts/ToastContext';
import { uploadImage } from '../../products/api/products.api';
import { createBlogPost, updateBlogPost, type AdminBlogPost } from '../api/blog.api';
import { clsx } from 'clsx';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const controlClass = (invalid = false) =>
  clsx(
    inputClass,
    invalid
      ? 'border-destructive focus:border-destructive focus:ring-destructive/20'
      : 'border-input focus:border-primary focus:ring-primary/20',
  );

function isValidImageUrl(value: string): boolean {
  if (!value) return false;
  if (value.startsWith('/')) return true;
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function BlogDrawer({
  open,
  onClose,
  post,
  initialTab,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  post: AdminBlogPost | null;
  initialTab?: 'view' | 'edit';
  onSaved: () => void;
}) {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'view' | 'edit'>('edit');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManual, setSlugManual] = useState(false);
  const [excerpt, setExcerpt] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [content, setContent] = useState('');
  const [author, setAuthor] = useState('Lapshield Team');
  const [readTime, setReadTime] = useState('2 min read');
  const [status, setStatus] = useState<number>(1);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (post) {
      setTitle(post.title || '');
      setSlug(post.slug || '');
      setSlugManual(true);
      setExcerpt(post.excerpt || '');
      setCoverImage(post.cover_image || '');
      setContent(post.content || '');
      setAuthor(post.author || 'Lapshield Team');
      setReadTime(post.read_time || '2 min read');
      setStatus(post.status ?? 1);
    } else {
      setTitle('');
      setSlug('');
      setSlugManual(false);
      setExcerpt('');
      setCoverImage('');
      setContent('');
      setAuthor('Lapshield Team');
      setReadTime('2 min read');
      setStatus(1);
    }
    setActiveTab(post ? initialTab || 'view' : 'edit');
    setError('');
    setTouched({});
    setSubmitted(false);
  }, [post, open, initialTab]);

  const titleTrim = title.trim();
  const slugTrim = slug.trim();
  const excerptTrim = excerpt.trim();
  const coverTrim = coverImage.trim();
  const contentTrim = content.trim();

  const titleError = !titleTrim
    ? 'Title is required.'
    : titleTrim.length < 2
      ? 'Title must be at least 2 characters.'
      : titleTrim.length > 200
        ? 'Title must be 200 characters or less.'
        : '';
  const slugError = slugTrim
    ? slugTrim.length > 200
      ? 'Slug must be 200 characters or less.'
      : !SLUG_RE.test(slugTrim.toLowerCase()) || slugTrim !== slugTrim.toLowerCase()
        ? 'Use lowercase letters, numbers, and single hyphens (no leading/trailing hyphens).'
        : ''
    : !post && !slugify(titleTrim)
      ? 'Enter a slug or use a title with English letters/numbers.'
      : '';
  const excerptError = !excerptTrim
    ? 'Excerpt is required.'
    : excerptTrim.length < 2
      ? 'Excerpt must be at least 2 characters.'
      : excerptTrim.length > 500
        ? 'Excerpt must be 500 characters or less.'
        : '';
  const coverError = !coverTrim
    ? 'Cover image is required.'
    : !isValidImageUrl(coverTrim)
      ? 'Enter a valid image URL or /uploads/... path.'
      : '';
  const contentError = !contentTrim
    ? 'Content is required.'
    : content.length > 50000
      ? 'Content must be 50,000 characters or less.'
      : '';
  const authorError = author.trim().length > 120 ? 'Author must be 120 characters or less.' : '';
  const readTimeError =
    readTime.trim().length > 40 ? 'Read time must be 40 characters or less.' : '';

  const show = (key: string) => submitted || !!touched[key];

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setCoverImage(url);
      setError('');
      setTouched((t) => ({ ...t, cover_image: true }));
    } catch (err: any) {
      setError(err?.message || 'Cover upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');
    if (
      titleError ||
      slugError ||
      excerptError ||
      coverError ||
      contentError ||
      authorError ||
      readTimeError
    )
      return;
    setSaving(true);
    try {
      const payload: Partial<AdminBlogPost> = {
        title: titleTrim,
        ...(slugTrim ? { slug: slugTrim } : {}),
        excerpt: excerptTrim,
        cover_image: coverTrim,
        content,
        author: author.trim() || 'Lapshield Team',
        read_time: readTime.trim() || '2 min read',
        status,
      };
      if (post) {
        await updateBlogPost(post.id, payload);
        toast.success('Blog post updated.');
      } else {
        await createBlogPost(payload);
        toast.success(status === 1 ? 'Blog post published.' : 'Blog post saved as draft.');
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save blog post');
    } finally {
      setSaving(false);
    }
  };

  const isViewMode = Boolean(post) && activeTab === 'view';

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={post ? (isViewMode ? 'Blog Post Details' : 'Edit Blog Post') : 'New Blog Post'}
      subtitle={post ? `Slug: ${post.slug}` : 'Write an article for the Lapshield blog'}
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
            <Button type="submit" form="blog-form" loading={saving} disabled={saving}>
              {post ? 'Save Changes' : status === 1 ? 'Publish Post' : 'Save Draft'}
            </Button>
          </>
        )
      }
    >
      {post && (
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

      {isViewMode && post ? (
        <div className="space-y-4">
          {post.cover_image && (
            <div className="rounded-xl border border-border bg-white p-2">
              <img
                src={resolveAssetUrl(post.cover_image)}
                alt={post.title}
                className="h-44 w-full object-cover rounded-lg"
              />
            </div>
          )}
          <DetailGrid
            items={[
              { label: 'Title', value: post.title, full: true },
              { label: 'Slug', value: post.slug, mono: true, copyValue: post.slug, full: true },
              { label: 'Author', value: post.author || 'Lapshield Team' },
              { label: 'Read Time', value: post.read_time || '2 min read' },
              {
                label: 'Status',
                value: (
                  <StatusBadge
                    label={post.status === 1 ? 'Published' : 'Draft'}
                    tone={post.status === 1 ? 'success' : 'neutral'}
                  />
                ),
              },
              { label: 'Excerpt', value: post.excerpt || '—', full: true },
            ]}
          />
          {post.content && (
            <DrawerSection title="Content Preview">
              <div
                className="prose prose-sm max-w-none text-foreground/85 max-h-64 overflow-y-auto"
                dangerouslySetInnerHTML={{ __html: post.content }}
              />
            </DrawerSection>
          )}
        </div>
      ) : (
        <form id="blog-form" noValidate onSubmit={handleSubmit} className="space-y-4">
          {error && <Alert tone="error" message={error} />}

          <FormField label="Title" required error={show('title') ? titleError : undefined}>
            <input
              value={title}
              onChange={(e) => {
                const val = e.target.value;
                setTitle(val);
                if (!slugManual) setSlug(slugify(val));
                if (error) setError('');
              }}
              onBlur={() => setTouched((t) => ({ ...t, title: true }))}
              aria-invalid={show('title') && !!titleError}
              className={controlClass(show('title') && !!titleError)}
              placeholder="How to Choose a Laptop Privacy Screen"
            />
          </FormField>

          <FormField
            label="URL Slug"
            hint="Leave blank to auto-generate from title."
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
              placeholder="how-to-choose-privacy-screen"
            />
          </FormField>

          <FormField
            label="Excerpt / Description"
            required
            error={show('excerpt') ? excerptError : undefined}
          >
            <textarea
              value={excerpt}
              onChange={(e) => {
                setExcerpt(e.target.value);
                if (error) setError('');
              }}
              onBlur={() => setTouched((t) => ({ ...t, excerpt: true }))}
              aria-invalid={show('excerpt') && !!excerptError}
              rows={2}
              className={controlClass(show('excerpt') && !!excerptError)}
              placeholder="Short summary shown on the blog listing..."
            />
          </FormField>

          <FormField
            label="Cover Image URL"
            required
            error={show('cover_image') ? coverError : undefined}
          >
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  value={coverImage}
                  onChange={(e) => {
                    setCoverImage(e.target.value);
                    if (error) setError('');
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, cover_image: true }))}
                  aria-invalid={show('cover_image') && !!coverError}
                  className={controlClass(show('cover_image') && !!coverError)}
                  placeholder="https://... or /uploads/..."
                />
                <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary">
                  <Upload size={14} />
                  {uploading ? '...' : 'Upload'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleUpload}
                    className="hidden"
                    disabled={uploading}
                  />
                </label>
              </div>
              {coverImage && (
                <img
                  src={resolveAssetUrl(coverImage)}
                  alt="Cover preview"
                  className="h-32 w-full rounded-xl border border-border object-cover"
                />
              )}
            </div>
          </FormField>

          <FormField label="Content" required error={show('content') ? contentError : undefined}>
            <textarea
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                if (error) setError('');
              }}
              onBlur={() => setTouched((t) => ({ ...t, content: true }))}
              aria-invalid={show('content') && !!contentError}
              rows={8}
              className={controlClass(show('content') && !!contentError)}
              placeholder="Write the full article content..."
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Author" error={show('author') ? authorError : undefined}>
              <input
                value={author}
                onChange={(e) => {
                  setAuthor(e.target.value);
                  if (error) setError('');
                }}
                onBlur={() => setTouched((t) => ({ ...t, author: true }))}
                aria-invalid={(show('author') && !!authorError) || undefined}
                className={controlClass(show('author') && !!authorError)}
              />
            </FormField>
            <FormField label="Read Time" error={show('readTime') ? readTimeError : undefined}>
              <input
                value={readTime}
                onChange={(e) => {
                  setReadTime(e.target.value);
                  if (error) setError('');
                }}
                onBlur={() => setTouched((t) => ({ ...t, readTime: true }))}
                aria-invalid={(show('readTime') && !!readTimeError) || undefined}
                className={controlClass(show('readTime') && !!readTimeError)}
              />
            </FormField>
            <FormField label="Status">
              <Select
                ariaLabel="Blog status"
                value={String(status)}
                onChange={(val) => setStatus(Number(val))}
                options={[
                  { value: '1', label: 'Published' },
                  { value: '0', label: 'Draft' },
                ]}
              />
            </FormField>
          </div>
        </form>
      )}
    </Drawer>
  );
}
