import type { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync.js';
import { pick } from '../utils/pick.js';
import * as orderService from '../services/order.service.js';

export const quoteCart = catchAsync(async (req: Request, res: Response) => {
  const quote = await orderService.quoteCart(req.body.items);
  res.status(200).json({ status: 200, message: 'Cart quoted successfully.', data: quote });
});

export const createPublicOrder = catchAsync(async (req: Request, res: Response) => {
  const result = await orderService.createPublicOrder(req.body, {
    ip: req.ip,
    user_agent: req.get('user-agent') || '',
  });
  res.status(result.status).json(result);
});

export const getOrders = catchAsync(async (req: Request, res: Response) => {
  const filter = pick(req.query as Record<string, any>, ['status', 'search', 'from', 'to']);
  const options = pick(req.query as Record<string, any>, ['sortBy', 'limit', 'page']);
  if (options.limit !== undefined) options.limit = Number(options.limit);
  if (options.page !== undefined) options.page = Number(options.page);
  const result = await orderService.queryOrders(filter, options);
  res.status(result.status).json(result);
});

export const getOrder = catchAsync(async (req: Request, res: Response) => {
  const order = await orderService.getOrderById(req.params.orderId as string);
  res.status(200).json({ status: 200, message: 'Order fetched successfully.', data: { order } });
});

export const transitionOrderStatus = catchAsync(async (req: Request, res: Response) => {
  const user = req.user as { id: string; email?: string; name?: string };
  const result = await orderService.transitionOrderStatus(
    req.params.orderId as string,
    req.body,
    user,
  );
  res.status(result.status).json(result);
});

export const updateOrderNote = catchAsync(async (req: Request, res: Response) => {
  const result = await orderService.updateOrderNote(
    req.params.orderId as string,
    req.body.admin_note,
  );
  res.status(result.status).json(result);
});

export const resendOrderEmail = catchAsync(async (req: Request, res: Response) => {
  const result = await orderService.resendOrderEmail(
    req.params.orderId as string,
    req.body.type,
  );
  res.status(result.status).json(result);
});

export const exportOrders = catchAsync(async (req: Request, res: Response) => {
  const filter = pick(req.query as Record<string, any>, ['status']);
  const csv = await orderService.exportOrdersCsv(filter);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="lapshield-orders.csv"');
  res.status(200).send(csv);
});
