import React, { useState } from 'react';
import { clsx } from 'clsx';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import {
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
  DateText,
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
import { formatDateTime } from '@/lib/dateTime';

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
  const [noteTouched, setNoteTouched] = useState(false);
  const [noteSubmitted, setNoteSubmitted] = useState(false);
  const [formError, setFormError] = useState('');

  const controlClass = (invalid = false) =>
    clsx(
      inputClass,
      invalid
        ? 'border-destructive focus:border-destructive focus:ring-destructive/20'
        : 'border-input focus:border-primary focus:ring-primary/20',
    );

  const noteError = editNote.trim().length > 1000 ? 'Admin note must be 1,000 characters or less.' : '';
  const showNoteError = (noteSubmitted || noteTouched) && !!noteError;

  const debouncedQ = useDebouncedValue(search, 300);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: [
      'admin-leads',
      { statusFilter, q: debouncedQ, sortBy, page, limit },
    ],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (debouncedQ) qs.set('q', debouncedQ);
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
    setNoteTouched(false);
    setNoteSubmitted(false);
    setFormError('');
  };

  const handleSaveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoteSubmitted(true);
    setFormError('');
    if (!selected || noteError) return;
    setSaving(true);
    try {
      await apiFetch(`/leads/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: editStatus, admin_note: editNote.trim() }),
      });
      setSelected(null);
      invalidate();
      toast.success('Enquiry updated.');
    } catch (err: any) {
      setFormError(err?.message || 'Failed to update enquiry.');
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
    const alreadyClear = !search && statusFilter === 'all' && page === 1;
    clearFilters();
    if (alreadyClear) void refetch();
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <ListingHeader
        icon={<MessageSquare size={19} />}
        title="Enquiries"
        subtitle="Custom sizing and enterprise bulk order enquiries from the website"
        searchControl={
          <div className="relative w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
            <input
              type="text"
              aria-label="Search enquiries"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, message..."
              className="h-10 w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-slate-300/80 outline-none focus:bg-white/15 focus:border-blue-400 transition-colors sm:h-[38px] sm:text-xs"
            />
          </div>
        }
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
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
                label="Customer"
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
              />
              <SortableHeader
                label="Time"
                field="created_at"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <th className="px-4 py-3.5">Message</th>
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
              <TableSkeletonRows columns={6} rows={8} />
            ) : leads.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    title="No enquiries found"
                    description={
                      search || statusFilter !== 'all'
                        ? 'Try adjusting your search or status filter.'
                        : 'Customer enquiries from the Contact page will appear here.'
                    }
                    action={
                      search || statusFilter !== 'all' ? (
                        <Button variant="outline" onClick={clearFilters}>
                          Reset Filters
                        </Button>
                      ) : undefined
                    }
                  />
                </td>
              </tr>
            ) : (
              leads.map((lead) => (
                <tr
                  key={lead.id}
                  onClick={() => openLead(lead)}
                  className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                >
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <p className="font-medium text-foreground">{lead.name}</p>
                    {lead.phone && (
                      <p className="text-xs text-muted-foreground">{lead.phone}</p>
                    )}
                  </td>
                  <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-2">
                      <span className="text-sm text-foreground">{lead.email}</span>
                      <CopyButton value={lead.email} label="email" iconOnly />
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <DateText value={lead.created_at} showTime />
                  </td>
                  <td className="px-4 py-3.5 max-w-xs">
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {lead.message || '—'}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge label={lead.status} tone={LEAD_TONE[lead.status]} />
                  </td>
                  <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center justify-end gap-2">
                      {lead.email && (
                        <a
                          href={`mailto:${lead.email}?subject=${encodeURIComponent('Re: Lapshield Screen Guard Inquiry')}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-transparent bg-transparent text-primary transition-colors hover:bg-accent"
                          title="Reply via email"
                          aria-label={`Reply to ${lead.email}`}
                        >
                          <Mail size={14} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleting(lead)}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-destructive transition-colors hover:bg-red-50"
                        title="Delete enquiry"
                        aria-label={`Delete enquiry from ${lead.name}`}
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

      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? selected.name : 'Enquiry'}
        subtitle={selected ? `${selected.email}${selected.created_at ? ` · ${formatDateTime(selected.created_at)}` : ''}` : ''}
        footer={
          <>
            <Button variant="outline" onClick={() => setSelected(null)}>
              Cancel
            </Button>
            <Button type="submit" form="lead-form" loading={saving} disabled={saving}>
              Save changes
            </Button>
          </>
        }
      >
        {selected && (
          <form id="lead-form" noValidate onSubmit={handleSaveLead} className="space-y-4">
            {formError && <Alert tone="error" message={formError} />}
            <DrawerSection title="Customer Details">
              <DetailGrid
                items={[
                  { label: 'Name', value: selected.name },
                  {
                    label: 'Email',
                    value: (
                      <span className="inline-flex items-center gap-1.5">
                        {selected.email}
                        <CopyButton value={selected.email} label="email" iconOnly />
                      </span>
                    ),
                  },
                  { label: 'Phone', value: selected.phone || '—' },
                  { label: 'Source', value: selected.source || 'contact-page' },
                ]}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {selected.email && (
                  <a
                    href={`mailto:${selected.email}?subject=${encodeURIComponent('Re: Lapshield Screen Guard Inquiry')}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold text-primary hover:bg-accent"
                  >
                    <Mail size={13} /> Reply via Email
                  </a>
                )}
                {selected.phone && (
                  <a
                    href={`https://wa.me/${selected.phone.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <MessageCircle size={13} /> WhatsApp
                  </a>
                )}
              </div>
            </DrawerSection>

            <DrawerSection title="Enquiry Message">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {selected.message || '—'}
              </p>
            </DrawerSection>

            <DrawerSection title="Status & Notes">
              <div className="space-y-3.5">
                <FormField label="Status">
                  <select
                    value={editStatus}
                    onChange={(e) => {
                      setEditStatus(e.target.value as LeadStatus);
                      if (formError) setFormError('');
                    }}
                    className={controlClass()}
                  >
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="closed">Closed</option>
                  </select>
                </FormField>
                <FormField
                  label="Admin Note"
                  hint="Maximum 1,000 characters"
                  error={showNoteError ? noteError : undefined}
                >
                  <textarea
                    rows={3}
                    value={editNote}
                    onChange={(e) => {
                      setEditNote(e.target.value);
                      if (formError) setFormError('');
                    }}
                    onBlur={() => setNoteTouched(true)}
                    aria-invalid={showNoteError || undefined}
                    placeholder="Internal follow-up notes..."
                    className={controlClass(showNoteError)}
                  />
                </FormField>
              </div>
            </DrawerSection>
          </form>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Delete enquiry?"
        message={`Delete enquiry from ${deleting?.name || deleting?.email}?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
