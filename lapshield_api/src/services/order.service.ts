import crypto from 'crypto';
import mongoose from 'mongoose';
import httpStatus from 'http-status';
import { Order, type IOrder, type OrderStatus } from '../models/order.model.js';
import { Product } from '../models/product.model.js';
import { getNextSequence } from '../models/counter.model.js';
import { ApiError } from '../utils/ApiError.js';
import { deliverEmail } from './email.service.js';
import * as settingsService from './settings.service.js';
import {
  renderAdminOrderAlertEmail,
  renderOrderConfirmationEmail,
  renderOrderShippedEmail,
  renderPaymentVerifiedEmail,
} from '../emails/order-email.templates.js';
import config from '../config/config.js';
import type { PaginateOptions } from '../models/plugins/paginate.plugin.js';

export function normalizePhoneToE164(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) return cleaned;
  if (/^91[6-9]\d{9}$/.test(cleaned)) return `+${cleaned}`;
  if (/^[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned}`;
  if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`;
  throw new ApiError(httpStatus.BAD_REQUEST, 'Please enter a valid 10-digit Indian phone number');
}

function getIstYYMMDD(): string {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const yy = String(ist.getUTCFullYear()).slice(-2);
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

async function generateOrderCode(): Promise<string> {
  const yymmdd = getIstYYMMDD();
  const seq = await getNextSequence(`order:${yymmdd}`);
  return `LS-${yymmdd}-${String(seq).padStart(4, '0')}`;
}

type RawCartLine = {
  product_id?: string;
  id?: string | number;
  slug?: string;
  quantity?: number;
  qty?: number;
};

export async function quoteCart(rawItems: RawCartLine[]) {
  const settings = await settingsService.getSettings();
  const pricedItems: Array<{
    product_id: mongoose.Types.ObjectId;
    name: string;
    slug: string;
    image_url: string;
    unit_price: number;
    quantity: number;
    line_total: number;
    track_stock: boolean;
  }> = [];

  for (const line of rawItems) {
    const qty = Number(line.quantity ?? line.qty ?? 1);
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'Item quantity must be an integer between 1 and 10',
      );
    }

    const candidateId = line.product_id || (typeof line.id === 'string' ? line.id : undefined);
    let product = null;
    if (candidateId && mongoose.Types.ObjectId.isValid(candidateId)) {
      product = await Product.findOne({ _id: candidateId, status: 1 });
    }
    if (!product && line.slug) {
      product = await Product.findOne({ slug: line.slug, status: 1 });
    }
    if (!product) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        `Product "${line.slug || candidateId || 'unknown'}" is unavailable or no longer published`,
      );
    }
    if (!product.is_available) {
      throw new ApiError(httpStatus.BAD_REQUEST, `"${product.name}" is currently out of stock`);
    }
    if (product.track_stock && (product.stock_quantity ?? 0) < qty) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        `Only ${product.stock_quantity ?? 0} unit(s) left for "${product.name}"`,
      );
    }

    const unit_price = Math.round(Number(product.price));
    pricedItems.push({
      product_id: product._id as mongoose.Types.ObjectId,
      name: product.name,
      slug: product.slug,
      image_url: product.images?.[0]?.url || '',
      unit_price,
      quantity: qty,
      line_total: unit_price * qty,
      track_stock: product.track_stock,
    });
  }

  const totalUnits = pricedItems.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = pricedItems.reduce((sum, i) => sum + i.line_total, 0);
  const minFree = settings.shipping?.free_shipping_min_items ?? 3;
  const baseShippingFee = settings.shipping?.shipping_fee ?? 80;
  const shipping_fee = totalUnits >= minFree ? 0 : baseShippingFee;
  const total = subtotal + shipping_fee;

  return {
    items: pricedItems,
    totalUnits,
    subtotal,
    shipping_fee,
    total,
    shipping_method: settings.shipping?.method_label || 'Standard Shipping',
    free_shipping_min_items: minFree,
  };
}

