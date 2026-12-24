import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import {
  ArrowUpDown,
  X,
  Eye,
  Filter,
  Mail,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  Alert,
  Button,
  ConfirmDialog,
  CopyButton,
  DetailGrid,
  Drawer,
  DrawerSection,
  EmptyState,
  FormField,
  ListingHeader,
  SortableHeader,
  StatusBadge,
  TableShell,
  TableSkeletonRows,
  inputClass,
} from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';
import { useToast } from '@/contexts/ToastContext';
import { formatDate } from '@/lib/dateTime';

type LeadStatus = 'new' | 'contacted' | 'closed';

interface AdminLead {
  id: string;
  name: string;
  email: string;
  phone?: string;
  message: string;
  source: string;
  status: LeadStatus;
  admin_note?: string;
  created_at: string;
  updated_at?: string;
}

const LEAD_TONE: Record<LeadStatus, 'warning' | 'info' | 'success'> = {
  new: 'warning',
  contacted: 'info',
  closed: 'success',
};

export default function LeadsRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState<'all' | LeadStatus>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('created_at:desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [selected, setSelected] = useState<AdminLead | null>(null);
  const [editStatus, setEditStatus] = useState<LeadStatus>('new');
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<AdminLead | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const debouncedQ = useDebouncedValue(search, 300);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: [
      'admin-leads',
      { statusFilter, q: debouncedQ, sortBy, page, limit },
    ],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      qs.set('page', String(page));
      qs.set('limit', String(limit));
      if (sortBy) qs.set('sortBy', sortBy);
      const res = await apiFetch<{
        data: { results: AdminLead[]; page: number; total_pages: number; total_results: number };
      }>(`/leads?${qs.toString()}`);
      return res.data;
    },
    staleTime: 20_000,
    placeholderData: undefined,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const openLead = (lead: AdminLead) => {
    setSelected(lead);
    setEditStatus(lead.status);
    setEditNote(lead.admin_note || '');
  };

  const handleSaveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await apiFetch(`/leads/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: editStatus, admin_note: editNote }),
      });
      setSelected(null);
      invalidate();
      toast.success('Enquiry updated.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update enquiry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await apiFetch(`/leads/${deleting.id}`, { method: 'DELETE' });
      setDeleting(null);
      invalidate();
      toast.success('Enquiry deleted.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete enquiry.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const leads = data?.results || [];

  function clearFilters() {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
  }

  function handleRefresh() {
    clearFilters();
  }

  const leadsSorted = leads.sort((a, b) => {
    const [aField, aDir] = String(sortBy).split(':');
    const [bField, bDir] = String(sortBy).split(':');
    if (aField === bField) return 0;
    let aVal: any = a[aField as keyof AdminLead];
    let bVal: any = b[bField as keyof AdminLead];
    // Simple comparison for date/status
    if (aField === 'created_at') {
      aVal = new Date(aVal).getTime();
      bVal = new Date(bVal).getTime();
    }
    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return aDir === 'desc' ? aVal - bVal : bVal - aVal;
    }
    return 0;
  });

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <ListingHeader
        icon={<MessageSquare size={19} />}
        title="Enquiries"
        subtitle="Custom sizing and enterprise bulk order enquiries from the website"
        searchControl={
          <div className="relative w-full sm:w-72">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, message..."
              className="w-full rounded-xl border border-white/20 bg-white/10 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-300/80 outline-none focus:bg-white/15 focus:border-blue-400 transition-colors sm:h-[38px] sm:text-xs"
            />
          </div>
        }
        filters={
          <div className="flex flex-col gap-2">
            <div className="inline-flex items-center rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <Filter size={13} className="text-blue-300" />
              <select
                aria-label="Filter by enquiry status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | LeadStatus);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
              >
                <option value="all">All Statuses</option>
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            {(search || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-[34px] items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 text-xs font-semibold text-blue-200 hover:bg-white/20 hover:text-white transition-colors"
              >
                <X size={12} /> Clear
              </button>
            )}
          </div>
        }
        actions={
          <button
            type="button"
            title="Refresh"
            aria-label="Refresh"
            onClick={handleRefresh}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 sm:h-[38px] sm:w-[38px]"
          >
            <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} />
          </button>
        }
      />

      {error && <Alert tone="error" message={(error as Error).message} />}

      {/* Email column is sortable; Status column is not sortable (plain <th>) */}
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
                label="Name"
                field="name"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="px-5"
              />
              <SortableHeader
                label="Email"
                field="email"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="px-5"
              />
              <th className="px-4 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <TableSkeletonRows columns={5} rows={8} />
            ) : leads.length === 0 ? (
              <EmptyState
                title="No enquiries found"
                description="Customer enquiries from the Contact page will appear here."
                action={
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
                }
              />
            ) : leadsSorted.map((lead) => (
              <tr
                key={lead.id}
                onClick={() => openLead(lead)}
                className="hover:bg-blue-50/40 transition-colors cursor-pointer"
              >
                <td className="px-5 py-3.5">
                  <p className="font-medium text-foreground">{lead.name}</p>
                  <p className="text-xs text-muted-foreground">{lead.email}</p>
                </td>
                <td className="px-4 py-3.5">
                  {lead.created_at ? formatDate(lead.created_at) : '—'}
                </td>
                <td className="px-4 py-3.5">
                  <StatusBadge label={lead.status} tone={LEAD_TONE[lead.status]} />
                </td>
                <td className="px-5 py-3.5">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openLead(lead);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-transparent bg-transparent text-primary transition-colors hover:bg-accent hover:text-primary"
                      title="View & update"
                    >
                      <Eye size={13} /> View
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleting(lead);
                      }}
                      className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-destructive transition-colors hover:bg-red-50 disabled:opacity-40 disabled:pointer-events-none"
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                    {/* Mailto redirect action for the particular email */}
                    {lead.email && (
                      <a
                        href={`mailto:${lead.email}?subject=${encodeURIComponent('Re: Lapshield Screen Guard Inquiry')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-transparent bg-transparent text-primary transition-colors hover:bg-accent hover:text-primary"
                        title="Reply to email"
                      >
                        <Mail size={13} /> Reply
                      </a>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}
