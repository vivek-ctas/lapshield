import { Router, type Request, type Response } from 'express';
import Joi from 'joi';
import { auth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { catchAsync } from '../utils/catchAsync.js';
import * as brandService from '../services/brand.service.js';

const router = Router();

const createValidation = {
  body: Joi.object().keys({
    name: Joi.string().trim().min(1).max(80).required(),
    slug: Joi.string().trim().lowercase().pattern(/^[a-z0-9-]+$/).max(100),
    aliases: Joi.array().items(Joi.string().trim().max(60)).max(30),
    sort_order: Joi.number().integer().min(0),
    status: Joi.number().valid(0, 1),
  }),
};

const updateValidation = {
  body: Joi.object()
    .keys({
      name: Joi.string().trim().min(1).max(80),
      aliases: Joi.array().items(Joi.string().trim().max(60)).max(30),
      sort_order: Joi.number().integer().min(0),
      status: Joi.number().valid(0, 1),
    })
    .min(1),
};

router.get(
  '/',
  auth('manageProducts'),
  catchAsync(async (_req: Request, res: Response) => {
    const result = await brandService.listBrands();
    res.status(result.status).json(result);
  }),
);

router.post(
  '/',
  auth('manageProducts'),
  validate(createValidation),
  catchAsync(async (req: Request, res: Response) => {
    const result = await brandService.createBrand(req.body);
    res.status(result.status).json(result);
  }),
);

router.patch(
  '/:brandId',
  auth('manageProducts'),
  validate(updateValidation),
  catchAsync(async (req: Request, res: Response) => {
    const result = await brandService.updateBrand(req.params.brandId as string, req.body);
    res.status(result.status).json(result);
  }),
);

router.delete(
  '/:brandId',
  auth('manageProducts'),
  catchAsync(async (req: Request, res: Response) => {
    const result = await brandService.deleteBrand(req.params.brandId as string);
    res.status(result.status).json(result);
  }),
);

export const brandRouter = router;
