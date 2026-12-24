import type { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync.js';
import { pick } from '../utils/pick.js';
import * as leadService from '../services/lead.service.js';

export const createPublicLead = catchAsync(async (req: Request, res: Response) => {
  const result = await leadService.createPublicLead(req.body, {
    ip: req.ip,
    user_agent: req.get('user-agent') || '',
  });
  res.status(result.status).json(result);
});

export const getLeads = catchAsync(async (req: Request, res: Response) => {
  const filter = pick(req.query as Record<string, any>, ['status']);
  const options: Record<string, any> = pick(req.query as Record<string, any>, [
    'sortBy',
    'sortDir',
    'limit',
    'page',
  ]);
  const q = req.query.q ?? req.query.search;
  if (typeof q === 'string') options.q = q;
  if (options.limit !== undefined) options.limit = Number(options.limit);
  if (options.page !== undefined) options.page = Number(options.page);
  const result = await leadService.queryLeads(filter, options);
  res.status(result.status).json(result);
});

export const updateLead = catchAsync(async (req: Request, res: Response) => {
  const result = await leadService.updateLeadById(req.params.leadId as string, req.body);
  res.status(result.status).json(result);
});

export const deleteLead = catchAsync(async (req: Request, res: Response) => {
  const result = await leadService.deleteLeadById(req.params.leadId as string);
  res.status(result.status).json(result);
});
