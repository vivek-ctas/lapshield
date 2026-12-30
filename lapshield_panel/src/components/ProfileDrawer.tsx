import React, { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { apiFetch } from '@/utils/apiFetch';
import {
  Alert,
  Button,
  DetailGrid,
  Drawer,
  DrawerSection,
  FormField,
  StatusBadge,
  inputClass,
} from '@/components/ui';

const controlClass = (invalid = false) =>
  clsx(
    inputClass,
    invalid
      ? 'border-destructive focus:border-destructive focus:ring-destructive/20'
      : 'border-input focus:border-primary focus:ring-primary/20',
  );

export function ProfileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, refreshMe } = useAuth();
  const toast = useToast();
  const [name, setName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const nameError = !name.trim()
    ? 'Name is required.'
    : name.trim().length > 100
      ? 'Name must be 100 characters or less.'
      : '';
  const contactError =
    contactNumber.trim().length > 20 ? 'Contact number must be 20 characters or less.' : '';
  const show = (key: string) => submitted || !!touched[key];

  useEffect(() => {
    if (open && user) {
      setName(user.name || '');
      setContactNumber(user.contact_number || '');
      setTouched({});
      setSubmitted(false);
      setFormError('');
    }
  }, [open, user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFormError('');
    if (nameError || contactError) return;
    setSaving(true);
    try {
      await apiFetch('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ name: name.trim(), contact_number: contactNumber.trim() }),
      });
      await refreshMe();
      toast.success('Profile updated successfully.');
    } catch (error: unknown) {
      setFormError(
        error instanceof Error && error.message ? error.message : 'Failed to update profile.',
      );
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  const initials = (user.name || user.email || 'A')
    .split(/\s+/)
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="My Profile"
      subtitle="Manage your account details and contact information"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Close
          </Button>
          <Button type="submit" form="profile-drawer-form" loading={saving}>
            Save Changes
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Identity Banner */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-800/15 bg-[#0B172A] p-5 text-white">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-600 font-display text-lg font-bold text-white shadow-inner">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-base font-bold text-white truncate">{user.name}</p>
              <StatusBadge label={user.role} tone="info" />
            </div>
            <p className="mt-0.5 text-xs text-slate-300 truncate">{user.email}</p>
          </div>
        </div>

        {/* Account Details */}
        <DrawerSection
          title="Account Details"
          description="Email is tied to OTP login and cannot be changed."
          action={<UserCheck size={16} className="text-primary" />}
        >
          <DetailGrid
            items={[
              { label: 'Email', value: user.email, copyValue: user.email },
              { label: 'Role', value: user.role },
              {
                label: 'Contact Number',
                value: user.contact_number || '—',
                mono: true,
              },
              { label: 'Status', value: 'Active' },
            ]}
          />
        </DrawerSection>

        {/* Edit Form */}
        <DrawerSection title="Edit Profile">
          <form id="profile-drawer-form" noValidate onSubmit={handleSave} className="space-y-4">
            {formError && <Alert tone="error" message={formError} />}
            <FormField label="Full Name" required error={show('name') ? nameError : undefined}>
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) setFormError('');
                }}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                aria-invalid={(show('name') && !!nameError) || undefined}
                className={controlClass(show('name') && !!nameError)}
                placeholder="Your name"
              />
            </FormField>
            <FormField
              label="Contact Number"
              hint="Optional phone number for internal reference"
              error={show('contactNumber') ? contactError : undefined}
            >
              <input
                value={contactNumber}
                onChange={(e) => {
                  setContactNumber(e.target.value);
                  if (formError) setFormError('');
                }}
                onBlur={() => setTouched((t) => ({ ...t, contactNumber: true }))}
                aria-invalid={(show('contactNumber') && !!contactError) || undefined}
                className={controlClass(show('contactNumber') && !!contactError)}
                placeholder="+91 9519521212"
              />
            </FormField>
          </form>
        </DrawerSection>
      </div>
    </Drawer>
  );
}
