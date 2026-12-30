import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Building2, CreditCard, Save, Settings, Truck } from 'lucide-react';
import { clsx } from 'clsx';
import { Alert, Button, FormField, ListingHeader, Skeleton, inputClass } from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';
import { useToast } from '@/contexts/ToastContext';

type SectionSaveKey = 'all' | 'brand' | 'shipping' | 'payment' | 'notifications';
type CardKey = Exclude<SectionSaveKey, 'all'>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SECTION_FIELDS: Record<CardKey, string[]> = {
  brand: [
    'brand.name',
    'brand.email',
    'brand.phone_display',
    'brand.whatsapp_number',
    'brand.address',
    'brand.tagline',
  ],
  shipping: ['shipping.free_shipping_min_items', 'shipping.shipping_fee', 'shipping.method_label'],
  payment: [
    'payment.upi_id',
    'payment.payee_name',
    'payment.phonepe_number',
    'payment.gpay_number',
    'payment.instruction_text',
  ],
  notifications: ['notifications.admin_emails', 'orders.unpaid_expiry_hours'],
};

const controlClass = (invalid = false) =>
  clsx(
    inputClass,
    invalid
      ? 'border-destructive focus:border-destructive focus:ring-destructive/20'
      : 'border-input focus:border-primary focus:ring-primary/20',
  );

