import type { IOrder } from '../models/order.model.js';

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderItemsRows(order: IOrder): string {
  return order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;">${escapeHtml(item.name)} × ${item.quantity}</td>
        <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;text-align:right;">₹${Number(item.line_total).toFixed(2)}</td>
      </tr>`,
    )
    .join('');
}

export function renderOrderConfirmationEmail(
  order: IOrder,
  paymentInfo: {
    upi_id: string;
    payee_name: string;
    gpay_number: string;
    phonepe_number: string;
    instruction_text: string;
  },
): string {
  const upiLink = `upi://pay?pa=${encodeURIComponent(paymentInfo.upi_id)}&pn=${encodeURIComponent(paymentInfo.payee_name)}&am=${order.total.toFixed(2)}&tn=${encodeURIComponent(order.order_code)}&cu=INR`;

  return `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#111827;line-height:1.6;">
    <h2 style="color:#0f52ba;">Order Confirmed: ${escapeHtml(order.order_code)}</h2>
    <p>Hi ${escapeHtml(order.customer.name)},</p>
    <p>Thank you for your order with <strong>Lapshield</strong>. Your order is currently <strong>Pending Payment</strong>.</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">
      ${renderItemsRows(order)}
      <tr>
        <td style="padding:8px 0;">Subtotal</td>
        <td style="padding:8px 0;text-align:right;">₹${order.subtotal.toFixed(2)}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;">Shipping</td>
        <td style="padding:8px 0;text-align:right;">₹${order.shipping_fee.toFixed(2)}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;font-weight:bold;font-size:16px;">Total</td>
        <td style="padding:10px 0;font-weight:bold;font-size:16px;text-align:right;color:#0f52ba;">₹${order.total.toFixed(2)}</td>
      </tr>
    </table>
    <div style="background:#f3f4f6;border-radius:8px;padding:16px;margin:16px 0;font-size:14px;">
      <p style="margin:0 0 8px;"><strong>UPI Payment Instructions</strong></p>
      <p style="margin:0 0 6px;">Payee: <strong>${escapeHtml(paymentInfo.payee_name)}</strong></p>
      <p style="margin:0 0 6px;">UPI ID: <strong>${escapeHtml(paymentInfo.upi_id)}</strong></p>
      <p style="margin:0 0 6px;">PhonePe / GPay: <strong>${escapeHtml(paymentInfo.phonepe_number)}</strong></p>
      <p style="margin:0 0 10px;">Important: Enter <strong>${escapeHtml(order.order_code)}</strong> as the payment note.</p>
      <a href="${escapeHtml(upiLink)}" style="display:inline-block;background:#0f52ba;color:#ffffff;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:bold;">Pay ₹${order.total.toFixed(2)} via UPI</a>
    </div>
    <p style="font-size:12px;color:#6b7280;">Delivery Address: ${escapeHtml(order.shipping_address.line1)}, ${escapeHtml(order.shipping_address.city)}, ${escapeHtml(order.shipping_address.state)} ${escapeHtml(order.shipping_address.pincode)}</p>
  </div>`;
}

export function renderAdminOrderAlertEmail(order: IOrder, panelUrl: string): string {
  return `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#111827;line-height:1.6;">
    <h2 style="color:#0f52ba;">New Order: ${escapeHtml(order.order_code)}</h2>
    <p><strong>Customer:</strong> ${escapeHtml(order.customer.name)} (${escapeHtml(order.customer.phone)}, ${escapeHtml(order.customer.email)})</p>
    <p><strong>Total:</strong> ₹${order.total.toFixed(2)} (${order.items.reduce((s, i) => s + i.quantity, 0)} units)</p>
    <table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:14px;">
      ${renderItemsRows(order)}
    </table>
    <p><a href="${escapeHtml(panelUrl)}" style="display:inline-block;background:#0f52ba;color:#ffffff;padding:10px 16px;border-radius:6px;text-decoration:none;">Open in Admin Panel</a></p>
  </div>`;
}

export function renderPaymentVerifiedEmail(order: IOrder): string {
  return `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#111827;line-height:1.6;">
    <h2 style="color:#059669;">Payment Verified: ${escapeHtml(order.order_code)}</h2>
    <p>Hi ${escapeHtml(order.customer.name)},</p>
    <p>We have verified your payment of <strong>₹${Number(order.payment?.paid_amount ?? order.total).toFixed(2)}</strong>${order.payment?.utr ? ` (UTR: <strong>${escapeHtml(order.payment.utr)}</strong>)` : ''}.</p>
    <p>Your Lapshield order is now being prepared for dispatch.</p>
  </div>`;
}

export function renderOrderShippedEmail(order: IOrder): string {
  return `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#111827;line-height:1.6;">
    <h2 style="color:#0f52ba;">Order Shipped: ${escapeHtml(order.order_code)}</h2>
    <p>Hi ${escapeHtml(order.customer.name)},</p>
    <p>Your Lapshield order has been shipped!</p>
    ${order.tracking?.courier ? `<p><strong>Courier:</strong> ${escapeHtml(order.tracking.courier)}</p>` : ''}
    ${order.tracking?.tracking_number ? `<p><strong>Tracking Number:</strong> ${escapeHtml(order.tracking.tracking_number)}</p>` : ''}
    ${order.tracking?.tracking_url ? `<p><a href="${escapeHtml(order.tracking.tracking_url)}" style="color:#0f52ba;">Track your shipment</a></p>` : ''}
  </div>`;
}
