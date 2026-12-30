import React, { useState } from 'react';
import { clsx } from 'clsx';
import { useAuth } from '@/contexts/AuthContext';
import { Alert, Button, FormField, ListingHeader, inputClass } from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';

const controlClass = (invalid = false) =>
  clsx(
    inputClass,
    invalid
      ? 'border-destructive focus:border-destructive focus:ring-destructive/20'
      : 'border-input focus:border-primary focus:ring-primary/20',
  );

export default function ProfileRoute() {
  const { user, refreshMe } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [contactNumber, setContactNumber] = useState(user?.contact_number || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);

  const nameError = !name.trim()
    ? 'Name is required.'
    : name.trim().length > 100
      ? 'Name must be 100 characters or less.'
      : '';
  const contactError =
    contactNumber.trim().length > 20 ? 'Contact number must be 20 characters or less.' : '';
  const show = (key: string) => submitted || !!touched[key];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setMsg('');
    setErr('');
    if (nameError || contactError) return;
    setSaving(true);
    try {
      await apiFetch('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ name: name.trim(), contact_number: contactNumber.trim() }),
      });
      await refreshMe();
      setMsg('Profile updated successfully.');
    } catch (error: any) {
      setErr(error?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-xl">
      <ListingHeader title="Profile" subtitle="Manage your account details" />
      <form
        noValidate
        onSubmit={handleSave}
        className="rounded-2xl border border-border bg-white p-6 space-y-4"
      >
        {msg && <Alert tone="success" message={msg} />}
        {err && <Alert tone="error" message={err} />}
        <FormField label="Email">
          <input value={user?.email || ''} disabled className={inputClass} />
        </FormField>
        <FormField label="Role">
          <input value={user?.role || ''} disabled className={inputClass} />
        </FormField>
        <FormField label="Name" required error={show('name') ? nameError : undefined}>
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (err) setErr('');
              if (msg) setMsg('');
            }}
            onBlur={() => setTouched((t) => ({ ...t, name: true }))}
            aria-invalid={(show('name') && !!nameError) || undefined}
            className={controlClass(show('name') && !!nameError)}
          />
        </FormField>
        <FormField label="Contact Number" error={show('contactNumber') ? contactError : undefined}>
          <input
            value={contactNumber}
            onChange={(e) => {
              setContactNumber(e.target.value);
              if (err) setErr('');
              if (msg) setMsg('');
            }}
            onBlur={() => setTouched((t) => ({ ...t, contactNumber: true }))}
            aria-invalid={(show('contactNumber') && !!contactError) || undefined}
            className={controlClass(show('contactNumber') && !!contactError)}
            placeholder="+91 9519521212"
          />
        </FormField>
        <Button type="submit" loading={saving}>
          Save Profile
        </Button>
      </form>
    </div>
  );
}
