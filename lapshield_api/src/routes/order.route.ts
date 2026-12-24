import { Router } from 'express';
import { auth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { publicOrderLimiter } from '../middlewares/rateLimiter.js';
import * as orderValidation from '../validations/order.validation.js';
import * as orderController from '../controllers/order.controller.js';

const router = Router();

// Temporary compatibility alias for POST /api/orders (public)
router.post(
  '/',
  publicOrderLimiter,
  validate(orderValidation.createPublicOrder),
  orderController.createPublicOrder,
);

router.get('/', auth('manageOrders'), orderController.getOrders);
router.get('/export', auth('manageOrders'), orderController.exportOrders);
router.get('/:orderId', auth('manageOrders'), orderController.getOrder);

router.patch(
  '/:orderId/status',
  auth('manageOrders'),
  validate(orderValidation.transitionOrderStatus),
  orderController.transitionOrderStatus,
);

router.patch(
  '/:orderId',
  auth('manageOrders'),
  validate(orderValidation.updateOrderNote),
  orderController.updateOrderNote,
);

router.post(
  '/:orderId/resend-email',
  auth('manageOrders'),
  validate(orderValidation.resendOrderEmail),
  orderController.resendOrderEmail,
);

export const orderRouter = router;
