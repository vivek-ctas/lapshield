import httpStatus from 'http-status';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import mongoose from 'mongoose';
import moment from 'moment';
import config from '../config/config.js';
import { User, UserSession, Token } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { tokenTypes } from '../config/tokens.js';
import { logger } from '../config/logger.js';
import { createResponse, normalizeEmail } from './common.service.js';
import * as tokenService from './token.service.js';
import * as emailService from './email.service.js';
import { systemLog } from '../utils/system-log.js';
import { OTP_MAX_ATTEMPTS } from '../models/user-session.model.js';

const OTP_EXPIRY_MINUTES = 10;
const OTP_RESEND_COOLDOWN_SECONDS = 60;

const isBypassEnabled = () => config.env !== 'production';

const isBypassEmail = (normalizedEmail: string) =>
  isBypassEnabled() &&
  !!config.auth.bypassEmail &&
  normalizedEmail === normalizeEmail(config.auth.bypassEmail);

const isBypassOtpLogin = (normalizedEmail: string, otp: string) =>
  isBypassEnabled() &&
  !!config.auth.bypassOtp &&
  otp === config.auth.bypassOtp &&
  (!config.auth.bypassEmail || normalizedEmail === normalizeEmail(config.auth.bypassEmail));

export const sendOtp = async (email: string) => {
  const normalizedEmail = normalizeEmail(email);
  const user = await User.findOne({ email: normalizedEmail, status: { $ne: 2 } });
  if (!user) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Email is not registered');
  }
  if (user.status === 0) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Account is inactive');
  }

  // Dev bypass: skip real OTP delivery for a configured bypass email (never removed).
  if (isBypassEmail(normalizedEmail)) {
    logger.info(`[BYPASS] OTP skipped for ${normalizedEmail} (dev bypass email)`);
    return createResponse(httpStatus.OK, 'OTP sent successfully to your registered email.', {
      cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      challengeId: 'bypass',
    });
  }

  const latestSession = await UserSession.findOne({ email: normalizedEmail }).sort({
    createdAt: -1,
  });
  if (latestSession) {
    const elapsedSeconds = moment().diff(moment(latestSession.createdAt), 'seconds');
    const waitSeconds = OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds;
    if (waitSeconds > 0) {
      throw new ApiError(
        httpStatus.TOO_MANY_REQUESTS,
        `Please wait ${Math.ceil(waitSeconds)}s before requesting a new OTP.`,
      );
    }
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const hashOtp = await bcrypt.hash(otp, 8);
  const expiredAt = moment().add(OTP_EXPIRY_MINUTES, 'minutes').toDate();

  await UserSession.deleteMany({ email: normalizedEmail });
  const session = await UserSession.create({
    email: normalizedEmail,
    hash_otp: hashOtp,
    expired_at: expiredAt,
    failed_attempts: 0,
  });

  const { delivered } = await emailService.sendOtpEmail(normalizedEmail, otp);
  if (delivered === 'failed') {
    await UserSession.deleteOne({ _id: session._id });
    throw new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      'Failed to send OTP email. Please try again.',
    );
  }

  return createResponse(httpStatus.OK, 'OTP sent successfully to your registered email.', {
    cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    challengeId: String(session._id),
  });
};

export const verifyOtpAndLogin = async (email: string, otp: string, challengeId?: string) => {
  const normalizedEmail = normalizeEmail(email);

  // Dev bypass: accept fixed OTP for configured bypass email/otp (never removed).
  if (isBypassOtpLogin(normalizedEmail, otp)) {
    logger.info(`[BYPASS] Login via bypass OTP for ${normalizedEmail}`);
  } else {
    if (!challengeId || !String(challengeId).trim()) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'OTP challenge is missing. Please request a new OTP.',
      );
    }

    // Bypass send-otp returns challengeId "bypass" (no DB session). Only the configured
    // bypass OTP can pass above; any other OTP must have a real challenge session.
    if (challengeId === 'bypass') {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid OTP.');
    }

    if (!mongoose.isValidObjectId(challengeId)) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'OTP session is invalid. Please request a new OTP.',
      );
    }

    const session = await UserSession.findOne({ _id: challengeId, email: normalizedEmail });
    if (!session) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'OTP not found. Please request a new OTP.');
    }

    if (moment().isAfter(moment(session.expired_at))) {
      await UserSession.deleteOne({ _id: session._id });
      throw new ApiError(httpStatus.BAD_REQUEST, 'OTP expired. Please request a new OTP.');
    }

    if ((session.failed_attempts || 0) >= OTP_MAX_ATTEMPTS) {
      await UserSession.deleteOne({ _id: session._id });
      throw new ApiError(
        httpStatus.TOO_MANY_REQUESTS,
        'Too many invalid attempts. Please request a new OTP.',
      );
    }

    const isOtpValid = await session.isOtpMatch(otp);
    if (!isOtpValid) {
      const nextAttempts = (session.failed_attempts || 0) + 1;
      if (nextAttempts >= OTP_MAX_ATTEMPTS) {
        await UserSession.deleteOne({ _id: session._id });
        throw new ApiError(
          httpStatus.TOO_MANY_REQUESTS,
          'Too many invalid attempts. Please request a new OTP.',
        );
      }
      session.failed_attempts = nextAttempts;
      await session.save();
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid OTP.');
    }

    await UserSession.deleteOne({ _id: session._id });
  }

  const user = await User.findOne({ email: normalizedEmail, status: { $ne: 2 } });
  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, 'User not found');
  }
  if (user.status === 0) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Account is inactive');
  }

  // Mark email as verified on successful OTP login.
  if (!user.is_email_verified) {
    user.is_email_verified = true;
    await user.save();
  }

  const tokens = await tokenService.generateAuthTokens(user);

  await systemLog({
    operation: 'LOGIN',
    key: 'auth',
    action: 'login',
    data: { email: user.email, method: 'otp' },
    actorId: user._id,
    actorRole: user.role,
    userEmail: user.email,
    userName: user.name,
  });

  return createResponse(httpStatus.OK, 'OTP verified and user logged in successfully.', {
    tokens,
    user,
  });
};

export const refreshAuth = async (refreshToken: string) => {
  const refreshTokenDoc = await tokenService.verifyToken(refreshToken, tokenTypes.REFRESH);
  const user = await User.findById(refreshTokenDoc.user);
  if (!user || user.status !== 1) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'User is not active');
  }

  await Token.deleteOne({ _id: refreshTokenDoc._id });
  const tokens = await tokenService.generateAuthTokens(user);

  return createResponse(httpStatus.OK, 'Tokens refreshed successfully.', { tokens, user });
};

export const logout = async (refreshToken: string) => {
  const refreshTokenDoc = await Token.findOne({
    token: refreshToken,
    type: tokenTypes.REFRESH,
    blacklisted: false,
  });
  if (!refreshTokenDoc) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Not found');
  }
  const user = await User.findById(refreshTokenDoc.user).select('role');
  await refreshTokenDoc.deleteOne();

  await systemLog({
    operation: 'LOGOUT',
    key: 'auth',
    action: 'logout',
    data: { method: 'refresh_token' },
    actorId: refreshTokenDoc.user,
    actorRole: (user as any)?.role ?? null,
  });

  return createResponse(httpStatus.OK, 'Logged out successfully.');
};
