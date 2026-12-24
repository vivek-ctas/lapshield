import type { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync.js';
import * as contentService from '../services/content.service.js';

export const listSections = catchAsync(async (_req: Request, res: Response) => {
  const result = await contentService.listSections();
  res.status(result.status).json(result);
});

export const getSection = catchAsync(async (req: Request, res: Response) => {
  const result = await contentService.getSectionByKey(req.params.key as string);
  res.status(result.status).json(result);
});

export const updateSection = catchAsync(async (req: Request, res: Response) => {
  const result = await contentService.upsertSection(req.params.key as string, req.body.items);
  res.status(result.status).json(result);
});
