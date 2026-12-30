import type { IOrder } from '../models/order.model.js';
import { LAPSHIELD_EMAIL_LOGO_CID } from './email-logo.js';

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface EmailSettingsContext {
  brand?: {
    name?: string;
    email?: string;
    website?: string;
    address?: string;
    phone_display?: string;
  };
  shipping?: {
    method_label?: string;
  };
  payment?: {
    upi_id?: string;
    payee_name?: string;
    gpay_number?: string;
    phonepe_number?: string;
    instruction_text?: string;
  };
}

function resolveEmailImageUrl(url?: string): string {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw) || raw.startsWith('data:') || raw.startsWith('cid:')) {
    return raw;
  }
  const base =
    process.env.PUBLIC_API_ORIGIN ||
    process.env.API_PUBLIC_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    'https://lapshield.onrender.com';
  return `${base.replace(/\/+$/, '')}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function formatEmailOrderDate(dateValue?: Date | string): string {
  const d = dateValue ? new Date(dateValue) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function renderEmailShell(params: {
  title: string;
  body: string;
  brandEmail?: string;
  brandWebsite?: string;
  brandAddress?: string;
}): string {
  const supportEmail = escapeHtml(params.brandEmail || 'lapshieldtechy@gmail.com');
  const website = escapeHtml((params.brandWebsite || 'lapshield.in').replace(/^https?:\/\//i, ''));
  const websiteHref = /^https?:\/\//i.test(params.brandWebsite || '')
    ? String(params.brandWebsite)
    : `https://${params.brandWebsite || 'lapshield.in'}`;
  const address = escapeHtml(params.brandAddress || 'Hyderabad, Telangana, India');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(params.title)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f6f7f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f6f7f9;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;">
            <tr>
              <td style="padding:0 0 20px 0;">
                <img src="cid:${LAPSHIELD_EMAIL_LOGO_CID}" alt="Lapshield" style="height:40px;width:auto;border-radius:6px;display:block;" />
              </td>
            </tr>
            <tr>
              <td>
                ${params.body}
              </td>
            </tr>
            <tr>
              <td style="padding:24px 4px 0 4px;font-size:12px;line-height:1.7;color:#6b7280;">
                If you have any questions, contact us at
                <a href="mailto:${supportEmail}" style="color:#2563eb;text-decoration:underline;">${supportEmail}</a>
                or visit
                <a href="${escapeHtml(websiteHref)}" style="color:#2563eb;text-decoration:underline;">${website}</a>.<br />
                ${address}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function renderSummaryRows(order: IOrder): string {
  return order.items
    .map((item) => {
      const thumb = resolveEmailImageUrl(item.image_url);
      return `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #eef0f3;vertical-align:top;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              ${
                thumb
                  ? `<td width="52" style="vertical-align:top;padding-right:12px;">
                      <img src="${escapeHtml(thumb)}" alt="${escapeHtml(item.name)}" width="44" height="44" style="width:44px;height:44px;object-fit:contain;border:1px solid #e5e7eb;border-radius:6px;background:#ffffff;display:block;" />
                    </td>`
                  : ''
              }
              <td style="vertical-align:top;font-size:13px;line-height:1.45;color:#111827;">
                <div style="font-weight:500;color:#111827;">${escapeHtml(item.name)}</div>
                <div style="color:#6b7280;margin-top:2px;">${item.quantity} &times; &#8377;${Number(item.unit_price).toFixed(2)}</div>
              </td>
              <td style="vertical-align:top;text-align:right;font-size:13px;font-weight:500;color:#111827;white-space:nowrap;padding-left:12px;">
                &#8377;${Number(item.line_total).toFixed(2)}
              </td>
            </tr>
          </table>
        </td>
      </tr>`;
    })
    .join('');
}

