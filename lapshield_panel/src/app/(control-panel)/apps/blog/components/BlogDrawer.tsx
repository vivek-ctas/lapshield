import React, { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { Alert, Button, Drawer, FormField, inputClass } from '@/components/ui';
import { resolveAssetUrl } from '@/utils/api';
import { useToast } from '@/contexts/ToastContext';
import { uploadImage } from '../../products/api/products.api';
import { createBlogPost, updateBlogPost, type AdminBlogPost } from '../api/blog.api';

export function BlogDrawer({
  open,
  onClose,
  post,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  post: AdminBlogPost | null;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [content, setContent] = useState('');
  const [author, setAuthor] = useState('Lapshield Team');
  const [readTime, setReadTime] = useState('2 min read');
  const [status, setStatus] = useState<number>(1);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (post) {
      setTitle(post.title || '');
      setSlug(post.slug || '');
      setExcerpt(post.excerpt || '');
      setCoverImage(post.cover_image || '');
      setContent(post.content || '');
      setAuthor(post.author || 'Lapshield Team');
      setReadTime(post.read_time || '2 min read');
      setStatus(post.status ?? 1);
    } else {
      setTitle('');
      setSlug('');
      setExcerpt('');
      setCoverImage('');
      setContent('');
      setAuthor('Lapshield Team');
      setReadTime('2 min read');
      setStatus(1);
    }
    setError('');
  }, [post, open]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setCoverImage(url);
    } catch (err: any) {
      setError(err?.message || 'Cover upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload: Partial<AdminBlogPost> = {
        title: title.trim(),
        ...(slug.trim() ? { slug: slug.trim() } : {}),
        excerpt: excerpt.trim(),
        cover_image: coverImage.trim(),
        content,
        author: author.trim(),
        read_time: readTime.trim(),
        status,
      };
      if (post) {
        await updateBlogPost(post.id, payload);
        toast.success('Blog post updated.');
      } else {
        await createBlogPost(payload);
        toast.success('Blog post published.');
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save blog post');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={post ? 'Edit Blog Post' : 'New Blog Post'}
      subtitle={post ? `Slug: ${post.slug}` : 'Write an article for the Lapshield blog'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="blog-form" loading={saving}>
            {post ? 'Save Changes' : 'Publish Post'}
          </Button>
        </>
      }
    >
      <form id="blog-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert tone="error" message={error} />}

        <FormField label="Title" required>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required className={inputClass} placeholder="How to Choose a Laptop Privacy Screen" />
        </FormField>

        <FormField label="URL Slug" hint="Leave blank to auto-generate from title.">
          <input value={slug} onChange={(e) => setSlug(e.target.value)} className={`${inputClass} font-mono text-xs`} placeholder="how-to-choose-privacy-screen" />
        </FormField>

        <FormField label="Excerpt / Description" required>
          <textarea value={excerpt} onChange={(e) => setExcerpt(e.target.value)} required rows={2} className={inputClass} placeholder="Short summary shown on the blog listing..." />
        </FormField>

        <FormField label="Cover Image URL" required>
          <div className="space-y-2">
            <div className="flex gap-2">
              <input value={coverImage} onChange={(e) => setCoverImage(e.target.value)} required className={inputClass} placeholder="https://... or /uploads/..." />
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary">
                <Upload size={14} />
                {uploading ? '...' : 'Upload'}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUpload} className="hidden" disabled={uploading} />
              </label>
            </div>
            {coverImage && (
              <img src={resolveAssetUrl(coverImage)} alt="Cover preview" className="h-32 w-full rounded-xl border border-border object-cover" />
            )}
          </div>
        </FormField>

        <FormField label="Content" required>
          <textarea value={content} onChange={(e) => setContent(e.target.value)} required rows={8} className={inputClass} placeholder="Write the full article content..." />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <FormField label="Author">
            <input value={author} onChange={(e) => setAuthor(e.target.value)} className={inputClass} />
          </FormField>
          <FormField label="Read Time">
            <input value={readTime} onChange={(e) => setReadTime(e.target.value)} className={inputClass} />
          </FormField>
          <FormField label="Status">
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
