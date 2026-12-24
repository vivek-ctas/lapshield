import type { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync.js';
import * as dashboardService from '../services/dashboard.service.js';

export const getSummary = catchAsync(async (_req: Request, res: Response) => {
  const result = await dashboardService.getDashboardSummary();
  res.status(result.status).json(result);
});

export const getSalesTrend = catchAsync(async (req: Request, res: Response) => {
  const range = req.query.range === '30d' ? '30d' : '7d';
  const result = await dashboardService.getSalesTrend(range);
  res.status(result.status).json(result);
});