function buildPublicOrderResponse(order: IOrder, settings: any) {
  const pay = settings.payment || {};
  const upiLink = `upi://pay?pa=${encodeURIComponent(pay.upi_id || '')}&pn=${encodeURIComponent(pay.payee_name || 'Lapshield')}&am=${order.total.toFixed(2)}&tn=${encodeURIComponent(order.order_code)}&cu=INR`;
  return {
    orderCode: order.order_code,
    client_order_id: order.client_order_id,
    subtotal: order.subtotal,
    shippingCost: order.shipping_fee,
    total: order.total,
    shippingMethod: settings.shipping?.method_label || 'Standard Shipping',
    items: order.items,
    payment: {
      upi_id: pay.upi_id,
      payee_name: pay.payee_name,
      gpay_number: pay.gpay_number,
      phonepe_number: pay.phonepe_number,
      instruction_text: pay.instruction_text,
      upi_link: upiLink,
    },
    emailSent: order.emails?.confirmation?.status === 'sent',
  };
}

async function sendOrderEmailAndTrack(
  orderId: string,
  emailType: 'confirmation' | 'payment_verified' | 'shipped',
  to: string,
  subject: string,
  html: string,
  preview: string,
) {
  const res = await deliverEmail(to, subject, html, preview);
  const status = res.delivered === 'failed' ? 'failed' : 'sent';
  await Order.updateOne(
    { _id: orderId },
    {
      $inc: { [`emails.${emailType}.attempts`]: 1 },
      $set: {
        [`emails.${emailType}.status`]: status,
        [`emails.${emailType}.last_error`]:
          res.delivered === 'failed' ? 'SMTP delivery failed' : '',
        ...(status === 'sent' ? { [`emails.${emailType}.sent_at`]: new Date() } : {}),
      },
    },
  );
  return status === 'sent';
}

export const createPublicOrder = async (
  body: Record<string, any>,
  meta: { ip?: string; user_agent?: string },
) => {
  const settings = await settingsService.getSettings();
  const clientOrderId = (body.client_order_id as string | undefined)?.trim() || crypto.randomUUID();

  // Idempotency: return existing order if client_order_id already exists
  const existing = await Order.findOne({ client_order_id: clientOrderId });
  if (existing) {
    return {
      status: httpStatus.OK,
      message: 'Order already recorded.',
      data: buildPublicOrderResponse(existing, settings),
    };
  }

  const phone = normalizePhoneToE164(body.phone);
  const quoted = await quoteCart(body.items);

  // Decrement stock atomically for tracked items
  const decremented: Array<{ productId: mongoose.Types.ObjectId; qty: number }> = [];
  try {
    for (const item of quoted.items) {
      if (item.track_stock) {
        const updated = await Product.findOneAndUpdate(
          { _id: item.product_id, stock_quantity: { $gte: item.quantity } },
          { $inc: { stock_quantity: -item.quantity } },
          { new: true },
        );
        if (!updated) {
          throw new ApiError(httpStatus.BAD_REQUEST, `Insufficient stock for "${item.name}"`);
        }
        decremented.push({ productId: item.product_id, qty: item.quantity });
      }
    }

    const order_code = await generateOrderCode();
    const order = await Order.create({
      order_code,
      client_order_id: clientOrderId,
      customer: {
        name: String(body.customerName).trim(),
        phone,
        email: String(body.email).trim().toLowerCase(),
      },
      shipping_address: {
        line1: String(body.address).trim(),
        line2: body.line2 ? String(body.line2).trim() : '',
        city: String(body.city || '').trim() || String(body.state).trim(),
        state: String(body.state).trim(),
        pincode: String(body.pincode || body.postalCode || '000000').trim(),
        country: String(body.country || 'India').trim(),
        landmark: body.landmark ? String(body.landmark).trim() : '',
      },
      billing_same_as_delivery: body.billingSameAsDelivery !== false,
      billing_address:
        body.billingSameAsDelivery === false && body.billingAddress
          ? {
              full_name: body.billingAddress.fullName || '',
              country: body.billingAddress.country || 'India',
              address: body.billingAddress.address || '',
              city: body.billingAddress.city || '',
              postal_code: body.billingAddress.postalCode || '',
            }
          : undefined,
      items: quoted.items.map(({ track_stock: _ts, ...rest }) => rest),
      subtotal: quoted.subtotal,
      shipping_fee: quoted.shipping_fee,
      total: quoted.total,
      discount_code: body.discountCode ? String(body.discountCode).trim() : undefined,
      customer_note: body.customer_note ? String(body.customer_note).trim() : undefined,
      status: 'pending_payment',
      status_history: [
        { status: 'pending_payment', at: new Date(), by: 'customer', note: 'Order placed' },
      ],
      meta,
    });

    // Fire emails after order is persisted (non-blocking)
    const confirmHtml = renderOrderConfirmationEmail(order, settings);
    void sendOrderEmailAndTrack(
      String(order._id),
      'confirmation',
      order.customer.email,
      `Lapshield Order ${order.order_code} — Payment Instructions`,
      confirmHtml,
      `Order ${order.order_code} (₹${order.total})`,
    );

    const adminEmails = settings.notifications?.admin_emails || [];
    const panelUrl = `${config.clientUrl || 'http://localhost:5174'}/orders`;
    const alertHtml = renderAdminOrderAlertEmail(order, panelUrl, settings);
    for (const adminEmail of adminEmails) {
      void deliverEmail(
        adminEmail,
        `New Lapshield Order ${order.order_code} (₹${order.total})`,
        alertHtml,
        `New order ${order.order_code}`,
      );
    }

    return {
      status: httpStatus.CREATED,
      message: 'Order placed successfully.',
      data: buildPublicOrderResponse(order, settings),
    };
  } catch (err) {
    // Restore any decremented stock if order creation failed
    for (const d of decremented) {
      await Product.updateOne({ _id: d.productId }, { $inc: { stock_quantity: d.qty } });
    }
    throw err;
  }
};

