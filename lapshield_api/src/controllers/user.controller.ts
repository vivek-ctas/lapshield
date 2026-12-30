import type { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync.js';
import { pick } from '../utils/pick.js';
import * as userService from '../services/user.service.js';

export const createUser = catchAsync(async (req: Request, res: Response) => {
  const actorId = String((req.user as any)?._id ?? (req.user as any)?.id ?? '');
  const result = await userService.createUser(req.body, actorId);
  res.status(result.status).json(result);
});

export const getUsers = catchAsync(async (req: Request, res: Response) => {
  const filter = pick(req.query as Record<string, any>, ['role', 'status']);
  if (filter.status !== undefined) filter.status = Number(filter.status);
  const options = pick(req.query as Record<string, any>, [
    'sortBy',
    'limit',
    'page',
    'populate',
    'q',
  ]);
  if (options.limit !== undefined) options.limit = Number(options.limit);
  if (options.page !== undefined) options.page = Number(options.page);
  const result = await userService.queryUsers(filter, options);
  res.status(result.status).json(result);
});

export const getUser = catchAsync(async (req: Request, res: Response) => {
  const user = await userService.getUserById(req.params.userId as string);
  res.status(200).json({ status: 200, message: 'User fetched successfully.', data: { user } });
});

export const updateUser = catchAsync(async (req: Request, res: Response) => {
  const actorId = String((req.user as any)?._id ?? (req.user as any)?.id ?? '');
  const result = await userService.updateUserById(req.params.userId as string, req.body, actorId);
  res.status(result.status).json(result);
});

export const deleteUser = catchAsync(async (req: Request, res: Response) => {
  const actorId = String((req.user as any)?._id ?? (req.user as any)?.id ?? '');
  const result = await userService.deleteUserById(req.params.userId as string, actorId);
  res.status(result.status).json(result);
});
