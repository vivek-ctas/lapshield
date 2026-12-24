import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Alert, Button, FormField, ListingHeader, inputClass } from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';

export default function ProfileRoute() {
  const { user, refreshMe } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [contactNumber, setContactNumber] = useState(user?.contact_number || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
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
      {msg && <Alert tone="success" message={msg} />}
      {err && <Alert tone="error" message={err} />}
      <form onSubmit={handleSave} className="rounded-2xl border border-border bg-white p-6 space-y-4">
        <FormField label="Email">
          <input value={user?.email || ''} disabled className={inputClass} />
        </FormField>
        <FormField label="Role">
          <input value={user?.role || ''} disabled className={inputClass} />
        </FormField>
        <FormField label="Name" required>
          <input value={name} onChange={(e) => setName(e.target.value)} required className={inputClass} />
        </FormField>
        <FormField label="Contact Number">
          <input value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} className={inputClass} placeholder="+91 9519521212" />
        </FormField>
        <Button type="submit" loading={saving}>
          Save Profile
        </Button>
      </form>
    </div>
  );
}
