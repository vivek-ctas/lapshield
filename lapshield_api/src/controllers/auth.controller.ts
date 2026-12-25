import httpStatus from 'http-status';
import type { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync.js';
import * as authService from '../services/auth.service.js';

export const sendOtp = catchAsync(async (req: Request, res: Response) => {
  const result = await authService.sendOtp(req.body.email);
  res.status(result.status).json(result);
});

export const verifyOtp = catchAsync(async (req: Request, res: Response) => {
  const { email, otp, challengeId } = req.body;
  const result = await authService.verifyOtpAndLogin(email, otp, challengeId);
  res.status(result.status).json(result);
});

export const refreshTokens = catchAsync(async (req: Request, res: Response) => {
  const result = await authService.refreshAuth(req.body.refresh_token);
  res.status(result.status).json(result);
});

export const logout = catchAsync(async (req: Request, res: Response) => {
  const result = await authService.logout(req.body.refresh_token);
  res.status(result.status).json(result);
});

export const getMe = catchAsync(async (req: Request, res: Response) => {
  res.status(httpStatus.OK).json({
    status: httpStatus.OK,
    message: 'User profile fetched successfully.',
    data: { user: req.user },
  });
});

export const updateMe = catchAsync(async (req: Request, res: Response) => {
  // Minimal self-update: allow only safe fields.
  const user = req.user as any;
  const allowed = ['name', 'contact_number', 'avatar'] as const;
  for (const key of allowed) {
    if (req.body[key] !== undefined) user[key] = req.body[key];
  }
  await user.save();
  res.status(httpStatus.OK).json({
    status: httpStatus.OK,
    message: 'Profile updated successfully.',
    data: { user },
  });
});
