'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';

import { ArrowLeft, CheckCircle2, MessageCircle, Minus, Plus, Tag, Trash2 } from 'lucide-react';
import { useCart } from '@/cart';
import {
  useBrand,
  useShipping,
  useWhatsAppUrl,
} from '@/components/site-settings/SiteSettingsProvider';
import { apiFetch } from '@/lib/api';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export default function CheckoutScreen() {
  const { items, updateQty, removeFromCart, clearCart } = useCart();
  const BRAND = useBrand();
  const shippingRule = useShipping();
  const buildWhatsAppUrl = useWhatsAppUrl();
  const clientOrderIdRef = useRef<string>(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `ls-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  );
  const [form, setForm] = useState({
    email: '',
    customerName: '',
    country: 'India',
    state: '',
    address: '',
    city: '',
    postalCode: '',
    phone: '',
    billingSameAsDelivery: true,
    billingName: '',
    billingCountry: 'India',
    billingAddress: '',
    billingCity: '',
    billingPostalCode: '',
    discountCode: '',
  });
  const [showDiscount, setShowDiscount] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [apiFailed, setApiFailed] = useState(false);
  type OrderInfo = {
    orderCode: string;
    subtotal: number;
    shippingCost: number;
    total: number;
    emailSent?: boolean;
    shippingMethod?: string;
    payment?: {
      upi_id?: string;
      payee_name?: string;
      gpay_number?: string;
      phonepe_number?: string;
      instruction_text?: string;
      upi_link?: string;
    };
  };

  const [orderInfo, setOrderInfo] = useState<OrderInfo | null>(null);

  const totalUnits = items.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const shippingCost = form.state
    ? totalUnits >= shippingRule.free_shipping_min_items
      ? 0
      : shippingRule.shipping_fee
    : 0;
  const total = subtotal + shippingCost;
  const shippingMethod = shippingRule.method_label;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setApiFailed(false);
    if (!form.email.trim() || !form.customerName.trim() || !form.phone.trim() || !form.state) {
      setError('Please enter your email, full name, state, and phone number.');
      return;
    }
    setSubmitting(true);
    try {
      const { data: res, error: apiError } = await apiFetch<{ data: OrderInfo }>(
        '/public/orders',
        {
          method: 'POST',
          body: JSON.stringify({
            client_order_id: clientOrderIdRef.current,
            customerName: form.customerName.trim(),
            email: form.email.trim(),
            phone: form.phone.trim(),
            country: form.country,
            state: form.state,
            address: form.address.trim() || `${form.city.trim()}, ${form.state}, ${form.country}`,
            city: form.city.trim(),
            pincode: form.postalCode.trim(),
            billingSameAsDelivery: form.billingSameAsDelivery,
            billingAddress: form.billingSameAsDelivery
              ? null
              : {
                  fullName: form.billingName.trim(),
                  country: form.billingCountry,
                  address: form.billingAddress.trim(),
                  city: form.billingCity.trim(),
                  postalCode: form.billingPostalCode.trim(),
                },
            discountCode: form.discountCode.trim(),
            items: items.map((i) => ({
              id: i.id,
              slug: i.slug,
              quantity: i.qty,
            })),
          }),
        },
        8000,
      );
      if (apiError) {
        throw new Error(apiError);
      }
      if (res?.data?.orderCode) {
        setOrderInfo(res.data);
        clearCart();
        return;
      }
      throw new Error('Invalid server response');
    } catch (err: any) {
      if (err?.message && !err.message.includes('Failed to fetch') && err.name !== 'AbortError') {
        setError(err.message);
      }
      setApiFailed(true);
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappFallbackUrl = buildWhatsAppUrl(
    `Hi Lapshield! I want to place an order:\n${items
      .map((i) => `- ${i.name} x${i.qty} (₹${(i.price * i.qty).toFixed(2)})`)
      .join(
        '\n',
      )}\nEstimated Total: ₹${total.toFixed(2)}\nName: ${form.customerName}\nPhone: ${form.phone}\nEmail: ${form.email}\nAddress: ${form.address}, ${form.city}, ${form.state} ${form.postalCode}`,
  );

  if (orderInfo) {
    return (
      <div className="pt-[calc(var(--header-h)+1.5rem)] pb-20">
        <div className="container-wide max-w-3xl">
          <div className="rounded-3xl border border-border bg-white p-8 sm:p-10 text-center">
            <CheckCircle2 size={52} className="mx-auto text-green-500 mb-4" />
            <h1 className="font-display text-3xl font-bold text-foreground">
              Thank you for your order
            </h1>
            <p className="mt-4 text-muted-foreground leading-7">
              Your order <span className="font-semibold text-primary">{orderInfo.orderCode}</span>{' '}
              from Lapshield is confirmed and currently being processed.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div className="rounded-2xl bg-muted/40 p-4">
                <p className="text-muted-foreground">Subtotal</p>
                <p className="mt-1 font-semibold text-foreground">
                  ₹{Number(orderInfo.subtotal ?? subtotal).toFixed(2)}
                </p>
              </div>
              <div className="rounded-2xl bg-muted/40 p-4">
                <p className="text-muted-foreground">Shipping</p>
                <p className="mt-1 font-semibold text-foreground">
                  ₹{Number(orderInfo.shippingCost ?? shippingCost).toFixed(2)}
                </p>
              </div>
              <div className="rounded-2xl bg-muted/40 p-4">
                <p className="text-muted-foreground">Total</p>
                <p className="mt-1 font-semibold text-foreground">
                  ₹{Number(orderInfo.total ?? total).toFixed(2)}
                </p>
              </div>
            </div>
            <div className="mt-6 rounded-2xl border border-border bg-muted/30 p-5 text-left text-sm text-muted-foreground leading-7 space-y-2">
              <p className="font-semibold text-foreground">Payment method: UPI / PhonePe / GPay</p>
              <p>
                Pay{' '}
                <strong className="text-foreground">
                  ₹{Number(orderInfo.total ?? total).toFixed(2)}
                </strong>{' '}
                to{' '}
                <strong className="text-foreground">
                  {orderInfo.payment?.payee_name || 'Lapshield Techy'}
                </strong>{' '}
                (UPI:{' '}
                <strong className="text-foreground">
                  {orderInfo.payment?.upi_id || '8185047354@ybl'}
                </strong>{' '}
                / PhonePe &amp; GPay:{' '}
                <strong className="text-foreground">
                  {orderInfo.payment?.phonepe_number || '8185047354'}
                </strong>
                ).
              </p>
              <p>
                Enter <strong className="text-primary">{orderInfo.orderCode}</strong> as the payment
                note and share the screenshot on WhatsApp.
              </p>
              {orderInfo.payment?.upi_link && (
                <a
                  href={orderInfo.payment.upi_link}
                  className="inline-flex items-center rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90"
                >
                  Pay ₹{Number(orderInfo.total ?? total).toFixed(2)} via UPI App
                </a>
              )}
              <p className="text-xs pt-1">
                {orderInfo.emailSent
                  ? `A confirmation email has been sent to ${form.email}.`
                  : `Payment instructions have been queued for ${form.email}.`}
              </p>
            </div>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <a
                href={buildWhatsAppUrl(
                  `Hi Lapshield! I just placed order ${orderInfo.orderCode} (₹${Number(orderInfo.total || 0).toFixed(2)}). Sharing PhonePe/GPay payment screenshot.`,
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center rounded-full bg-green-600 px-6 py-3 text-sm font-semibold text-white hover:bg-green-700"
              >
                Share screenshot on WhatsApp
              </a>
              <Link
                href="/products"
                className="inline-flex items-center rounded-full border border-border px-6 py-3 text-sm font-semibold text-foreground hover:border-primary/40 hover:text-primary"
              >
                Continue shopping
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="pt-[calc(var(--header-h)+2rem)] pb-20 container-wide text-center">
        <h1 className="font-display text-3xl font-bold text-foreground">Your bag is empty</h1>
        <p className="mt-3 text-muted-foreground">
          Add a Lapshield screen guard to proceed to checkout.
        </p>
        <Link
          href="/products"
          className="inline-flex mt-6 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white"
        >
          Browse products
        </Link>
      </div>
    );
  }

  return (
    <div className="pt-[calc(var(--header-h)+1.5rem)] pb-20">
      <div className="container-wide">
        <Link
          href="/products"
          className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline mb-8"
        >
          <ArrowLeft size={16} /> Return to store
        </Link>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-foreground mb-8">
          Checkout
        </h1>

        <div className="grid lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)] gap-8 items-start">
          <form
            onSubmit={handlePlaceOrder}
            className="rounded-2xl border border-border bg-white p-6 sm:p-8 space-y-6"
          >
            <div>
              <h2 className="font-display text-lg font-semibold text-foreground mb-4">Contact</h2>
              <input
                type="email"
                required
                placeholder="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-input px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
              />
            </div>

            <div>
              <h2 className="font-display text-lg font-semibold text-foreground mb-4">Delivery</h2>
              <div className="grid gap-4">
                <input
                  required
                  placeholder="Full name"
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  className="w-full rounded-xl border border-input px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                />
                <div className="grid sm:grid-cols-2 gap-4">
                  <select
                    value={form.country}
                    onChange={(e) => setForm({ ...form, country: e.target.value })}
                    className="w-full rounded-xl border border-input px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                  >
                    <option value="India">India</option>
                  </select>
                  <select
                    required
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    className="w-full rounded-xl border border-input px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                  >
                    <option value="">Select state</option>
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  required
                  placeholder="Address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-xl border border-input px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                />
                <div className="grid sm:grid-cols-2 gap-4">
                  <input
                    placeholder="City"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full rounded-xl border border-input px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                  />
                  <input
                    placeholder="Postal code"
                    value={form.postalCode}
                    onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                    className="w-full rounded-xl border border-input px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                  />
                </div>
                <div className="grid sm:grid-cols-[96px_1fr] gap-3">
                  <input
                    readOnly
                    value="🇮🇳 +91"
                    aria-label="Country code"
                    className="w-full rounded-xl border border-input bg-muted/40 px-3 py-3 text-sm text-center text-muted-foreground"
                  />
                  <input
                    required
                    placeholder="Phone number"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-xl border border-input px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                  />
                </div>
              </div>
            </div>

            <div>
              <h2 className="font-display text-lg font-semibold text-foreground mb-3">
                Shipping method
              </h2>
              <div
                className={`rounded-xl border px-4 py-3.5 text-sm flex items-center justify-between ${form.state ? 'border-primary/40 bg-accent/30 text-foreground' : 'border-border bg-muted/30 text-muted-foreground'}`}
              >
                {form.state ? (
                  <>
                    <span className="font-medium">{shippingMethod}</span>
                    <span className="font-semibold text-primary">₹{shippingCost.toFixed(2)}</span>
                  </>
                ) : (
                  <span className="w-full text-center text-xs">
                    Enter delivery details to view shipping options
                  </span>
                )}
              </div>
            </div>

            <div>
              <h2 className="font-display text-lg font-semibold text-foreground mb-3">Payment</h2>
              <div className="rounded-xl border border-primary/30 overflow-hidden bg-muted/20">
                <div className="px-4 py-3 bg-accent/60 border-b border-border text-sm font-semibold text-foreground">
                  PhonePe / GPay
                </div>
                <div className="p-4 text-xs leading-6 text-muted-foreground space-y-1.5">
                  <p>
                    You can pay via PhonePe / GPay on{' '}
                    <strong className="text-primary">8185047354</strong> and share screenshot of
                    your order.
                  </p>
                  <p>
                    You will get a copy of these instructions to your email after placing an order.
                  </p>
                </div>
              </div>

              <label className="mt-4 flex items-start gap-3 text-sm text-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.billingSameAsDelivery}
                  onChange={(e) => setForm({ ...form, billingSameAsDelivery: e.target.checked })}
                  className="mt-1 h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
                <span>
                  Billing address is the same as delivery
                  {form.billingSameAsDelivery && (
                    <span className="block text-xs text-muted-foreground">{form.country}</span>
                  )}
                </span>
              </label>

              {!form.billingSameAsDelivery && (
                <div className="mt-4 grid gap-3 rounded-xl border border-border bg-muted/20 p-4">
                  <h3 className="text-sm font-semibold text-foreground">Billing address</h3>
                  <input
                    required
                    placeholder="Full name"
                    value={form.billingName}
                    onChange={(e) => setForm({ ...form, billingName: e.target.value })}
                    className="w-full rounded-xl border border-input bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                  />
                  <select
                    aria-label="Billing country"
                    value={form.billingCountry}
                    onChange={(e) => setForm({ ...form, billingCountry: e.target.value })}
                    className="w-full rounded-xl border border-input bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                  >
                    <option value="India">India</option>
                  </select>
                  <input
                    required
                    placeholder="Address"
                    value={form.billingAddress}
                    onChange={(e) => setForm({ ...form, billingAddress: e.target.value })}
                    className="w-full rounded-xl border border-input bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                  />
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      required
                      placeholder="City"
                      value={form.billingCity}
                      onChange={(e) => setForm({ ...form, billingCity: e.target.value })}
                      className="w-full rounded-xl border border-input bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                    />
                    <input
                      required
                      placeholder="Postal code"
                      value={form.billingPostalCode}
                      onChange={(e) => setForm({ ...form, billingPostalCode: e.target.value })}
                      className="w-full rounded-xl border border-input bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                    />
                  </div>
                </div>
              )}
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            {apiFailed && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 space-y-3">
                <p className="font-semibold">We couldn&apos;t place the order online right now.</p>
                <p className="text-xs text-amber-800">
                  Send your order directly on WhatsApp or try submitting again.
                </p>
                <div className="flex flex-wrap gap-3">
                  <a
                    href={whatsappFallbackUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-green-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-green-700"
                  >
                    <MessageCircle size={14} /> Send Order on WhatsApp
                  </a>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Placing order...' : apiFailed ? 'Retry online order' : 'Place order'}
            </button>
          </form>

          <div className="rounded-2xl border border-border bg-muted/20 p-6 sm:p-8">
            <h2 className="font-display text-lg font-semibold text-foreground mb-5">
              Order summary
            </h2>
            <div className="space-y-4">
              {items.map((item) => (
                <div key={item.id} className="flex gap-4">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-white border border-border flex items-center justify-center">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="absolute inset-0 h-full w-full object-contain p-1"
                        loading="lazy"
                      />
                    ) : (
                      <span className="text-[10px] font-bold text-primary">LS</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground line-clamp-2">{item.name}</p>
                    <p className="text-sm text-muted-foreground">₹{item.price.toFixed(2)}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, -1)}
                        className="p-1 rounded border border-border hover:text-primary"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="text-xs w-5 text-center">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, 1)}
                        className="p-1 rounded border border-border hover:text-primary"
                      >
                        <Plus size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        className="ml-auto p-1 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-foreground">
                    ₹{(item.price * item.qty).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setShowDiscount((s) => !s)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                <Tag size={13} /> Add discount code
              </button>
              {showDiscount && (
                <input
                  placeholder="Enter discount code"
                  value={form.discountCode}
                  onChange={(e) => setForm({ ...form, discountCode: e.target.value })}
                  className="mt-2.5 w-full rounded-xl border border-input bg-white px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                />
              )}
            </div>
            <div className="mt-4 border-t border-border pt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="text-foreground">₹{subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Shipping</span>
                <span className="text-foreground">
                  {form.state ? `₹${shippingCost.toFixed(2)}` : 'Select state'}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-base pt-2 border-t border-border">
                <span>Total</span>
                <span>₹{total.toFixed(2)}</span>
              </div>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Need help? Call / WhatsApp {BRAND.phoneDisplay}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
