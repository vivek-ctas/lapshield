import { Router, type Request, type Response } from 'express';
import { auth } from '../middlewares/auth.js';
import { catchAsync } from '../utils/catchAsync.js';
import * as systemLogService from '../services/system-log.service.js';

const router = Router();

router.get(
  '/',
  auth('viewSystemLogs'),
  catchAsync(async (req: Request, res: Response) => {
    const result = await systemLogService.listSystemLogs(req.query);
    res.status(result.status).json(result);
  }),
);

router.get(
  '/stats',
  auth('viewSystemLogs'),
  catchAsync(async (req: Request, res: Response) => {
    const result = await systemLogService.getSystemLogStats(req.query);
    res.status(result.status).json(result);
  }),
);

router.get(
  '/keys',
  auth('viewSystemLogs'),
  catchAsync(async (_req: Request, res: Response) => {
    const result = await systemLogService.getSystemLogKeys();
    res.status(result.status).json(result);
  }),
);

export const systemLogRouter = router;
