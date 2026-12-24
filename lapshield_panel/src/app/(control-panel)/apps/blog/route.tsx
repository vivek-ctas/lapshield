import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpDown, Edit2, FileText, Filter, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  ListingHeader,
  SortableHeader,
  Switch,
  TableShell,
  TableSkeleton,
} from '@/components/ui';
import { resolveAssetUrl } from '@/utils/api';
import { useToast } from '@/contexts/ToastContext';
import { deleteBlogPost, listBlogPosts, updateBlogStatus, type AdminBlogPost } from './api/blog.api';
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
  const [editing, setEditing] = useState<AdminBlogPost | null>(null);
  const [deleting, setDeleting] = useState<AdminBlogPost | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin-blog', { search, statusFilter, sortBy, page, limit }],
    queryFn: () => listBlogPosts({ search, status: statusFilter, sortBy, page, limit }),
  });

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
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              className="border border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </Button>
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
        filters={
          <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {/* Left-most: Search bar */}
            <div className="relative w-full sm:w-72">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search posts by title or slug..."
                className="w-full rounded-xl border border-white/20 bg-white/10 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-300/80 outline-none focus:bg-white/15 focus:border-blue-400 transition-colors"
              />
            </div>

            {/* Right-most: Status Filter + Sort + Reset */}
            <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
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

              <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
                <ArrowUpDown size={13} className="text-blue-300" />
                <select
                  aria-label="Sort blog posts"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                  className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
                >
                  <option value="published_at:desc,created_at:desc">Newest first</option>
                  <option value="published_at:asc">Oldest first</option>
                  <option value="title:asc">Title: A to Z</option>
                  <option value="status:desc">Status</option>
                </select>
              </div>

              {(search || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('all');
                    setPage(1);
                  }}
                  className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-blue-200 hover:bg-white/20 hover:text-white transition-colors"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        }
      />

      {error && <Alert tone="error" message={(error as Error).message} />}

      {isLoading ? (
        <TableSkeleton />
      ) : posts.length === 0 ? (
        <EmptyState
          title="No blog posts found"
          description="Create your first blog post to share tips and updates."
          action={
            search || statusFilter !== 'all' ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setPage(1);
                }}
              >
                Reset Filters
              </Button>
            ) : (
              <Button
                onClick={() => {
                  setEditing(null);
                  setDrawerOpen(true);
                }}
              >
                <Plus size={16} /> New Post
              </Button>
            )
          }
        />
      ) : (
        <TableShell
          page={data?.page}
          totalPages={data?.total_pages}
          totalResults={data?.total_results}
          limit={limit}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
          onPageChange={setPage}
        >
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-border bg-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-600">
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
              {posts.map((post) => (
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
                        <p className="text-xs text-muted-foreground font-mono truncate">{post.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-muted-foreground">{post.author}</td>
                  <td className="px-4 py-3.5 text-xs text-muted-foreground">
                    {post.published_at ? new Date(post.published_at).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="inline-flex items-center gap-2">
                      <Switch
                        checked={post.status === 1}
                        disabled={togglingId === post.id}
                        onChange={() => handleToggleStatus(post)}
                      />
                      <span className="text-xs font-medium text-muted-foreground">
                        {post.status === 1 ? 'Published' : 'Draft'}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(post);
                          setDrawerOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary"
                        title="Edit"
                      >
                        <Edit2 size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(post)}
                        className="rounded-lg border border-border bg-white p-1.5 text-muted-foreground hover:border-red-200 hover:bg-red-50 hover:text-destructive"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}

      <BlogDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        post={editing}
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
