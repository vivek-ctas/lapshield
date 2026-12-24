import httpStatus from 'http-status';
import { Lead } from '../models/lead.model.js';
import { ApiError } from '../utils/ApiError.js';
import { deliverEmail } from './email.service.js';
import * as settingsService from './settings.service.js';
import { escapeHtml } from '../emails/order-email.templates.js';
import type { PaginateOptions } from '../models/plugins/paginate.plugin.js';

export const createPublicLead = async (
  body: Record<string, any>,
  meta: { ip?: string; user_agent?: string },
) => {
  const lead = await Lead.create({
    name: String(body.name).trim(),
    email: String(body.email).trim().toLowerCase(),
    phone: body.phone ? String(body.phone).trim() : '',
    message: String(body.message).trim(),
    source: body.source || 'contact_form',
    status: 'new',
    meta,
  });

  const settings = await settingsService.getSettings();
  const adminEmails = settings.notifications?.admin_emails || [];
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;color:#111827;line-height:1.6;">
      <h2 style="color:#0f52ba;">New Lapshield Enquiry</h2>
      <p><strong>Name:</strong> ${escapeHtml(lead.name)}</p>
      <p><strong>Email:</strong> ${escapeHtml(lead.email)}</p>
      ${lead.phone ? `<p><strong>Phone:</strong> ${escapeHtml(lead.phone)}</p>` : ''}
      <p><strong>Message:</strong><br/>${escapeHtml(lead.message).replace(/\n/g, '<br/>')}</p>
    </div>`;

  for (const adminEmail of adminEmails) {
    void deliverEmail(
      adminEmail,
      `New Lapshield Enquiry from ${lead.name}`,
      html,
      `Enquiry from ${lead.name} (${lead.email})`,
    );
  }

  return {
    status: httpStatus.CREATED,
    message: 'Inquiry submitted! We will get back to you soon.',
    data: { lead },
  };
};

const SORTABLE_FIELDS = new Set(['name', 'email', 'created_at', 'updated_at', 'status']);

export const queryLeads = async (filter: Record<string, any>, options: Record<string, any>) => {
  const query: Record<string, any> = {};
  if (filter.status && filter.status !== 'all') query.status = filter.status;

  const q = typeof options.q === 'string' ? options.q.trim() : '';
  if (q) {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    query.$or = [
      { name: regex },
      { email: regex },
      { phone: regex },
      { message: regex },
      { admin_note: regex },
      { source: regex },
    ];
  }

  const paginateOptions: PaginateOptions = { ...options };
  delete (paginateOptions as Record<string, any>).q;

  const [rawField, rawDir] = String(paginateOptions.sortBy || '').split(':');
  const field = rawField && SORTABLE_FIELDS.has(rawField) ? rawField : 'created_at';
  const direction =
    rawDir === 'asc' || rawDir === 'desc'
      ? rawDir
      : options.sortDir === 'asc' || options.sortDir === 'desc'
        ? options.sortDir
        : 'desc';
  delete (paginateOptions as Record<string, any>).sortDir;
  paginateOptions.sortBy = `${field}:${direction}`;

  const result = await Lead.paginate(query, {
    sortBy: 'created_at:desc',
    limit: 20,
    ...paginateOptions,
  });
  return {
    status: httpStatus.OK,
    message: 'Enquiries fetched successfully.',
    data: result,
  };
};

export const updateLeadById = async (leadId: string, body: Record<string, any>) => {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Enquiry not found');
  }
  Object.assign(lead, body);
  await lead.save();
  return {
    status: httpStatus.OK,
    message: 'Enquiry updated successfully.',
    data: { lead },
  };
};

export const deleteLeadById = async (leadId: string) => {
  const lead = await Lead.findByIdAndDelete(leadId);
  if (!lead) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Enquiry not found');
  }
  return {
    status: httpStatus.OK,
    message: 'Enquiry deleted successfully.',
  };
};
