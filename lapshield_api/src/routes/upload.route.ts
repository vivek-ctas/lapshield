import { Router, type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import httpStatus from 'http-status';
import config from '../config/config.js';
import { auth } from '../middlewares/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { catchAsync } from '../utils/catchAsync.js';
import { roleRights } from '../config/roles.js';

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES },
});

function detectImageExt(buf: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // WEBP: "RIFF" .... "WEBP"
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

const requireUploadRight = (req: Request, _res: Response, next: NextFunction) => {
  const user = req.user as { role?: string } | undefined;
  const rights = user?.role ? roleRights.get(user.role) || [] : [];
  if (
    rights.includes('manageProducts') ||
    rights.includes('manageBlog') ||
    rights.includes('manageContent') ||
    rights.includes('manageSettings')
  ) {
    return next();
  }
  return next(new ApiError(httpStatus.FORBIDDEN, 'Forbidden'));
};

const router = Router();

router.post(
  '/images',
  auth(),
  requireUploadRight,
  upload.single('image'),
  catchAsync(async (req: Request, res: Response) => {
    const file = req.file;
    if (!file) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Image file is required (field name: image)');
    }
    const ext = detectImageExt(file.buffer);
    if (!ext) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'Unsupported image format. Only PNG, JPEG, and WebP are allowed.',
      );
    }

    await fs.mkdir(config.uploadsDir, { recursive: true });
    const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${ext}`;
    const destPath = path.join(config.uploadsDir, filename);
    await fs.writeFile(destPath, file.buffer);

    res.status(httpStatus.CREATED).json({
      status: httpStatus.CREATED,
      message: 'Image uploaded successfully.',
      data: {
        url: `/uploads/${filename}`,
        filename,
        size: file.size,
      },
    });
  }),
);

export const uploadRouter = router;
