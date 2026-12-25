import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Building2, CreditCard, Save, Settings, Truck } from 'lucide-react';
import { Alert, Button, FormField, ListingHeader, Skeleton, inputClass } from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';
import { useToast } from '@/contexts/ToastContext';

type SectionSaveKey = 'all' | 'brand' | 'shipping' | 'payment' | 'notifications';

export default function SettingsRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<any>(null);
  const [adminEmailsText, setAdminEmailsText] = useState('');
  const [savingKey, setSavingKey] = useState<SectionSaveKey | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => {
      const res = await apiFetch<{ data: { settings: any } }>('/settings');
      return res.data.settings;
    },
  });

  useEffect(() => {
    if (data) {
      setForm(JSON.parse(JSON.stringify(data)));
      setAdminEmailsText((data.notifications?.admin_emails || []).join(', '));
    }
  }, [data]);

  const saveSection = async (section: SectionSaveKey) => {
    if (!form) return;
    setSavingKey(section);

    const admin_emails = adminEmailsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const sanitizeBrand = (brand: any) => {
      const { _id, id, ...rest } = brand || {};
      return {
        ...rest,
        social_links: Array.isArray(rest.social_links)
          ? rest.social_links.map((link: any) => ({
              name: String(link?.name ?? ''),
              href: String(link?.href ?? ''),
            }))
          : [],
      };
    };

    const brandPayload = sanitizeBrand(form.brand);

    const payloadBySection: Record<SectionSaveKey, Record<string, any>> = {
      brand: { brand: brandPayload },
      shipping: {
        shipping: {
          free_shipping_min_items: Number(form.shipping.free_shipping_min_items),
          shipping_fee: Number(form.shipping.shipping_fee),
          method_label: form.shipping.method_label,
        },
      },
      payment: { payment: form.payment },
      notifications: {
        notifications: { admin_emails },
        orders: { unpaid_expiry_hours: Number(form.orders?.unpaid_expiry_hours || 0) },
      },
      all: {
        brand: brandPayload,
        shipping: {
          free_shipping_min_items: Number(form.shipping.free_shipping_min_items),
          shipping_fee: Number(form.shipping.shipping_fee),
          method_label: form.shipping.method_label,
        },
        payment: form.payment,
        notifications: { admin_emails },
        orders: { unpaid_expiry_hours: Number(form.orders?.unpaid_expiry_hours || 0) },
      },
    };

    try {
      await apiFetch('/settings', {
        method: 'PUT',
        body: JSON.stringify(payloadBySection[section]),
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      const labelMap: Record<SectionSaveKey, string> = {
        all: 'All settings',
        brand: 'Brand & Contact',
        shipping: 'Shipping Rule',
        payment: 'UPI Payment Details',
        notifications: 'Notifications & Order Expiry',
      };
      toast.success(`${labelMap[section]} saved successfully.`);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save settings.');
    } finally {
      setSavingKey(null);
    }
  };

  if (isLoading || !form) {
    return (
      <div className="space-y-5">
        <ListingHeader
          icon={<Settings size={19} />}
          title="Settings"
          subtitle="Brand details, shipping threshold, UPI payment instructions, and notification emails"
        />
        {error ? (
          <Alert tone="error" message={(error as Error).message} />
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <Skeleton className="h-72 w-full rounded-2xl" />
            <Skeleton className="h-72 w-full rounded-2xl" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ListingHeader
        icon={<Settings size={19} />}
        title="Settings"
        subtitle="Brand details, shipping threshold, UPI payment instructions, and notification emails"
        actions={
          <Button size="sm" onClick={() => saveSection('all')} loading={savingKey === 'all'}>
            <Save size={15} /> Save All Settings
          </Button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
        {/* Card 1: Brand & Contact */}
        <section className="flex flex-col rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-border bg-slate-50/70 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-primary border border-blue-100">
                <Building2 size={17} />
              </div>
              <div>
                <h2 className="font-display text-sm font-bold text-foreground">Brand &amp; Contact</h2>
                <p className="text-xs text-muted-foreground">Storefront identity &amp; support details</p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => saveSection('brand')}
              loading={savingKey === 'brand'}
            >
              <Save size={13} /> Save
            </Button>
          </div>

          <div className="p-6 grid sm:grid-cols-2 gap-4 flex-1">
            <FormField label="Brand Name">
              <input value={form.brand.name || ''} onChange={(e) => setForm({ ...form, brand: { ...form.brand, name: e.target.value } })} className={inputClass} />
            </FormField>
            <FormField label="Support Email">
              <input type="email" value={form.brand.email || ''} onChange={(e) => setForm({ ...form, brand: { ...form.brand, email: e.target.value } })} className={inputClass} />
            </FormField>
            <FormField label="Phone Display">
              <input value={form.brand.phone_display || ''} onChange={(e) => setForm({ ...form, brand: { ...form.brand, phone_display: e.target.value } })} className={inputClass} />
            </FormField>
            <FormField label="WhatsApp Number">
              <input value={form.brand.whatsapp_number || ''} onChange={(e) => setForm({ ...form, brand: { ...form.brand, whatsapp_number: e.target.value } })} className={inputClass} placeholder="919519521212" />
            </FormField>
            <FormField label="Address" className="sm:col-span-2">
              <input value={form.brand.address || ''} onChange={(e) => setForm({ ...form, brand: { ...form.brand, address: e.target.value } })} className={inputClass} />
            </FormField>
            <FormField label="Tagline" className="sm:col-span-2">
              <input value={form.brand.tagline || ''} onChange={(e) => setForm({ ...form, brand: { ...form.brand, tagline: e.target.value } })} className={inputClass} />
            </FormField>
          </div>
        </section>

        {/* Card 2: Shipping Rule */}
        <section className="flex flex-col rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-border bg-slate-50/70 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                <Truck size={17} />
              </div>
              <div>
                <h2 className="font-display text-sm font-bold text-foreground">Shipping Rule</h2>
                <p className="text-xs text-muted-foreground">Server-authoritative checkout delivery fee</p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => saveSection('shipping')}
              loading={savingKey === 'shipping'}
            >
              <Save size={13} /> Save
            </Button>
          </div>

          <div className="p-6 grid sm:grid-cols-2 gap-4 flex-1 content-start">
            <FormField label="Free Shipping Min Units" hint="Orders with this many units or more get ₹0 shipping">
              <input type="number" min="1" value={form.shipping.free_shipping_min_items} onChange={(e) => setForm({ ...form, shipping: { ...form.shipping, free_shipping_min_items: e.target.value } })} className={inputClass} />
            </FormField>
            <FormField label="Standard Shipping Fee (₹)">
              <input type="number" min="0" value={form.shipping.shipping_fee} onChange={(e) => setForm({ ...form, shipping: { ...form.shipping, shipping_fee: e.target.value } })} className={inputClass} />
            </FormField>
            <FormField label="Shipping Method Label" className="sm:col-span-2">
              <input value={form.shipping.method_label || ''} onChange={(e) => setForm({ ...form, shipping: { ...form.shipping, method_label: e.target.value } })} className={inputClass} />
            </FormField>
          </div>
        </section>

        {/* Card 3: Manual UPI Payment Details */}
        <section className="flex flex-col rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-border bg-slate-50/70 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
                <CreditCard size={17} />
              </div>
              <div>
                <h2 className="font-display text-sm font-bold text-foreground">Manual UPI Payment Details</h2>
                <p className="text-xs text-muted-foreground">Shown on order confirmation &amp; customer emails</p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => saveSection('payment')}
              loading={savingKey === 'payment'}
            >
              <Save size={13} /> Save
            </Button>
          </div>

          <div className="p-6 grid sm:grid-cols-2 gap-4 flex-1">
            <FormField label="UPI ID">
              <input value={form.payment.upi_id || ''} onChange={(e) => setForm({ ...form, payment: { ...form.payment, upi_id: e.target.value } })} className={inputClass} />
            </FormField>
            <FormField label="Payee Name">
              <input value={form.payment.payee_name || ''} onChange={(e) => setForm({ ...form, payment: { ...form.payment, payee_name: e.target.value } })} className={inputClass} />
            </FormField>
            <FormField label="PhonePe Number">
              <input value={form.payment.phonepe_number || ''} onChange={(e) => setForm({ ...form, payment: { ...form.payment, phonepe_number: e.target.value } })} className={inputClass} />
            </FormField>
            <FormField label="GPay Number">
              <input value={form.payment.gpay_number || ''} onChange={(e) => setForm({ ...form, payment: { ...form.payment, gpay_number: e.target.value } })} className={inputClass} />
            </FormField>
            <FormField label="Instruction Text" className="sm:col-span-2">
              <textarea rows={2} value={form.payment.instruction_text || ''} onChange={(e) => setForm({ ...form, payment: { ...form.payment, instruction_text: e.target.value } })} className={inputClass} />
            </FormField>
          </div>
        </section>

        {/* Card 4: Notifications & Order Expiry */}
        <section className="flex flex-col rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-border bg-slate-50/70 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 border border-sky-100">
                <Bell size={17} />
              </div>
              <div>
                <h2 className="font-display text-sm font-bold text-foreground">Notifications &amp; Order Expiry</h2>
                <p className="text-xs text-muted-foreground">Alert emails and unpaid order auto-cancel</p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => saveSection('notifications')}
              loading={savingKey === 'notifications'}
            >
              <Save size={13} /> Save
            </Button>
          </div>

          <div className="p-6 grid gap-4 flex-1 content-start">
            <FormField label="Admin Notification Emails" hint="Comma-separated emails for new order & enquiry alerts">
              <input value={adminEmailsText} onChange={(e) => setAdminEmailsText(e.target.value)} className={inputClass} placeholder="lapshieldtechy@gmail.com" />
            </FormField>
            <FormField label="Auto-Cancel Unpaid Orders (hours)" hint="0 = never auto-cancel">
              <input type="number" min="0" value={form.orders?.unpaid_expiry_hours ?? 0} onChange={(e) => setForm({ ...form, orders: { ...form.orders, unpaid_expiry_hours: e.target.value } })} className={inputClass} />
            </FormField>
          </div>
        </section>
      </div>
    </div>
  );
}
