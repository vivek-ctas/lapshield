import { useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, FileText, Filter, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import {
  Alert,
  Button,
  ConfirmDialog,
  DateText,
  EmptyState,
  ListingHeader,
  SortableHeader,
  Switch,
  TableShell,
  TableSkeletonRows,
} from '@/components/ui';
import { resolveAssetUrl } from '@/utils/api';
import { useToast } from '@/contexts/ToastContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import {
  deleteBlogPost,
  listBlogPosts,
  updateBlogStatus,
  type AdminBlogPost,
} from './api/blog.api';
import { BlogDrawer } from './components/BlogDrawer';

export default function BlogRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | '1' | '0'>('all');
  const [sortBy, setSortBy] = useState('published_at:desc,created_at:desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'view' | 'edit'>('view');
  const [editing, setEditing] = useState<AdminBlogPost | null>(null);
  const [deleting, setDeleting] = useState<AdminBlogPost | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const debouncedQ = useDebouncedValue(search.trim(), 300);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin-blog', { search: debouncedQ, statusFilter, sortBy, page, limit }],
    queryFn: () => listBlogPosts({ search: debouncedQ, status: statusFilter, sortBy, page, limit }),
    placeholderData: keepPreviousData,
  });

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
  };

  const handleRefresh = () => {
    const alreadyClear = !search && statusFilter === 'all' && page === 1;
    clearFilters();
    if (alreadyClear) void refetch();
  };

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin-blog'] });

  const handleToggleStatus = async (post: AdminBlogPost) => {
    setTogglingId(post.id);
    try {
      const next = post.status === 1 ? 0 : 1;
      await updateBlogStatus(post.id, next);
      invalidate();
      toast.success(next === 1 ? 'Blog post published.' : 'Blog post moved to draft.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await deleteBlogPost(deleting.id);
      setDeleting(null);
      invalidate();
      toast.success('Blog post deleted.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete post.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const posts = data?.results || [];

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <ListingHeader
        icon={<FileText size={19} />}
        title="Blog"
        subtitle="Publish articles, guides, and screen protection updates"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              title="Refresh"
              aria-label="Refresh"
              onClick={handleRefresh}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 sm:h-[38px] sm:w-[38px]"
            >
              <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} />
            </button>
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setDrawerOpen(true);
              }}
            >
              <Plus size={15} /> New Post
            </Button>
          </div>
        }
        searchControl={
          <div className="relative w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
            <input
              type="text"
              aria-label="Search blog posts"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search posts by title or slug..."
              className="h-10 w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-slate-300/80 outline-none focus:bg-white/15 focus:border-blue-400 transition-colors sm:h-[38px] sm:text-xs"
            />
          </div>
        }
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <Filter size={13} className="text-blue-300" />
              <select
                aria-label="Filter by blog status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | '1' | '0');
                  setPage(1);
                }}
                className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
              >
                <option value="all">All Statuses</option>
                <option value="1">Published</option>
                <option value="0">Drafts</option>
              </select>
            </div>
          </div>
        }
      />

      {error && <Alert tone="error" message={(error as Error).message} />}

      <TableShell
        page={isLoading ? undefined : data?.page}
        totalPages={isLoading ? undefined : data?.total_pages}
        totalResults={isLoading ? undefined : data?.total_results}
        limit={limit}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
        onPageChange={setPage}
      >
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-border bg-slate-100 text-[13px] font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <SortableHeader
                label="Post"
                field="title"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="px-5"
              />
              <SortableHeader
                label="Author"
                field="author"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <SortableHeader
                label="Published"
                field="published_at"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <SortableHeader
                label="Status"
                field="status"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <TableSkeletonRows columns={5} rows={8} />
            ) : posts.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <EmptyState
                    title="No blog posts found"
                    description={
                      search || statusFilter !== 'all'
                        ? 'Try adjusting your search or status filter.'
                        : 'Create your first blog post to share tips and updates.'
                    }
                    action={
                      search || statusFilter !== 'all' ? (
                        <Button variant="outline" onClick={clearFilters}>
                          Reset Filters
                        </Button>
                      ) : (
                        <Button
                          onClick={() => {
                            setEditing(null);
                            setDrawerOpen(true);
                          }}
                        >
                          <Plus size={15} /> New Post
                        </Button>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              posts.map((post) => (
                <tr key={post.id} className="hover:bg-blue-50/40 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <img
                        src={resolveAssetUrl(post.cover_image)}
                        alt={post.title}
                        className="h-11 w-16 shrink-0 rounded-lg border border-border object-cover"
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-foreground line-clamp-1">{post.title}</p>
                        <p className="text-xs text-muted-foreground font-mono truncate">
                          {post.slug}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-sm text-muted-foreground">{post.author}</td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <DateText value={post.published_at} showTime />
                  </td>
                  <td className="px-4 py-3.5">
                    <Switch
                      checked={post.status === 1}
                      disabled={togglingId === post.id}
                      onChange={() => handleToggleStatus(post)}
                      ariaLabel={`Set ${post.title} ${post.status === 1 ? 'draft' : 'published'}`}
                    />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(post);
                          setDrawerTab('view');
                          setDrawerOpen(true);
                        }}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-slate-600 transition-colors hover:bg-slate-100 hover:text-primary"
                        title="View post"
                        aria-label={`View ${post.title}`}
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(post);
                          setDrawerTab('edit');
                          setDrawerOpen(true);
                        }}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-primary transition-colors hover:bg-accent"
                        title="Edit post"
                        aria-label={`Edit ${post.title}`}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(post)}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-destructive transition-colors hover:bg-red-50"
                        title="Delete post"
                        aria-label={`Delete ${post.title}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </TableShell>

      <BlogDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        post={editing}
        initialTab={drawerTab}
        onSaved={invalidate}
      />

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Delete blog post?"
        message={`Are you sure you want to delete "${deleting?.title}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
