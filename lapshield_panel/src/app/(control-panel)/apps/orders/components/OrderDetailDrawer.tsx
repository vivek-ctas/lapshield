import React, { useEffect, useState } from 'react';
import { Check, Clock, Mail, MessageCircle, Package, Printer, Send } from 'lucide-react';
import { clsx } from 'clsx';
import {
  Alert,
  Button,
  ConfirmDialog,
  CopyButton,
  DetailGrid,
  Drawer,
  DrawerSection,
  FormField,
  StatusBadge,
  Tabs,
  inputClass,
} from '@/components/ui';
import { resolveAssetUrl } from '@/utils/api';
import { useToast } from '@/contexts/ToastContext';
import { formatDateTime } from '@/lib/dateTime';
import {
  resendOrderEmail,
  transitionOrderStatus,
  updateOrderNote,
  type AdminOrder,
  type OrderStatus,
} from '../api/orders.api';

const controlClass = (invalid = false) =>
  clsx(
    inputClass,
    invalid
      ? 'border-destructive focus:border-destructive focus:ring-destructive/20'
      : 'border-input focus:border-primary focus:ring-primary/20',
  );

function isValidHttpUrl(value: string): boolean {
  if (/\s/.test(value)) return false;
  try {
    const u = new URL(value);
    return (u.protocol === 'http:' || u.protocol === 'https:') && !!u.hostname;
  } catch {
    return false;
  }
}

export const STATUS_TONE: Record<
  OrderStatus,
  'warning' | 'info' | 'success' | 'danger' | 'neutral'
> = {
  pending_payment: 'warning',
  payment_verified: 'info',
  shipped: 'info',
  delivered: 'success',
  cancelled: 'danger',
};

