import type { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync.js';
import * as settingsService from '../services/settings.service.js';

export const getSettings = catchAsync(async (_req: Request, res: Response) => {
  const settings = await settingsService.getSettings();
  res.status(200).json({
    status: 200,
    message: 'Settings fetched successfully.',
    data: { settings },
  });
});

export const updateSettings = catchAsync(async (req: Request, res: Response) => {
  const result = await settingsService.updateSettings(req.body);
  res.status(result.status).json(result);
});
