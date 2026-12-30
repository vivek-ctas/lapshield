import { Router } from 'express';
import { authRouter } from './auth.route.js';
import { userRouter } from './user.route.js';
import { settingsRouter } from './settings.route.js';
import { contentRouter } from './content.route.js';
import { uploadRouter } from './upload.route.js';
import { publicRouter } from './public.route.js';
import { productRouter } from './product.route.js';
import { blogRouter } from './blog.route.js';
import { orderRouter } from './order.route.js';
import { dashboardRouter } from './dashboard.route.js';
import { leadRouter } from './lead.route.js';
import { categoryRouter } from './category.route.js';
import { brandRouter } from './brand.route.js';
import { metaRouter } from './meta.route.js';
import { deviceRouter } from './device.route.js';
import { systemLogRouter } from './system-log.route.js';

export const PUBLIC_PATHS = ['/auth', '/health', '/public'];

const router = Router();

router.use('/auth', authRouter);
router.use('/users', userRouter);
router.use('/settings', settingsRouter);
router.use('/content', contentRouter);
router.use('/uploads', uploadRouter);
router.use('/public', publicRouter);
router.use('/products', productRouter);
router.use('/blog', blogRouter);
router.use('/orders', orderRouter);
router.use('/dashboard', dashboardRouter);
router.use('/leads', leadRouter);
router.use('/categories', categoryRouter);
router.use('/brands', brandRouter);
router.use('/devices', deviceRouter);
router.use('/meta', metaRouter);
router.use('/system-logs', systemLogRouter);

router.get('/health', (_req, res) => {
  res.status(200).json({
    status: 200,
    message: 'Lapshield API is up and running.',
  });
});

export const apiRouter = router;