export default function SettingsRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<any>(null);
  const [adminEmailsText, setAdminEmailsText] = useState('');
  const [savingKey, setSavingKey] = useState<SectionSaveKey | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submittedKey, setSubmittedKey] = useState<SectionSaveKey | null>(null);
  const [sectionErrors, setSectionErrors] = useState<Partial<Record<SectionSaveKey, string>>>({});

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
      setTouched({});
      setSubmittedKey(null);
      setSectionErrors({});
    }
  }, [data]);

  const brand = form?.brand || {};
  const shipping = form?.shipping || {};
  const payment = form?.payment || {};
  const orders = form?.orders || {};

  const emailList = adminEmailsText
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const rawMinItems = String(shipping.free_shipping_min_items ?? '').trim();
  const minItemsNum = Number(rawMinItems);
  const rawShipFee = String(shipping.shipping_fee ?? '').trim();
  const shipFeeNum = Number(rawShipFee);
  const rawExpiry = String(orders.unpaid_expiry_hours ?? '').trim();
  const expiryNum = Number(rawExpiry);

  const brandName = String(brand.name ?? '').trim();
  const brandEmail = String(brand.email ?? '').trim();
  const errors: Record<string, string> = {
    'brand.name': !brandName
      ? 'Brand name is required.'
      : brandName.length > 120
        ? 'Brand name must be 120 characters or less.'
        : '',
    'brand.email': brandEmail && !EMAIL_RE.test(brandEmail) ? 'Enter a valid email address.' : '',
    'brand.phone_display':
      String(brand.phone_display ?? '').trim().length > 40
        ? 'Phone display must be 40 characters or less.'
        : '',
    'brand.whatsapp_number':
      String(brand.whatsapp_number ?? '').trim().length > 30
        ? 'WhatsApp number must be 30 characters or less.'
        : '',
    'brand.address':
      String(brand.address ?? '').trim().length > 300
        ? 'Address must be 300 characters or less.'
        : '',
    'brand.tagline':
      String(brand.tagline ?? '').trim().length > 300
        ? 'Tagline must be 300 characters or less.'
        : '',
    'shipping.free_shipping_min_items':
      !rawMinItems || !Number.isInteger(minItemsNum) || minItemsNum < 1 || minItemsNum > 100
        ? 'Enter a whole number between 1 and 100.'
        : '',
    'shipping.shipping_fee':
      !rawShipFee || !Number.isFinite(shipFeeNum) || shipFeeNum < 0 || shipFeeNum > 10000
        ? 'Enter a shipping fee between ₹0 and ₹10,000.'
        : '',
    'shipping.method_label':
      String(shipping.method_label ?? '').trim().length > 200
        ? 'Method label must be 200 characters or less.'
        : '',
    'payment.upi_id':
      String(payment.upi_id ?? '').trim().length > 120
        ? 'UPI ID must be 120 characters or less.'
        : '',
    'payment.payee_name':
      String(payment.payee_name ?? '').trim().length > 120
        ? 'Payee name must be 120 characters or less.'
        : '',
    'payment.phonepe_number':
      String(payment.phonepe_number ?? '').trim().length > 30
        ? 'PhonePe number must be 30 characters or less.'
        : '',
    'payment.gpay_number':
      String(payment.gpay_number ?? '').trim().length > 30
        ? 'GPay number must be 30 characters or less.'
        : '',
    'payment.instruction_text':
      String(payment.instruction_text ?? '').trim().length > 500
        ? 'Instruction text must be 500 characters or less.'
        : '',
    'notifications.admin_emails':
      emailList.length > 20
        ? `Add at most 20 notification emails (currently ${emailList.length}).`
        : emailList.some((email) => !EMAIL_RE.test(email))
          ? 'Enter valid email addresses separated by commas.'
          : '',
    'orders.unpaid_expiry_hours':
      !rawExpiry || !Number.isInteger(expiryNum) || expiryNum < 0 || expiryNum > 720
        ? 'Enter whole hours between 0 and 720 (0 = never auto-cancel).'
        : '',
  };

  const showField = (fieldKey: string, section: CardKey) =>
    !!touched[fieldKey] || submittedKey === section || submittedKey === 'all';

  const clearSectionApiError = (section: CardKey) => {
    if (sectionErrors[section]) {
      setSectionErrors((prev) => ({ ...prev, [section]: '' }));
    }
  };

  const handleSectionInput = (
    section: CardKey,
    group: 'brand' | 'shipping' | 'payment' | 'orders',
    field: string,
    value: string,
  ) => {
    setForm((prev: any) =>
      prev ? { ...prev, [group]: { ...prev[group], [field]: value } } : prev,
    );
    clearSectionApiError(section);
  };

  const saveSection = async (section: SectionSaveKey) => {
    if (!form || savingKey) return;
    setSubmittedKey(section);
    setSectionErrors((prev) => ({ ...prev, [section]: '' }));

    const keysToCheck =
      section === 'all'
        ? (Object.keys(SECTION_FIELDS) as CardKey[]).flatMap((k) => SECTION_FIELDS[k])
        : SECTION_FIELDS[section];
    if (keysToCheck.some((k) => !!errors[k])) return;

    setSavingKey(section);

    const sanitizeBrand = (b: any) => {
      const { _id, id: _idField, ...rest } = b || {};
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
    const shippingPayload = {
      free_shipping_min_items: minItemsNum,
      shipping_fee: shipFeeNum,
      method_label: form.shipping.method_label,
    };
    const notificationsPayload = {
      notifications: { admin_emails: emailList },
      orders: { unpaid_expiry_hours: expiryNum },
    };

    const payloadBySection: Record<SectionSaveKey, Record<string, any>> = {
      brand: { brand: brandPayload },
      shipping: { shipping: shippingPayload },
      payment: { payment: form.payment },
      notifications: notificationsPayload,
      all: {
        brand: brandPayload,
        shipping: shippingPayload,
        ...notificationsPayload,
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
      setSectionErrors((prev) => ({
        ...prev,
        [section]: e?.message || 'Failed to save settings.',
      }));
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
          <Button
            size="sm"
            onClick={() => saveSection('all')}
            loading={savingKey === 'all'}
            disabled={!!savingKey}
          >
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
                <h2 className="font-display text-sm font-bold text-foreground">
                  Brand &amp; Contact
                </h2>
                <p className="text-xs text-muted-foreground">
                  Storefront identity &amp; support details
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => saveSection('brand')}
              loading={savingKey === 'brand'}
              disabled={!!savingKey}
            >
              <Save size={13} /> Save
            </Button>
          </div>

          <div className="p-6 grid sm:grid-cols-2 gap-4 flex-1 content-start">
            {sectionErrors.brand && (
              <div className="sm:col-span-2">
                <Alert tone="error" message={sectionErrors.brand} />
              </div>
            )}
            <FormField
              label="Brand Name"
              required
              error={showField('brand.name', 'brand') ? errors['brand.name'] : undefined}
            >
              <input
                value={brand.name || ''}
                onChange={(e) => handleSectionInput('brand', 'brand', 'name', e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, 'brand.name': true }))}
                aria-invalid={
                  (showField('brand.name', 'brand') && !!errors['brand.name']) || undefined
                }
                className={controlClass(showField('brand.name', 'brand') && !!errors['brand.name'])}
              />
            </FormField>
            <FormField
              label="Support Email"
              error={showField('brand.email', 'brand') ? errors['brand.email'] : undefined}
            >
              <input
                type="email"
                value={brand.email || ''}
                onChange={(e) => handleSectionInput('brand', 'brand', 'email', e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, 'brand.email': true }))}
                aria-invalid={
                  (showField('brand.email', 'brand') && !!errors['brand.email']) || undefined
                }
                className={controlClass(
                  showField('brand.email', 'brand') && !!errors['brand.email'],
                )}
              />
            </FormField>
            <FormField
              label="Phone Display"
              error={
                showField('brand.phone_display', 'brand')
                  ? errors['brand.phone_display']
                  : undefined
              }
            >
              <input
                value={brand.phone_display || ''}
                onChange={(e) =>
                  handleSectionInput('brand', 'brand', 'phone_display', e.target.value)
                }
                onBlur={() => setTouched((t) => ({ ...t, 'brand.phone_display': true }))}
                aria-invalid={
                  (showField('brand.phone_display', 'brand') && !!errors['brand.phone_display']) ||
                  undefined
                }
                className={controlClass(
                  showField('brand.phone_display', 'brand') && !!errors['brand.phone_display'],
                )}
              />
            </FormField>
            <FormField
              label="WhatsApp Number"
              error={
                showField('brand.whatsapp_number', 'brand')
                  ? errors['brand.whatsapp_number']
                  : undefined
              }
            >
              <input
                value={brand.whatsapp_number || ''}
                onChange={(e) =>
                  handleSectionInput('brand', 'brand', 'whatsapp_number', e.target.value)
                }
                onBlur={() => setTouched((t) => ({ ...t, 'brand.whatsapp_number': true }))}
                aria-invalid={
                  (showField('brand.whatsapp_number', 'brand') &&
                    !!errors['brand.whatsapp_number']) ||
                  undefined
                }
                className={controlClass(
                  showField('brand.whatsapp_number', 'brand') && !!errors['brand.whatsapp_number'],
                )}
                placeholder="919519521212"
              />
            </FormField>
            <FormField
              label="Address"
              className="sm:col-span-2"
              error={showField('brand.address', 'brand') ? errors['brand.address'] : undefined}
            >
              <input
                value={brand.address || ''}
                onChange={(e) => handleSectionInput('brand', 'brand', 'address', e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, 'brand.address': true }))}
                aria-invalid={
                  (showField('brand.address', 'brand') && !!errors['brand.address']) || undefined
                }
                className={controlClass(
                  showField('brand.address', 'brand') && !!errors['brand.address'],
                )}
              />
            </FormField>
            <FormField
              label="Tagline"
              className="sm:col-span-2"
              error={showField('brand.tagline', 'brand') ? errors['brand.tagline'] : undefined}
            >
              <input
                value={brand.tagline || ''}
                onChange={(e) => handleSectionInput('brand', 'brand', 'tagline', e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, 'brand.tagline': true }))}
                aria-invalid={
                  (showField('brand.tagline', 'brand') && !!errors['brand.tagline']) || undefined
                }
                className={controlClass(
                  showField('brand.tagline', 'brand') && !!errors['brand.tagline'],
                )}
              />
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
                <p className="text-xs text-muted-foreground">
                  Server-authoritative checkout delivery fee
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => saveSection('shipping')}
              loading={savingKey === 'shipping'}
              disabled={!!savingKey}
            >
              <Save size={13} /> Save
            </Button>
          </div>

          <div className="p-6 grid sm:grid-cols-2 gap-4 flex-1 content-start">
            {sectionErrors.shipping && (
              <div className="sm:col-span-2">
                <Alert tone="error" message={sectionErrors.shipping} />
              </div>
            )}
            <FormField
              label="Free Shipping Min Units"
              hint="Orders with this many units or more get ₹0 shipping"
              error={
                showField('shipping.free_shipping_min_items', 'shipping')
                  ? errors['shipping.free_shipping_min_items']
                  : undefined
              }
            >
              <input
                type="number"
                min="1"
                max="100"
                value={shipping.free_shipping_min_items ?? ''}
                onChange={(e) =>
                  handleSectionInput(
                    'shipping',
                    'shipping',
                    'free_shipping_min_items',
                    e.target.value,
                  )
                }
                onBlur={() =>
                  setTouched((t) => ({ ...t, 'shipping.free_shipping_min_items': true }))
                }
                aria-invalid={
                  (showField('shipping.free_shipping_min_items', 'shipping') &&
                    !!errors['shipping.free_shipping_min_items']) ||
                  undefined
                }
                className={controlClass(
                  showField('shipping.free_shipping_min_items', 'shipping') &&
                    !!errors['shipping.free_shipping_min_items'],
                )}
              />
            </FormField>
            <FormField
              label="Standard Shipping Fee (₹)"
              error={
                showField('shipping.shipping_fee', 'shipping')
                  ? errors['shipping.shipping_fee']
                  : undefined
              }
            >
              <input
                type="number"
                min="0"
                max="10000"
                value={shipping.shipping_fee ?? ''}
                onChange={(e) =>
                  handleSectionInput('shipping', 'shipping', 'shipping_fee', e.target.value)
                }
                onBlur={() => setTouched((t) => ({ ...t, 'shipping.shipping_fee': true }))}
                aria-invalid={
                  (showField('shipping.shipping_fee', 'shipping') &&
                    !!errors['shipping.shipping_fee']) ||
                  undefined
                }
                className={controlClass(
                  showField('shipping.shipping_fee', 'shipping') &&
                    !!errors['shipping.shipping_fee'],
                )}
              />
            </FormField>
            <FormField
              label="Shipping Method Label"
              className="sm:col-span-2"
              error={
                showField('shipping.method_label', 'shipping')
                  ? errors['shipping.method_label']
                  : undefined
              }
            >
              <input
                value={shipping.method_label || ''}
                onChange={(e) =>
                  handleSectionInput('shipping', 'shipping', 'method_label', e.target.value)
                }
                onBlur={() => setTouched((t) => ({ ...t, 'shipping.method_label': true }))}
                aria-invalid={
                  (showField('shipping.method_label', 'shipping') &&
                    !!errors['shipping.method_label']) ||
                  undefined
                }
                className={controlClass(
                  showField('shipping.method_label', 'shipping') &&
                    !!errors['shipping.method_label'],
                )}
              />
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
                <h2 className="font-display text-sm font-bold text-foreground">
                  Manual UPI Payment Details
                </h2>
                <p className="text-xs text-muted-foreground">
                  Shown on order confirmation &amp; customer emails
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => saveSection('payment')}
              loading={savingKey === 'payment'}
              disabled={!!savingKey}
            >
              <Save size={13} /> Save
            </Button>
          </div>

          <div className="p-6 grid sm:grid-cols-2 gap-4 flex-1 content-start">
            {sectionErrors.payment && (
              <div className="sm:col-span-2">
                <Alert tone="error" message={sectionErrors.payment} />
              </div>
            )}
            <FormField
              label="UPI ID"
              error={showField('payment.upi_id', 'payment') ? errors['payment.upi_id'] : undefined}
            >
              <input
                value={payment.upi_id || ''}
                onChange={(e) => handleSectionInput('payment', 'payment', 'upi_id', e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, 'payment.upi_id': true }))}
                aria-invalid={
                  (showField('payment.upi_id', 'payment') && !!errors['payment.upi_id']) ||
                  undefined
                }
                className={controlClass(
                  showField('payment.upi_id', 'payment') && !!errors['payment.upi_id'],
                )}
              />
            </FormField>
            <FormField
              label="Payee Name"
              error={
                showField('payment.payee_name', 'payment')
                  ? errors['payment.payee_name']
                  : undefined
              }
            >
              <input
                value={payment.payee_name || ''}
                onChange={(e) =>
                  handleSectionInput('payment', 'payment', 'payee_name', e.target.value)
                }
                onBlur={() => setTouched((t) => ({ ...t, 'payment.payee_name': true }))}
                aria-invalid={
                  (showField('payment.payee_name', 'payment') && !!errors['payment.payee_name']) ||
                  undefined
                }
                className={controlClass(
                  showField('payment.payee_name', 'payment') && !!errors['payment.payee_name'],
                )}
              />
            </FormField>
            <FormField
              label="PhonePe Number"
              error={
                showField('payment.phonepe_number', 'payment')
                  ? errors['payment.phonepe_number']
                  : undefined
              }
            >
              <input
                value={payment.phonepe_number || ''}
                onChange={(e) =>
                  handleSectionInput('payment', 'payment', 'phonepe_number', e.target.value)
                }
                onBlur={() => setTouched((t) => ({ ...t, 'payment.phonepe_number': true }))}
                aria-invalid={
                  (showField('payment.phonepe_number', 'payment') &&
                    !!errors['payment.phonepe_number']) ||
                  undefined
                }
                className={controlClass(
                  showField('payment.phonepe_number', 'payment') &&
                    !!errors['payment.phonepe_number'],
                )}
              />
            </FormField>
            <FormField
              label="GPay Number"
              error={
                showField('payment.gpay_number', 'payment')
                  ? errors['payment.gpay_number']
                  : undefined
              }
            >
              <input
                value={payment.gpay_number || ''}
                onChange={(e) =>
                  handleSectionInput('payment', 'payment', 'gpay_number', e.target.value)
                }
                onBlur={() => setTouched((t) => ({ ...t, 'payment.gpay_number': true }))}
                aria-invalid={
                  (showField('payment.gpay_number', 'payment') &&
                    !!errors['payment.gpay_number']) ||
                  undefined
                }
                className={controlClass(
                  showField('payment.gpay_number', 'payment') && !!errors['payment.gpay_number'],
                )}
              />
            </FormField>
            <FormField
              label="Instruction Text"
              className="sm:col-span-2"
              error={
                showField('payment.instruction_text', 'payment')
                  ? errors['payment.instruction_text']
                  : undefined
              }
            >
              <textarea
                rows={2}
                value={payment.instruction_text || ''}
                onChange={(e) =>
                  handleSectionInput('payment', 'payment', 'instruction_text', e.target.value)
                }
                onBlur={() => setTouched((t) => ({ ...t, 'payment.instruction_text': true }))}
                aria-invalid={
                  (showField('payment.instruction_text', 'payment') &&
                    !!errors['payment.instruction_text']) ||
                  undefined
                }
                className={controlClass(
                  showField('payment.instruction_text', 'payment') &&
                    !!errors['payment.instruction_text'],
                )}
              />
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
                <h2 className="font-display text-sm font-bold text-foreground">
                  Notifications &amp; Order Expiry
                </h2>
                <p className="text-xs text-muted-foreground">
                  Alert emails and unpaid order auto-cancel
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => saveSection('notifications')}
              loading={savingKey === 'notifications'}
              disabled={!!savingKey}
            >
              <Save size={13} /> Save
            </Button>
          </div>

          <div className="p-6 grid gap-4 flex-1 content-start">
            {sectionErrors.notifications && (
              <Alert tone="error" message={sectionErrors.notifications} />
            )}
            <FormField
              label="Admin Notification Emails"
              hint="Comma-separated emails, up to 20, for new order & enquiry alerts"
              error={
                showField('notifications.admin_emails', 'notifications')
                  ? errors['notifications.admin_emails']
                  : undefined
              }
            >
              <input
                value={adminEmailsText}
                onChange={(e) => {
                  setAdminEmailsText(e.target.value);
                  clearSectionApiError('notifications');
                }}
                onBlur={() => setTouched((t) => ({ ...t, 'notifications.admin_emails': true }))}
                aria-invalid={
                  (showField('notifications.admin_emails', 'notifications') &&
                    !!errors['notifications.admin_emails']) ||
                  undefined
                }
                className={controlClass(
                  showField('notifications.admin_emails', 'notifications') &&
                    !!errors['notifications.admin_emails'],
                )}
                placeholder="lapshieldtechy@gmail.com"
              />
            </FormField>
            <FormField
              label="Auto-Cancel Unpaid Orders (hours)"
              hint="0 = never auto-cancel (max 720 hours)"
              error={
                showField('orders.unpaid_expiry_hours', 'notifications')
                  ? errors['orders.unpaid_expiry_hours']
                  : undefined
              }
            >
              <input
                type="number"
                min="0"
                max="720"
                value={orders.unpaid_expiry_hours ?? 0}
                onChange={(e) =>
                  handleSectionInput(
                    'notifications',
                    'orders',
                    'unpaid_expiry_hours',
                    e.target.value,
                  )
                }
                onBlur={() => setTouched((t) => ({ ...t, 'orders.unpaid_expiry_hours': true }))}
                aria-invalid={
                  (showField('orders.unpaid_expiry_hours', 'notifications') &&
                    !!errors['orders.unpaid_expiry_hours']) ||
                  undefined
                }
                className={controlClass(
                  showField('orders.unpaid_expiry_hours', 'notifications') &&
                    !!errors['orders.unpaid_expiry_hours'],
                )}
              />
            </FormField>
          </div>
        </section>
      </div>
    </div>
  );
}
