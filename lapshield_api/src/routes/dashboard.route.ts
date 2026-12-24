import { Router } from 'express';
import { auth } from '../middlewares/auth.js';
import * as dashboardController from '../controllers/dashboard.controller.js';

const router = Router();

router.get('/summary', auth('viewDashboard'), dashboardController.getSummary);
router.get('/sales-trend', auth('viewDashboard'), dashboardController.getSalesTrend);

export const dashboardRouter = router;
