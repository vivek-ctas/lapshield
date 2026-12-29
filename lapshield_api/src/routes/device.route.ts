import { Router, type Request, type Response } from 'express';
import Joi from 'joi';
import { auth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { catchAsync } from '../utils/catchAsync.js';
import { ASPECT_RATIOS, DEVICE_TYPES } from '../config/catalog-constants.js';
import * as deviceService from '../services/device.service.js';

const router = Router();

const createValidation = {
  body: Joi.object().keys({
    brand: Joi.string().trim().required().max(80),
    device_name: Joi.string().trim().required().max(120),
    series: Joi.string().trim().allow('').max(80),
    model_number: Joi.string().trim().required().max(40),
    model_years: Joi.array().items(Joi.number().integer().min(1990).max(2100)).max(20),
    screen_size: Joi.number().min(1).max(40).required(),
    screen_resolution: Joi.string().trim().allow('').max(60),
    aspect_ratio: Joi.string().valid(...ASPECT_RATIOS, '').allow(null, ''),
    device_type: Joi.string().valid(...DEVICE_TYPES).default('laptop'),
    compatible_product_ids: Joi.array().items(Joi.string().trim()).max(100),
    status: Joi.number().valid(0, 1),
  }),
};

const updateValidation = {
  body: Joi.object()
    .keys({
      brand: Joi.string().trim().max(80),
      device_name: Joi.string().trim().max(120),
      series: Joi.string().trim().allow('').max(80),
      model_number: Joi.string().trim().max(40),
      model_years: Joi.array().items(Joi.number().integer().min(1990).max(2100)).max(20),
      screen_size: Joi.number().min(1).max(40),
      screen_resolution: Joi.string().trim().allow('').max(60),
      aspect_ratio: Joi.string().valid(...ASPECT_RATIOS, '').allow(null, ''),
      device_type: Joi.string().valid(...DEVICE_TYPES),
      compatible_product_ids: Joi.array().items(Joi.string().trim()).max(100),
      status: Joi.number().valid(0, 1),
    })
    .min(1),
};

const listValidation = {
  query: Joi.object().keys({
    q: Joi.string().trim().allow(''),
    status: Joi.string().valid('0', '1'),
    device_type: Joi.string().valid('laptop', 'tablet', 'mobile'),
    sortBy: Joi.string().trim(),
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
  }),
};

router.get(
  '/',
  auth('manageProducts'),
  validate(listValidation),
  catchAsync(async (req: Request, res: Response) => {
    const result = await deviceService.listDevices({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      device_type: typeof req.query.device_type === 'string' ? req.query.device_type : undefined,
      sortBy: typeof req.query.sortBy === 'string' ? req.query.sortBy : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.status(result.status).json(result);
  }),
);

router.post(
  '/',
  auth('manageProducts'),
  validate(createValidation),
  catchAsync(async (req: Request, res: Response) => {
    const result = await deviceService.createDevice(req.body);
    res.status(result.status).json(result);
  }),
);

router.patch(
  '/:deviceId',
  auth('manageProducts'),
  validate(updateValidation),
  catchAsync(async (req: Request, res: Response) => {
    const result = await deviceService.updateDevice(req.params.deviceId as string, req.body);
    res.status(result.status).json(result);
  }),
);

router.delete(
  '/:deviceId',
  auth('manageProducts'),
  catchAsync(async (req: Request, res: Response) => {
    const result = await deviceService.deleteDevice(req.params.deviceId as string);
    res.status(result.status).json(result);
  }),
);

export const deviceRouter = router;