export function renderOrderConfirmationEmail(
  order: IOrder,
  settingsOrPayment:
    | EmailSettingsContext
    | {
        upi_id?: string;
        payee_name?: string;
        gpay_number?: string;
        phonepe_number?: string;
        instruction_text?: string;
      },
): string {
  const ctx: EmailSettingsContext =
    'payment' in settingsOrPayment ||
    'brand' in settingsOrPayment ||
    'shipping' in settingsOrPayment
      ? (settingsOrPayment as EmailSettingsContext)
      : { payment: settingsOrPayment as EmailSettingsContext['payment'] };

  const pay = ctx.payment || {};
  const brandName = ctx.brand?.name || pay.payee_name || 'Lapshield Techy';
  const shippingLabel =
    ctx.shipping?.method_label || 'Standard Shipping By Delhivery / Amazon / Shiprocket';
  const phonePeNumber = pay.phonepe_number || pay.gpay_number || '8185047354';
  const upiId = pay.upi_id || '8185047354@ybl';
  const payeeName = pay.payee_name || brandName;
  const totalUnits = order.items.reduce((sum, i) => sum + i.quantity, 0);
  const orderDate = formatEmailOrderDate(order.created_at);
  const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${order.total.toFixed(2)}&tn=${encodeURIComponent(order.order_code)}&cu=INR`;

  const body = `
    <h1 style="margin:0 0 6px 0;font-size:26px;line-height:1.25;font-weight:700;color:#111827;">Your order is confirmed</h1>
    <p style="margin:0 0 14px 0;font-size:13px;color:#6b7280;">Order ${escapeHtml(order.order_code)}${orderDate ? ` | ${escapeHtml(orderDate)}` : ''}</p>
    <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#111827;">
      Your order ${escapeHtml(order.order_code)} from ${escapeHtml(brandName)} is confirmed and currently being processed.
    </p>

    <!-- Payment Info Banner Card -->
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:18px 20px;margin-bottom:16px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr>
          <td width="28" style="vertical-align:top;padding-top:2px;">
            <span style="display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;border-radius:50%;background:#f59e0b;color:#ffffff;font-size:11px;font-weight:700;">i</span>
          </td>
          <td style="font-size:13px;line-height:1.6;color:#111827;">
            <div style="font-weight:700;margin-bottom:6px;">You have selected Phone Pe / Gpay as the payment method.</div>
            <div style="color:#374151;">
              You can pay via PhonePe / GPay on this no.
              <a href="tel:${escapeHtml(phonePeNumber)}" style="color:#2563eb;text-decoration:underline;font-weight:600;">${escapeHtml(phonePeNumber)}</a>
               and share screenshot of your order with code <strong>${escapeHtml(order.order_code)}</strong>.
            </div>
            <div style="margin-top:12px;">
              <a href="${escapeHtml(upiLink)}" style="display:inline-block;background:#2563eb;color:#ffffff;padding:8px 14px;border-radius:8px;text-decoration:none;font-size:12px;font-weight:600;">Pay &#8377;${order.total.toFixed(2)} via UPI</a>
            </div>
          </td>
        </tr>
      </table>
    </div>

    <!-- Order Summary Card -->
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:20px;margin-bottom:16px;">
      <h2 style="margin:0 0 8px 0;font-size:16px;font-weight:700;color:#111827;">Order ${escapeHtml(order.order_code)} summary</h2>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        ${renderSummaryRows(order)}
      </table>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:12px;font-size:13px;color:#374151;">
        <tr>
          <td style="padding:5px 0;">Subtotal (${totalUnits} ${totalUnits === 1 ? 'item' : 'items'})</td>
          <td style="padding:5px 0;text-align:right;color:#111827;">&#8377;${order.subtotal.toFixed(2)}</td>
        </tr>
        <tr>
          <td style="padding:5px 0;">Shipping (${escapeHtml(shippingLabel)})</td>
          <td style="padding:5px 0;text-align:right;color:#111827;">&#8377;${order.shipping_fee.toFixed(2)}</td>
        </tr>
        <tr>
          <td style="padding:10px 0 6px 0;font-weight:700;font-size:14px;color:#111827;border-top:1px solid #eef0f3;">Total</td>
          <td style="padding:10px 0 6px 0;font-weight:700;font-size:14px;text-align:right;color:#111827;border-top:1px solid #eef0f3;">&#8377;${order.total.toFixed(2)}</td>
        </tr>
      </table>
      <div style="margin-top:12px;padding-top:12px;border-top:1px solid #eef0f3;font-size:13px;color:#374151;">
        Payment method: <strong style="color:#111827;">Phone Pe / Gpay</strong>
      </div>
    </div>

    <!-- Customer Information Card -->
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:20px;">
      <h2 style="margin:0 0 12px 0;font-size:16px;font-weight:700;color:#111827;">Customer information</h2>
      <div style="font-size:13px;line-height:1.65;color:#374151;">
        <div style="font-weight:600;color:#111827;">${escapeHtml(order.customer.name)}</div>
        <div>${escapeHtml(order.shipping_address.line1)}${order.shipping_address.line2 ? `, ${escapeHtml(order.shipping_address.line2)}` : ''}</div>
        <div>${escapeHtml(order.shipping_address.pincode)} ${escapeHtml(order.shipping_address.city)}, ${escapeHtml(order.shipping_address.state)}</div>
        <div>${escapeHtml(order.shipping_address.country || 'India')}</div>
        <div style="margin-top:4px;">
          <a href="mailto:${escapeHtml(order.customer.email)}" style="color:#2563eb;text-decoration:underline;">${escapeHtml(order.customer.email)}</a>
        </div>
        <div>
          <a href="tel:${escapeHtml(order.customer.phone)}" style="color:#2563eb;text-decoration:underline;">${escapeHtml(order.customer.phone)}</a>
        </div>
      </div>
      <div style="margin-top:14px;padding-top:12px;border-top:1px solid #eef0f3;font-size:13px;line-height:1.5;color:#374151;">
        <div style="color:#6b7280;font-size:12px;">Shipping method:</div>
        <div style="color:#111827;margin-top:2px;">${escapeHtml(shippingLabel)}</div>
      </div>
    </div>
  `;

  return renderEmailShell({
    title: `Your order ${order.order_code} is confirmed`,
    body,
    brandEmail: ctx.brand?.email,
    brandWebsite: ctx.brand?.website,
    brandAddress: ctx.brand?.address,
  });
}

export function renderAdminOrderAlertEmail(
  order: IOrder,
  panelUrl: string,
  ctx?: EmailSettingsContext,
): string {
  const totalUnits = order.items.reduce((s, i) => s + i.quantity, 0);
  const body = `
    <h1 style="margin:0 0 6px 0;font-size:24px;font-weight:700;color:#111827;">New order received</h1>
    <p style="margin:0 0 18px 0;font-size:13px;color:#6b7280;">Order ${escapeHtml(order.order_code)} &middot; ${totalUnits} unit(s) &middot; &#8377;${order.total.toFixed(2)}</p>
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:20px;margin-bottom:16px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        ${renderSummaryRows(order)}
      </table>
      <div style="margin-top:12px;padding-top:12px;border-top:1px solid #eef0f3;font-size:13px;color:#374151;">
        <div><strong>Customer:</strong> ${escapeHtml(order.customer.name)} (${escapeHtml(order.customer.phone)}, ${escapeHtml(order.customer.email)})</div>
        <div style="margin-top:4px;"><strong>Total:</strong> &#8377;${order.total.toFixed(2)}</div>
        <div style="margin-top:14px;">
          <a href="${escapeHtml(panelUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;padding:10px 16px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:600;">Open in Admin Panel</a>
        </div>
      </div>
    </div>
  `;
  return renderEmailShell({
    title: `New Order ${order.order_code}`,
    body,
    brandEmail: ctx?.brand?.email,
    brandWebsite: ctx?.brand?.website,
    brandAddress: ctx?.brand?.address,
  });
}

export function renderPaymentVerifiedEmail(order: IOrder, ctx?: EmailSettingsContext): string {
  const body = `
    <h1 style="margin:0 0 6px 0;font-size:24px;font-weight:700;color:#111827;">Payment verified</h1>
    <p style="margin:0 0 18px 0;font-size:13px;color:#6b7280;">Order ${escapeHtml(order.order_code)}</p>
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:20px;font-size:14px;line-height:1.65;color:#374151;">
      <p style="margin:0 0 10px 0;">Hi ${escapeHtml(order.customer.name)},</p>
      <p style="margin:0 0 10px 0;">
        We have verified your payment of <strong style="color:#059669;">&#8377;${Number(order.payment?.paid_amount ?? order.total).toFixed(2)}</strong>${order.payment?.utr ? ` (UTR: <strong>${escapeHtml(order.payment.utr)}</strong>)` : ''}.
      </p>
      <p style="margin:0;">Your Lapshield order is now being prepared for dispatch.</p>
    </div>
  `;
  return renderEmailShell({
    title: `Payment Verified — ${order.order_code}`,
    body,
    brandEmail: ctx?.brand?.email,
    brandWebsite: ctx?.brand?.website,
    brandAddress: ctx?.brand?.address,
  });
}

export function renderOrderShippedEmail(order: IOrder, ctx?: EmailSettingsContext): string {
  const body = `
    <h1 style="margin:0 0 6px 0;font-size:24px;font-weight:700;color:#111827;">Your order has shipped</h1>
    <p style="margin:0 0 18px 0;font-size:13px;color:#6b7280;">Order ${escapeHtml(order.order_code)}</p>
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:20px;font-size:14px;line-height:1.65;color:#374151;">
      <p style="margin:0 0 10px 0;">Hi ${escapeHtml(order.customer.name)},</p>
      <p style="margin:0 0 12px 0;">Your Lapshield order is on its way!</p>
      ${order.tracking?.courier ? `<p style="margin:0 0 6px 0;"><strong>Courier:</strong> ${escapeHtml(order.tracking.courier)}</p>` : ''}
      ${order.tracking?.tracking_number ? `<p style="margin:0 0 12px 0;"><strong>Tracking Number:</strong> ${escapeHtml(order.tracking.tracking_number)}</p>` : ''}
      ${
        order.tracking?.tracking_url
          ? `<p style="margin:0;"><a href="${escapeHtml(order.tracking.tracking_url)}" style="display:inline-block;background:#2563eb;color:#ffffff;padding:10px 16px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:600;">Track your shipment</a></p>`
          : ''
      }
    </div>
  `;
  return renderEmailShell({
    title: `Order Shipped — ${order.order_code}`,
    body,
    brandEmail: ctx?.brand?.email,
    brandWebsite: ctx?.brand?.website,
    brandAddress: ctx?.brand?.address,
  });
}
