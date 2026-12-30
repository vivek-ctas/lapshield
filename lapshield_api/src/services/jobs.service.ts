import { Order } from '../models/order.model.js';
import { Product } from '../models/product.model.js';
import { logger } from '../config/logger.js';
import { deliverEmail } from './email.service.js';
import * as settingsService from './settings.service.js';
import {
  renderOrderConfirmationEmail,
  renderOrderShippedEmail,
  renderPaymentVerifiedEmail,
} from '../emails/order-email.templates.js';

const MAX_EMAIL_ATTEMPTS = 5;

export async function runEmailRetryCycle() {
  const emailTypes = ['confirmation', 'payment_verified', 'shipped'] as const;
  const settings = await settingsService.getSettings();

  for (const type of emailTypes) {
    // Atomic claim: find one failed email under attempt limit and mark it pending while sending
    const claimed = await Order.findOneAndUpdate(
      {
        [`emails.${type}.status`]: 'failed',
        [`emails.${type}.attempts`]: { $lt: MAX_EMAIL_ATTEMPTS },
      },
      {
        $set: { [`emails.${type}.status`]: 'pending' },
        $inc: { [`emails.${type}.attempts`]: 1 },
      },
      { new: true },
    );

    if (!claimed) continue;

    let subject = '';
    let html = '';
    if (type === 'confirmation') {
      subject = `Lapshield Order ${claimed.order_code} — Payment Instructions`;
      html = renderOrderConfirmationEmail(claimed, settings);
    } else if (type === 'payment_verified') {
      subject = `Payment Verified — Lapshield Order ${claimed.order_code}`;
      html = renderPaymentVerifiedEmail(claimed, settings);
    } else {
      subject = `Order Shipped — Lapshield Order ${claimed.order_code}`;
      html = renderOrderShippedEmail(claimed, settings);
    }

    const res = await deliverEmail(
      claimed.customer.email,
      subject,
      html,
      `Retry ${type} for ${claimed.order_code}`,
    );

    const finalStatus = res.delivered === 'failed' ? 'failed' : 'sent';
    await Order.updateOne(
      { _id: claimed._id },
      {
        $set: {
          [`emails.${type}.status`]: finalStatus,
          [`emails.${type}.last_error`]: finalStatus === 'failed' ? 'Retry failed' : '',
          ...(finalStatus === 'sent' ? { [`emails.${type}.sent_at`]: new Date() } : {}),
        },
      },
    );
  }
}

export async function runUnpaidExpiryCycle() {
  const settings = await settingsService.getSettings();
  const hours = settings.orders?.unpaid_expiry_hours ?? 0;
  if (hours <= 0) return;

  const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
  const expired = await Order.findOneAndUpdate(
    { status: 'pending_payment', created_at: { $lt: cutoff } },
    {
      $set: { status: 'cancelled' },
      $push: {
        status_history: {
          status: 'cancelled',
          at: new Date(),
          by: 'system',
          note: `Auto-cancelled after ${hours}h without payment verification`,
        },
      },
    },
    { new: true },
  );

  if (!expired) return;

  for (const item of expired.items) {
    await Product.updateOne(
      { _id: item.product_id, track_stock: true },
      { $inc: { stock_quantity: item.quantity } },
    );
  }
  logger.info(`[JOBS] Auto-cancelled expired unpaid order ${expired.order_code}`);
}

export function startBackgroundJobs() {
  const interval = setInterval(
    () => {
      void runEmailRetryCycle().catch((err) =>
        logger.error(`[JOBS] email retry error: ${(err as Error).message}`),
      );
      void runUnpaidExpiryCycle().catch((err) =>
        logger.error(`[JOBS] unpaid expiry error: ${(err as Error).message}`),
      );
    },
    5 * 60 * 1000,
  );

  interval.unref();
  return interval;
}