export const queryOrders = async (filter: Record<string, any>, options: PaginateOptions) => {
  const query: Record<string, any> = {};
  if (filter.status && filter.status !== 'all') query.status = filter.status;
  if (filter.search) {
    const regex = new RegExp(String(filter.search).trim(), 'i');
    query.$or = [
      { order_code: regex },
      { 'customer.name': regex },
      { 'customer.phone': regex },
      { 'customer.email': regex },
    ];
  }
  if (filter.from || filter.to) {
    query.created_at = {};
    if (filter.from) query.created_at.$gte = new Date(filter.from);
    if (filter.to) query.created_at.$lte = new Date(filter.to);
  }

  const [result, countsAgg] = await Promise.all([
    Order.paginate(query, { sortBy: 'created_at:desc', limit: 20, ...options }),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const statusCounts: Record<string, number> = {
    pending_payment: 0,
    payment_verified: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };
  for (const row of countsAgg) {
    if (row._id in statusCounts) statusCounts[row._id] = row.count;
  }

  return {
    status: httpStatus.OK,
    message: 'Orders fetched successfully.',
    data: { ...result, statusCounts },
  };
};

export const getOrderById = async (orderId: string) => {
  const order = await Order.findById(orderId);
  if (!order) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Order not found');
  }
  return order;
};

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ['payment_verified', 'cancelled'],
  payment_verified: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const transitionOrderStatus = async (
  orderId: string,
  payload: {
    status: OrderStatus;
    utr?: string;
    paid_amount?: number;
    confirm_mismatch?: boolean;
    courier?: string;
    tracking_number?: string;
    tracking_url?: string;
    note?: string;
  },
  adminUser: { id: string; email?: string; name?: string },
) => {
  const current = await getOrderById(orderId);
  const allowed = ALLOWED_TRANSITIONS[current.status] || [];
  if (!allowed.includes(payload.status)) {
    throw new ApiError(
      httpStatus.CONFLICT,
      `Cannot transition order from "${current.status}" to "${payload.status}"`,
    );
  }

  const updateSet: Record<string, any> = { status: payload.status };
  if (payload.status === 'payment_verified') {
    const paidAmount = payload.paid_amount ?? current.total;
    if (paidAmount !== current.total && !payload.confirm_mismatch) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        `Paid amount (₹${paidAmount}) does not match order total (₹${current.total}). Confirm mismatch to proceed.`,
      );
    }
    updateSet['payment.status'] = 'verified';
    updateSet['payment.paid_amount'] = paidAmount;
    updateSet['payment.utr'] = payload.utr || '';
    updateSet['payment.verified_at'] = new Date();
    updateSet['payment.verified_by'] = adminUser.id;
    updateSet['payment.note'] = payload.note || '';
  }

  if (payload.status === 'shipped') {
    updateSet['tracking.courier'] = payload.courier || '';
    updateSet['tracking.tracking_number'] = payload.tracking_number || '';
    updateSet['tracking.tracking_url'] = payload.tracking_url || '';
  }

  const updated = await Order.findOneAndUpdate(
    { _id: orderId, status: current.status },
    {
      $set: updateSet,
      $push: {
        status_history: {
          status: payload.status,
          at: new Date(),
          by: adminUser.email || adminUser.name || adminUser.id,
          note: payload.note || '',
        },
      },
    },
    { new: true },
  );

  if (!updated) {
    throw new ApiError(httpStatus.CONFLICT, 'Order was modified concurrently. Please refresh.');
  }

  if (payload.status === 'cancelled') {
    for (const item of updated.items) {
      await Product.updateOne(
        { _id: item.product_id, track_stock: true },
        { $inc: { stock_quantity: item.quantity } },
      );
    }
  }

  if (payload.status === 'payment_verified' || payload.status === 'shipped') {
    const settings = await settingsService.getSettings();
    if (payload.status === 'payment_verified') {
      void sendOrderEmailAndTrack(
        String(updated._id),
        'payment_verified',
        updated.customer.email,
        `Payment Verified — Lapshield Order ${updated.order_code}`,
        renderPaymentVerifiedEmail(updated, settings),
        `Payment verified for ${updated.order_code}`,
      );
    } else {
      void sendOrderEmailAndTrack(
        String(updated._id),
        'shipped',
        updated.customer.email,
        `Order Shipped — Lapshield Order ${updated.order_code}`,
        renderOrderShippedEmail(updated, settings),
        `Order ${updated.order_code} shipped`,
      );
    }
  }

  return {
    status: httpStatus.OK,
    message: `Order updated to ${payload.status.replace('_', ' ')}.`,
    data: { order: updated },
  };
};