export function OrderDetailDrawer({
  open,
  onClose,
  order,
  onUpdated,
}: {
  open: boolean;
  onClose: () => void;
  order: AdminOrder | null;
  onUpdated: (updated: AdminOrder) => void;
}) {
  const [tab, setTab] = useState<'overview' | 'activity'>('overview');
  const [utr, setUtr] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [confirmMismatch, setConfirmMismatch] = useState(false);
  const [payNote, setPayNote] = useState('');

  const [courier, setCourier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [shipNote, setShipNote] = useState('');

  const toast = useToast();
  const [adminNote, setAdminNote] = useState('');
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [payTouched, setPayTouched] = useState<Record<string, boolean>>({});
  const [paySubmitted, setPaySubmitted] = useState(false);
  const [payError, setPayError] = useState('');
  const [shipTouched, setShipTouched] = useState<Record<string, boolean>>({});
  const [shipSubmitted, setShipSubmitted] = useState(false);
  const [shipError, setShipError] = useState('');
  const [noteTouched, setNoteTouched] = useState(false);
  const [noteSubmitted, setNoteSubmitted] = useState(false);
  const [noteSaveError, setNoteSaveError] = useState('');

  useEffect(() => {
    if (!order) return;
    setTab('overview');
    setUtr(order.payment?.utr || '');
    setPaidAmount(String(order.payment?.paid_amount ?? order.total));
    setConfirmMismatch(false);
    setPayNote(order.payment?.note || '');
    setCourier(order.tracking?.courier || 'Delhivery');
    setTrackingNumber(order.tracking?.tracking_number || '');
    setTrackingUrl(order.tracking?.tracking_url || '');
    setShipNote('');
    setAdminNote(order.admin_note || '');
    setPayTouched({});
    setPaySubmitted(false);
    setPayError('');
    setShipTouched({});
    setShipSubmitted(false);
    setShipError('');
    setNoteTouched(false);
    setNoteSubmitted(false);
    setNoteSaveError('');
  }, [order, open]);

  if (!order) return null;

  const fullAddress = [
    order.customer.name,
    order.shipping_address.line1,
    order.shipping_address.line2,
    `${order.shipping_address.city}, ${order.shipping_address.state} - ${order.shipping_address.pincode}`,
    order.shipping_address.country,
    `Phone: ${order.customer.phone}`,
  ]
    .filter(Boolean)
    .join('\n');

  const paidAmountNum = Number(paidAmount);
  const paidAmountError =
    !paidAmount.trim() || !Number.isFinite(paidAmountNum)
      ? 'Paid amount is required.'
      : paidAmountNum < 0
        ? 'Paid amount cannot be negative.'
        : paidAmountNum > 10000000
          ? 'Paid amount cannot exceed ₹1,00,00,000.'
          : '';
  const utrError =
    utr.trim().length > 100 ? 'UTR / reference number must be 100 characters or less.' : '';
  const payNoteError =
    payNote.trim().length > 500 ? 'Verification note must be 500 characters or less.' : '';
  const amountMismatch = !paidAmountError && paidAmountNum !== Number(order.total);
  const mismatchError =
    amountMismatch && !confirmMismatch ? 'Confirm the amount mismatch to continue.' : '';
  const showPay = (k: string) => paySubmitted || !!payTouched[k];

  const trackingUrlTrim = trackingUrl.trim();
  const trackingUrlError = trackingUrlTrim
    ? trackingUrlTrim.length > 400
      ? 'Tracking URL must be 400 characters or less.'
      : !isValidHttpUrl(trackingUrlTrim)
        ? 'Enter a valid URL starting with http:// or https://'
        : ''
    : '';
  const courierError = courier.trim().length > 120 ? 'Courier must be 120 characters or less.' : '';
  const trackingNumberError =
    trackingNumber.trim().length > 120 ? 'Tracking number must be 120 characters or less.' : '';
  const shipNoteError =
    shipNote.trim().length > 500 ? 'Shipping note must be 500 characters or less.' : '';
  const showShip = (k: string) => shipSubmitted || !!shipTouched[k];

  const adminNoteError =
    adminNote.trim().length > 1000 ? 'Private note must be 1,000 characters or less.' : '';
  const showNoteError = (noteSubmitted || noteTouched) && !!adminNoteError;

  const handleVerifyPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaySubmitted(true);
    setPayError('');
    if (paidAmountError || mismatchError || utrError || payNoteError) return;
    setBusy(true);
    try {
      const updated = await transitionOrderStatus(order.id, {
        status: 'payment_verified',
        utr: utr.trim(),
        paid_amount: paidAmountNum,
        confirm_mismatch: confirmMismatch,
        note: payNote.trim(),
      });
      onUpdated(updated);
      toast.success('Payment verified & confirmation email sent.');
    } catch (err: any) {
      setPayError(err?.message || 'Failed to verify payment.');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkShipped = async (e: React.FormEvent) => {
    e.preventDefault();
    setShipSubmitted(true);
    setShipError('');
    if (courierError || trackingNumberError || trackingUrlError || shipNoteError) return;
    setBusy(true);
    try {
      const updated = await transitionOrderStatus(order.id, {
        status: 'shipped',
        courier: courier.trim(),
        tracking_number: trackingNumber.trim(),
        tracking_url: trackingUrlTrim,
        note: shipNote.trim(),
      });
      onUpdated(updated);
      toast.success('Order marked as shipped & customer notified.');
    } catch (err: any) {
      setShipError(err?.message || 'Failed to mark shipped.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickTransition = async (nextStatus: 'delivered' | 'cancelled') => {
    setBusy(true);
    try {
      const updated = await transitionOrderStatus(order.id, {
        status: nextStatus,
        note: nextStatus === 'cancelled' ? 'Cancelled by admin' : 'Delivered',
      });
      onUpdated(updated);
      setCancelConfirmOpen(false);
      toast.success(`Order marked as ${nextStatus}.`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update status.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNote = async () => {
    setNoteSubmitted(true);
    setNoteSaveError('');
    if (adminNoteError) return;
    setBusy(true);
    try {
      const updated = await updateOrderNote(order.id, adminNote.trim());
      onUpdated(updated);
      toast.success('Internal note saved.');
    } catch (err: any) {
      setNoteSaveError(err?.message || 'Failed to save note.');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async (type: 'confirmation' | 'payment_verified' | 'shipped') => {
    setBusy(true);
    try {
      const res = await resendOrderEmail(order.id, type);
      onUpdated(res.data.order);
      toast.success(res.message);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to resend email.');
    } finally {
      setBusy(false);
    }
  };

  const handlePrintSlip = () => {
    const win = window.open('', '_blank', 'width=640,height=720');
    if (!win) return;
    const itemsHtml = order.items
      .map((i) => `<li>${i.name} × ${i.quantity} — ₹${i.line_total.toFixed(2)}</li>`)
      .join('');
    win.document.write(`
      <html><head><title>Packing Slip - ${order.order_code}</title></head>
      <body style="font-family:sans-serif;padding:24px;line-height:1.6;">
        <h2>Lapshield Packing Slip — ${order.order_code}</h2>
        <p><strong>Ship To:</strong><br/>${fullAddress.replace(/\n/g, '<br/>')}</p>
        <h3>Items</h3>
        <ul>${itemsHtml}</ul>
        <p><strong>Total:</strong> ₹${order.total.toFixed(2)} (${order.status.replace('_', ' ')})</p>
        <script>window.print();</script>
      </body></html>
    `);
    win.document.close();
  };

  const phoneDigits = order.customer.phone.replace(/\D/g, '');
  const waMsg = `Hi ${order.customer.name}, update on your Lapshield order ${order.order_code} (₹${order.total.toFixed(2)}): status is ${order.status.replace('_', ' ')}.`;
  const waUrl = `https://wa.me/${phoneDigits}?text=${encodeURIComponent(waMsg)}`;

  const steps: Array<{ key: OrderStatus; label: string }> = [
    { key: 'pending_payment', label: 'Order Placed' },
    { key: 'payment_verified', label: 'Payment Verified' },
    { key: 'shipped', label: 'Shipped' },
    { key: 'delivered', label: 'Delivered' },
  ];
  const activeStepIdx =
    order.status === 'cancelled' ? -1 : steps.findIndex((s) => s.key === order.status);

  const line1Lower = order.shipping_address.line1.toLowerCase();
  const formattedAddress =
    line1Lower.includes(order.shipping_address.state.toLowerCase()) &&
    line1Lower.includes(order.shipping_address.pincode)
      ? order.shipping_address.line1
      : `${order.shipping_address.line1}${order.shipping_address.line2 ? `, ${order.shipping_address.line2}` : ''}, ${order.shipping_address.city}, ${order.shipping_address.state} ${order.shipping_address.pincode}`;

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        title={order.order_code}
        subtitle={`Placed on ${formatDateTime(order.created_at)}`}
        maxWidth="max-w-2xl"
        toolbar={
          <Tabs
            stretch
            label="Order drawer tabs"
            value={tab}
            onChange={(id) => setTab(id as 'overview' | 'activity')}
            tabs={[
              { id: 'overview', label: 'Overview & Actions', icon: <Package size={14} /> },
              { id: 'activity', label: 'Emails & History', icon: <Clock size={14} /> },
            ]}
          />
        }
      >
        <div className="space-y-5">
          {/* Top summary bar + Order Progress Stepper */}
          <div className="rounded-2xl border border-border bg-white p-4 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <StatusBadge
                  label={order.status.replace('_', ' ')}
                  tone={STATUS_TONE[order.status]}
                />
                <span className="font-display text-lg font-bold text-foreground">
                  ₹{order.total.toFixed(2)}
                </span>
                <span className="text-xs text-muted-foreground">
                  · {order.items.reduce((s, i) => s + i.quantity, 0)} unit(s)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-green-300 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-100"
                >
                  <MessageCircle size={14} /> WhatsApp
                </a>
                <Button variant="outline" size="sm" onClick={handlePrintSlip}>
                  <Printer size={14} /> Print Slip
                </Button>
              </div>
            </div>

            {order.status !== 'cancelled' && (
              <div className="grid grid-cols-4 gap-2 pt-2 border-t border-border/70">
                {steps.map((s, idx) => {
                  const done = idx <= activeStepIdx;
                  return (
                    <div key={s.key} className="flex flex-col items-center text-center gap-1.5">
                      <div
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition-colors ${
                          done
                            ? 'bg-primary text-white'
                            : 'bg-slate-100 text-slate-400 border border-slate-200'
                        }`}
                      >
                        {done ? <Check size={12} /> : idx + 1}
                      </div>
                      <span
                        className={`text-[11px] font-medium leading-tight ${
                          done ? 'text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        {s.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {tab === 'overview' ? (
            <>
              <DrawerSection
                title="Customer & Delivery Address"
                action={<CopyButton value={fullAddress} label="Copy address" />}
              >
                <DetailGrid
                  items={[
                    { label: 'Customer', value: order.customer.name },
                    {
                      label: 'Phone',
                      value: order.customer.phone,
                      mono: true,
                      copyValue: order.customer.phone,
                    },
                    {
                      label: 'Email',
                      value: order.customer.email,
                      copyValue: order.customer.email,
                      full: true,
                    },
                    {
                      label: 'State & Pincode',
                      value: `${order.shipping_address.state} (${order.shipping_address.pincode})`,
                      full: true,
                    },
                    {
                      label: 'Shipping Address',
                      full: true,
                      value: formattedAddress,
                    },
                  ]}
                />
              </DrawerSection>

              <DrawerSection title="Order Items">
                <div className="divide-y divide-border">
                  {order.items.map((item, idx) => (
                    <div key={`${item.slug}-${idx}`} className="flex items-center gap-3 py-2.5">
                      <img
                        src={resolveAssetUrl(item.image_url)}
                        alt={item.name}
                        className="h-11 w-11 rounded-lg border border-border bg-muted/20 object-contain p-1"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground line-clamp-1">
                          {item.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          ₹{item.unit_price.toFixed(2)} × {item.quantity}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-foreground">
                        ₹{item.line_total.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-border pt-3 space-y-1 text-xs">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span>₹{order.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Shipping</span>
                    <span>₹{order.shipping_fee.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-foreground pt-1">
                    <span>Total</span>
                    <span>₹{order.total.toFixed(2)}</span>
                  </div>
                </div>
              </DrawerSection>

              {order.status === 'pending_payment' && (
                <DrawerSection
                  title="Verify UPI Payment"
                  description="Match the UPI transaction against the order code and confirm paid amount."
                >
                  <form noValidate onSubmit={handleVerifyPayment} className="space-y-3">
                    {payError && <Alert tone="error" message={payError} />}
                    <div className="grid sm:grid-cols-2 gap-3">
                      <FormField
                        label="UTR / Reference Number"
                        error={showPay('utr') ? utrError : undefined}
                      >
                        <input
                          value={utr}
                          onChange={(e) => {
                            setUtr(e.target.value);
                            if (payError) setPayError('');
                          }}
                          onBlur={() => setPayTouched((p) => ({ ...p, utr: true }))}
                          aria-invalid={(showPay('utr') && !!utrError) || undefined}
                          className={controlClass(showPay('utr') && !!utrError)}
                          placeholder="e.g. 435812345678"
                        />
                      </FormField>
                      <FormField
                        label="Paid Amount (₹)"
                        required
                        error={showPay('paidAmount') ? paidAmountError : undefined}
                      >
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="10000000"
                          value={paidAmount}
                          onChange={(e) => {
                            setPaidAmount(e.target.value);
                            if (payError) setPayError('');
                          }}
                          onBlur={() => setPayTouched((p) => ({ ...p, paidAmount: true }))}
                          aria-invalid={(showPay('paidAmount') && !!paidAmountError) || undefined}
                          className={controlClass(showPay('paidAmount') && !!paidAmountError)}
                          placeholder="0.00"
                        />
                      </FormField>
                    </div>
                    {amountMismatch && (
                      <div className="space-y-1">
                        <label className="flex items-center gap-2 text-xs text-amber-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={confirmMismatch}
                            onChange={(e) => {
                              setConfirmMismatch(e.target.checked);
                              if (payError) setPayError('');
                            }}
                          />
                          Paid amount differs from order total (₹{order.total}). Confirm mismatch.
                        </label>
                        {mismatchError && paySubmitted && (
                          <p className="text-xs text-destructive">{mismatchError}</p>
                        )}
                      </div>
                    )}
                    <FormField
                      label="Verification Note"
                      error={showPay('payNote') ? payNoteError : undefined}
                    >
                      <input
                        value={payNote}
                        onChange={(e) => {
                          setPayNote(e.target.value);
                          if (payError) setPayError('');
                        }}
                        onBlur={() => setPayTouched((p) => ({ ...p, payNote: true }))}
                        aria-invalid={(showPay('payNote') && !!payNoteError) || undefined}
                        className={controlClass(showPay('payNote') && !!payNoteError)}
                        placeholder="Optional note"
                      />
                    </FormField>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button type="submit" loading={busy}>
                        Verify Payment
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => setCancelConfirmOpen(true)}
                        disabled={busy}
                      >
                        Cancel Order
                      </Button>
                    </div>
                  </form>
                </DrawerSection>
              )}

              {order.status === 'payment_verified' && (
                <DrawerSection
                  title="Mark as Shipped"
                  description="Add courier and tracking details to notify the customer."
                >
                  <form noValidate onSubmit={handleMarkShipped} className="space-y-3">
                    {shipError && <Alert tone="error" message={shipError} />}
                    <div className="grid sm:grid-cols-2 gap-3">
                      <FormField
                        label="Courier"
                        error={showShip('courier') ? courierError : undefined}
                      >
                        <input
                          value={courier}
                          onChange={(e) => {
                            setCourier(e.target.value);
                            if (shipError) setShipError('');
                          }}
                          onBlur={() => setShipTouched((s) => ({ ...s, courier: true }))}
                          aria-invalid={(showShip('courier') && !!courierError) || undefined}
                          className={controlClass(showShip('courier') && !!courierError)}
                          placeholder="Delhivery / BlueDart"
                        />
                      </FormField>
                      <FormField
                        label="Tracking Number"
                        error={showShip('trackingNumber') ? trackingNumberError : undefined}
                      >
                        <input
                          value={trackingNumber}
                          onChange={(e) => {
                            setTrackingNumber(e.target.value);
                            if (shipError) setShipError('');
                          }}
                          onBlur={() => setShipTouched((s) => ({ ...s, trackingNumber: true }))}
                          aria-invalid={
                            (showShip('trackingNumber') && !!trackingNumberError) || undefined
                          }
                          className={controlClass(
                            showShip('trackingNumber') && !!trackingNumberError,
                          )}
                          placeholder="AWB / Tracking ID"
                        />
                      </FormField>
                    </div>
                    <FormField
                      label="Tracking URL"
                      error={showShip('trackingUrl') ? trackingUrlError : undefined}
                    >
                      <input
                        type="url"
                        value={trackingUrl}
                        onChange={(e) => {
                          setTrackingUrl(e.target.value);
                          if (shipError) setShipError('');
                        }}
                        onBlur={() => setShipTouched((s) => ({ ...s, trackingUrl: true }))}
                        aria-invalid={(showShip('trackingUrl') && !!trackingUrlError) || undefined}
                        className={controlClass(showShip('trackingUrl') && !!trackingUrlError)}
                        placeholder="https://..."
                      />
                    </FormField>
                    <FormField
                      label="Shipping Note"
                      error={showShip('shipNote') ? shipNoteError : undefined}
                    >
                      <input
                        value={shipNote}
                        onChange={(e) => {
                          setShipNote(e.target.value);
                          if (shipError) setShipError('');
                        }}
                        onBlur={() => setShipTouched((s) => ({ ...s, shipNote: true }))}
                        aria-invalid={(showShip('shipNote') && !!shipNoteError) || undefined}
                        className={controlClass(showShip('shipNote') && !!shipNoteError)}
                        placeholder="Optional note"
                      />
                    </FormField>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button type="submit" loading={busy}>
                        Mark Shipped
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => setCancelConfirmOpen(true)}
                        disabled={busy}
                      >
                        Cancel Order
                      </Button>
                    </div>
                  </form>
                </DrawerSection>
              )}

              {order.status === 'shipped' && (
                <DrawerSection
                  title="Shipment Details"
                  action={
                    <Button
                      size="sm"
                      onClick={() => handleQuickTransition('delivered')}
                      loading={busy}
                    >
                      Mark Delivered
                    </Button>
                  }
                >
                  <DetailGrid
                    items={[
                      { label: 'Courier', value: order.tracking?.courier },
                      {
                        label: 'Tracking Number',
                        value: order.tracking?.tracking_number,
                        mono: true,
                        copyValue: order.tracking?.tracking_number,
                      },
                      { label: 'Tracking URL', value: order.tracking?.tracking_url, full: true },
                    ]}
                  />
                </DrawerSection>
              )}

              <DrawerSection title="Internal Admin Note">
                <div className="space-y-3">
                  {noteSaveError && <Alert tone="error" message={noteSaveError} />}
                  <FormField
                    label="Private Note"
                    error={showNoteError ? adminNoteError : undefined}
                  >
                    <textarea
                      value={adminNote}
                      onChange={(e) => {
                        setAdminNote(e.target.value);
                        if (noteSaveError) setNoteSaveError('');
                      }}
                      onBlur={() => setNoteTouched(true)}
                      aria-invalid={showNoteError || undefined}
                      rows={2}
                      className={controlClass(showNoteError)}
                      placeholder="Private note visible only to admins..."
                    />
                  </FormField>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleSaveNote()}
                    loading={busy}
                  >
                    Save Note
                  </Button>
                </div>
              </DrawerSection>
            </>
          ) : (
            <>
              <DrawerSection
                title="Email Notifications"
                action={<Mail size={15} className="text-primary" />}
              >
                {(['confirmation', 'payment_verified', 'shipped'] as const).map((t) => {
                  const log = order.emails?.[t];
                  const statusTone =
                    log?.status === 'sent'
                      ? 'success'
                      : log?.status === 'failed'
                        ? 'danger'
                        : 'neutral';
                  return (
                    <div
                      key={t}
                      className="flex items-center justify-between gap-2 text-xs border-b border-border/60 pb-2.5 last:border-0"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium capitalize text-foreground">
                          {t.replace('_', ' ')}
                        </span>
                        <StatusBadge label={log?.status || 'pending'} tone={statusTone} />
                        <span className="text-muted-foreground">({log?.attempts || 0} tries)</span>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleResend(t)}
                        disabled={busy}
                      >
                        <Send size={12} /> Resend
                      </Button>
                    </div>
                  );
                })}
              </DrawerSection>

              <DrawerSection title="Status History">
                <div className="space-y-2.5 text-xs">
                  {(order.status_history || []).map((h, idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between gap-3 border-l-2 border-primary/40 pl-3 py-0.5"
                    >
                      <div>
                        <span className="font-semibold capitalize text-foreground">
                          {h.status.replace('_', ' ')}
                        </span>
                        {h.note && <span className="text-muted-foreground"> — {h.note}</span>}
                        {h.by && <p className="text-[11px] text-muted-foreground">by {h.by}</p>}
                      </div>
                      <span className="text-muted-foreground whitespace-nowrap">
                        {formatDateTime(h.at)}
                      </span>
                    </div>
                  ))}
                </div>
              </DrawerSection>
            </>
          )}
        </div>
      </Drawer>

      <ConfirmDialog
        open={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        onConfirm={() => handleQuickTransition('cancelled')}
        loading={busy}
        title={`Cancel order ${order.order_code}?`}
        message="Cancelling this order will restore any tracked stock and mark it as terminal."
        confirmLabel="Cancel Order"
      />
    </>
  );
}
