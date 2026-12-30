import React, { useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Filter, Pencil, Plus, RefreshCw, Search, Trash2, Users } from 'lucide-react';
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
  Switch,
  TableShell,
  TableSkeletonRows,
  Tabs,
  inputClass,
} from '@/components/ui';
import { clsx } from 'clsx';
import { apiFetch } from '@/utils/apiFetch';
import { useToast } from '@/contexts/ToastContext';
import { useAuth, type PanelRole } from '@/contexts/AuthContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

type UserRole = Extract<PanelRole, 'ADMIN' | 'STAFF'>;

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: number;
  created_at: string;
}

interface UsersPage {
  results: AdminUser[];
  page: number;
  limit: number;
  total_pages: number;
  total_results: number;
}

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'ADMIN', label: 'Admin (Full Access)' },
  { value: 'STAFF', label: 'Staff (Orders & Enquiries)' },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const controlClass = (invalid = false) =>
  clsx(
    inputClass,
    'py-2',
    invalid
      ? 'border-destructive focus:border-destructive focus:ring-destructive/20'
      : 'border-input focus:border-primary focus:ring-primary/20',
  );

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export default function UsersRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user: currentUser } = useAuth();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | '1' | '0'>('all');
  const [sortBy, setSortBy] = useState('created_at:desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'create' | 'edit'>('create');
  const [drawerTab, setDrawerTab] = useState<'view' | 'edit'>('edit');
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('STAFF');
  const [active, setActive] = useState(true);
  const [touched, setTouched] = useState<{ name?: boolean; email?: boolean }>({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<AdminUser | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const debouncedQ = useDebouncedValue(search.trim(), 300);

  const isSelf = (u: AdminUser): boolean =>
    u.id === currentUser?.id ||
    (!!currentUser?.email &&
      u.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase());

  const editingSelf = drawerMode === 'edit' && editingUser ? isSelf(editingUser) : false;

  const nameError = !name.trim()
    ? 'Name is required.'
    : name.trim().length > 100
      ? 'Name must be 100 characters or less.'
      : '';
  const nameValid = !nameError;
  const emailValid = drawerMode === 'edit' || EMAIL_RE.test(email.trim());
  const showNameError = (submitted || !!touched.name) && !!nameError;
  const showEmailError = drawerMode === 'create' && (submitted || touched.email) && !emailValid;

  const usersQuery = useQuery({
    queryKey: ['admin-users', { q: debouncedQ, roleFilter, statusFilter, sortBy, page, limit }],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (debouncedQ) qs.set('q', debouncedQ);
      if (roleFilter !== 'all') qs.set('role', roleFilter);
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      qs.set('sortBy', sortBy);
      qs.set('page', String(page));
      qs.set('limit', String(limit));
      const res = await apiFetch<{ data: UsersPage }>(`/users?${qs.toString()}`);
      return res.data;
    },
    placeholderData: keepPreviousData,
  });

  const data = usersQuery.data;
  const users = data?.results || [];
  const activeFilters =
    Number(Boolean(debouncedQ)) + Number(roleFilter !== 'all') + Number(statusFilter !== 'all');

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin-users'] });

  const clearFilters = () => {
    setSearch('');
    setRoleFilter('all');
    setStatusFilter('all');
    setPage(1);
  };

  const handleRefresh = () => {
    const alreadyClear = !search && roleFilter === 'all' && statusFilter === 'all' && page === 1;
    clearFilters();
    if (alreadyClear) void usersQuery.refetch();
  };

  const handleToggleStatus = async (u: AdminUser) => {
    if (isSelf(u)) return;
    setTogglingId(u.id);
    try {
      const next = u.status === 1 ? 0 : 1;
      await apiFetch(`/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      await invalidate();
      toast.success(next === 1 ? 'User activated.' : 'User deactivated.');
    } catch (err) {
      toast.error(errorMessage(err, 'Failed to update user status.'));
    } finally {
      setTogglingId(null);
    }
  };

  const openCreateDrawer = () => {
    setDrawerMode('create');
    setDrawerTab('edit');
    setEditingUser(null);
    setName('');
    setEmail('');
    setRole('STAFF');
    setActive(true);
    setTouched({});
    setSubmitted(false);
    setFormError('');
    setDrawerOpen(true);
  };

  const openEditDrawer = (u: AdminUser, tab: 'view' | 'edit' = 'edit') => {
    setDrawerMode('edit');
    setDrawerTab(tab);
    setEditingUser(u);
    setName(u.name);
    setEmail(u.email);
    setRole(u.role);
    setActive(u.status === 1);
    setTouched({});
    setSubmitted(false);
    setFormError('');
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFormError('');
    if (!nameValid || !emailValid) return;

    setSaving(true);
    try {
      const payload: Record<string, string | number> = {
        name: name.trim(),
        role,
      };

      if (drawerMode === 'edit' && editingUser) {
        // Never allow a user to change the status of their own signed-in account.
        if (!isSelf(editingUser)) {
          payload.status = active ? 1 : 0;
        }
        await apiFetch(`/users/${editingUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/users', {
          method: 'POST',
          body: JSON.stringify({ ...payload, email: email.trim() }),
        });
      }

      setDrawerOpen(false);
      await invalidate();
      toast.success(drawerMode === 'edit' ? 'User updated.' : 'User created.');
    } catch (err) {
      setFormError(errorMessage(err, 'Failed to save user.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting || isSelf(deleting)) return;
    setDeleteLoading(true);
    try {
      await apiFetch(`/users/${deleting.id}`, { method: 'DELETE' });
      setDeleting(null);
      await invalidate();
      toast.success('User deleted.');
    } catch (err) {
      toast.error(errorMessage(err, 'Failed to delete user.'));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <ListingHeader
        icon={<Users size={19} />}
        title="Users"
        subtitle="Manage admin and staff accounts for OTP login"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              title="Refresh"
              aria-label="Refresh"
              onClick={handleRefresh}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 sm:h-[38px] sm:w-[38px]"
            >
              <RefreshCw size={15} className={usersQuery.isFetching ? 'animate-spin' : ''} />
            </button>
            <Button size="sm" onClick={openCreateDrawer}>
              <Plus size={15} /> Add User
            </Button>
          </div>
        }
        searchControl={
          <div className="relative w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
            <input
              type="text"
              aria-label="Search users"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email or role..."
              className="h-10 w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-slate-300/80 outline-none focus:border-blue-400 focus:bg-white/15 transition-colors sm:h-[38px] sm:text-xs"
            />
          </div>
        }
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <Filter size={13} className="text-blue-300" />
              <select
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value as 'all' | UserRole);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
              >
                <option value="all">All Roles</option>
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.value === 'ADMIN' ? 'Admin' : 'Staff'}
                  </option>
                ))}
              </select>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <Filter size={13} className="text-blue-300" />
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | '1' | '0');
                  setPage(1);
                }}
                className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
              >
                <option value="all">All Statuses</option>
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </select>
            </div>
          </div>
        }
      />

      <TableShell
        page={usersQuery.isLoading ? undefined : data?.page}
        totalPages={usersQuery.isLoading ? undefined : data?.total_pages}
        totalResults={usersQuery.isLoading ? undefined : data?.total_results}
        limit={data?.limit ?? limit}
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
              />
              <SortableHeader
                label="Role"
                field="role"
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
              <SortableHeader
                label="Created"
                field="created_at"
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
            {usersQuery.isLoading ? (
              <TableSkeletonRows columns={6} rows={8} />
            ) : usersQuery.isError ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    title="Failed to load users"
                    description={errorMessage(usersQuery.error, 'Something went wrong.')}
                    action={
                      <Button variant="outline" onClick={handleRefresh}>
                        Retry
                      </Button>
                    }
                  />
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    title="No users found"
                    description={
                      activeFilters > 0
                        ? 'Try adjusting your search or role filter.'
                        : 'Add an admin or staff account to get started.'
                    }
                    action={
                      activeFilters > 0 ? (
                        <Button variant="outline" onClick={clearFilters}>
                          Reset Filters
                        </Button>
                      ) : (
                        <Button onClick={openCreateDrawer}>
                          <Plus size={15} /> Add User
                        </Button>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const self = isSelf(u);
                return (
                  <tr key={u.id} className="hover:bg-blue-50/40 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-foreground whitespace-nowrap">
                      {u.name}
                      {self && (
                        <span className="ml-2 text-[11px] font-normal text-muted-foreground">
                          (you)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="inline-flex items-center gap-2">
                        <span className="text-sm text-foreground">{u.email}</span>
                        <CopyButton value={u.email} label="email" iconOnly />
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={u.role === 'ADMIN' ? 'Admin' : 'Staff'}
                        tone={u.role === 'ADMIN' ? 'info' : 'neutral'}
                      />
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        title={
                          self
                            ? 'You cannot change the status of your own account'
                            : 'Toggle user status'
                        }
                        className="inline-flex"
                      >
                        <Switch
                          checked={u.status === 1}
                          disabled={togglingId === u.id || self}
                          onChange={() => void handleToggleStatus(u)}
                          ariaLabel={`Set ${u.name} ${u.status === 1 ? 'inactive' : 'active'}`}
                        />
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <DateText value={u.created_at} showTime />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(u, 'view')}
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-slate-600 transition-colors hover:bg-slate-100 hover:text-primary"
                          title="View user"
                          aria-label={`View ${u.name}`}
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditDrawer(u, 'edit')}
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-primary transition-colors hover:bg-accent"
                          title="Edit user"
                          aria-label={`Edit ${u.name}`}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(u)}
                          disabled={self}
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-destructive transition-colors hover:bg-red-50 disabled:opacity-40 disabled:pointer-events-none"
                          title={self ? 'You cannot delete your own account' : 'Delete user'}
                          aria-label={`Delete ${u.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </TableShell>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          drawerMode === 'edit' ? (drawerTab === 'view' ? 'User Details' : 'Edit User') : 'Add User'
        }
        subtitle={
          drawerMode === 'edit'
            ? 'View or update name, role and status'
            : 'Create an authorized account for email + OTP login'
        }
        footer={
          drawerMode === 'edit' && drawerTab === 'view' ? (
            <>
              <Button variant="outline" onClick={() => setDrawerOpen(false)}>
                Close
              </Button>
              <Button onClick={() => setDrawerTab('edit')}>
                <Pencil size={14} /> Edit Details
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setDrawerOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" form="user-form" loading={saving} disabled={saving}>
                {drawerMode === 'edit' ? 'Save changes' : 'Create User'}
              </Button>
            </>
          )
        }
      >
        {drawerMode === 'edit' && editingUser && (
          <div className="mb-4">
            <Tabs
              stretch
              value={drawerTab}
              onChange={(id) => setDrawerTab(id as 'view' | 'edit')}
              tabs={[
                { id: 'view', label: 'View Details', icon: <Eye size={14} /> },
                { id: 'edit', label: 'Edit Details', icon: <Pencil size={14} /> },
              ]}
            />
          </div>
        )}

        {drawerMode === 'edit' && drawerTab === 'view' && editingUser ? (
          <DetailGrid
            items={[
              { label: 'Name', value: editingUser.name, full: true },
              {
                label: 'Email',
                value: editingUser.email,
                copyValue: editingUser.email,
                full: true,
              },
              { label: 'Role', value: editingUser.role },
              {
                label: 'Status',
                value: (
                  <StatusBadge
                    label={editingUser.status === 1 ? 'Active' : 'Suspended'}
                    tone={editingUser.status === 1 ? 'success' : 'warning'}
                  />
                ),
              },
              {
                label: 'Created At',
                value: <DateText value={editingUser.created_at} showTime />,
                full: true,
              },
            ]}
          />
        ) : (
          <form id="user-form" noValidate onSubmit={handleSave} className="space-y-3.5">
            {formError && <Alert tone="error" message={formError} />}

            <DrawerSection title="Account Information">
              <div className="space-y-3.5">
                <FormField label="Name" required error={showNameError ? nameError : undefined}>
                  <input
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (formError) setFormError('');
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                    aria-invalid={showNameError || undefined}
                    placeholder="Full name"
                    className={controlClass(showNameError)}
                  />
                </FormField>

                <FormField
                  label="Email"
                  required
                  hint={
                    drawerMode === 'edit'
                      ? editingSelf
                        ? 'Email is your OTP login and cannot be changed.'
                        : 'Email cannot be changed after create.'
                      : undefined
                  }
                  error={showEmailError ? 'Enter a valid email address.' : undefined}
                >
                  <input
                    type="email"
                    value={email}
                    disabled={drawerMode === 'edit'}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (formError) setFormError('');
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                    aria-invalid={showEmailError || undefined}
                    placeholder="user@lapshield.in"
                    className={controlClass(showEmailError)}
                  />
                </FormField>

                <FormField
                  label="Role"
                  required
                  hint={editingSelf ? 'Your own role cannot be changed.' : undefined}
                >
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    aria-label="Role"
                    disabled={editingSelf}
                    className={controlClass()}
                  >
                    {ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>
            </DrawerSection>

            <DrawerSection title="Account Status">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-foreground">Active status</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {drawerMode === 'create'
                      ? 'Active by default when creating a new user'
                      : editingSelf
                        ? 'You cannot change the status of the account you are signed in with.'
                        : active
                          ? 'User can sign in to the panel'
                          : 'User access is suspended'}
                  </div>
                </div>
                <Switch
                  checked={drawerMode === 'create' ? true : active}
                  disabled={drawerMode === 'create' || editingSelf}
                  onChange={setActive}
                  ariaLabel="Active status"
                />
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
        title="Delete user?"
        message={`Remove access for ${deleting?.email}?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