export const updateOrderNote = async (orderId: string, admin_note: string) => {
  const order = await getOrderById(orderId);
  order.admin_note = admin_note;
  await order.save();
  return {
    status: httpStatus.OK,
    message: 'Admin note saved.',
    data: { order },
  };
};

export const resendOrderEmail = async (
  orderId: string,
  type: 'confirmation' | 'payment_verified' | 'shipped',
) => {
  const order = await getOrderById(orderId);
  const settings = await settingsService.getSettings();
  let subject = '';
  let html = '';

  if (type === 'confirmation') {
    subject = `Lapshield Order ${order.order_code} — Payment Instructions`;
    html = renderOrderConfirmationEmail(order, settings);
  } else if (type === 'payment_verified') {
    subject = `Payment Verified — Lapshield Order ${order.order_code}`;
    html = renderPaymentVerifiedEmail(order, settings);
  } else {
    subject = `Order Shipped — Lapshield Order ${order.order_code}`;
    html = renderOrderShippedEmail(order, settings);
  }

  const sent = await sendOrderEmailAndTrack(
    String(order._id),
    type,
    order.customer.email,
    subject,
    html,
    `${type} email for ${order.order_code}`,
  );
  const refreshed = await getOrderById(orderId);
  return {
    status: httpStatus.OK,
    message: sent ? 'Email resent successfully.' : 'Email queued/logged (check SMTP config).',
    data: { order: refreshed },
  };
};

export const exportOrdersCsv = async (filter: Record<string, any>) => {
  const query: Record<string, any> = {};
  if (filter.status && filter.status !== 'all') query.status = filter.status;
  const orders = await Order.find(query).sort({ created_at: -1 }).limit(1000).lean();

  const header = [
    'Order Code',
    'Date',
    'Customer',
    'Phone',
    'Email',
    'State',
    'Items',
    'Subtotal',
    'Shipping',
    'Total',
    'Status',
    'UTR',
  ];
  const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const rows = orders.map((o: any) =>
    [
      o.order_code,
      new Date(o.created_at).toISOString(),
      o.customer?.name,
      o.customer?.phone,
      o.customer?.email,
      o.shipping_address?.state,
      (o.items || []).map((i: any) => `${i.name} x${i.quantity}`).join('; '),
      o.subtotal,
      o.shipping_fee,
      o.total,
      o.status,
      o.payment?.utr || '',
    ]
      .map(escapeCsv)
      .join(','),
  );

  return [header.join(','), ...rows].join('\n');
};
