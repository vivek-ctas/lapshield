import { Router, type Request, type Response } from 'express';
import Joi from 'joi';
import { auth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { catchAsync } from '../utils/catchAsync.js';
import * as categoryService from '../services/category.service.js';

const router = Router();

const ruleSchema = Joi.object().keys({
  device_type: Joi.string().valid('laptop', 'tablet', 'mobile').allow(null, ''),
  brand: Joi.string().trim().allow(null, ''),
  privacy: Joi.boolean().allow(null),
  other: Joi.boolean(),
});

const createValidation = {
  body: Joi.object().keys({
    name: Joi.string().trim().min(1).max(120).required(),
    slug: Joi.string().trim().lowercase().pattern(/^[a-z0-9-]+$/).max(140),
    parent_id: Joi.string().allow(null, ''),
    description: Joi.string().trim().allow('').max(500),
    image: Joi.string().trim().allow('').max(500),
    sort_order: Joi.number().integer().min(0),
    status: Joi.number().valid(0, 1),
    rule: ruleSchema,
  }),
};

const updateValidation = {
  body: Joi.object()
    .keys({
      name: Joi.string().trim().min(1).max(120),
      slug: Joi.string().trim().lowercase().pattern(/^[a-z0-9-]+$/).max(140),
      parent_id: Joi.string().allow(null, ''),
      description: Joi.string().trim().allow('').max(500),
      image: Joi.string().trim().allow('').max(500),
      sort_order: Joi.number().integer().min(0),
      status: Joi.number().valid(0, 1),
      rule: ruleSchema,
    })
    .min(1),
};

const listValidation = {
  query: Joi.object().keys({
    q: Joi.string().trim().allow(''),
    status: Joi.string().valid('0', '1'),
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
    const result = await categoryService.listCategories({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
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
    const result = await categoryService.createCategory(req.body);
    res.status(result.status).json(result);
  }),
);

router.post(
  '/reorder',
  auth('manageProducts'),
  validate({
    body: Joi.object().keys({
      ordered_ids: Joi.array().items(Joi.string().length(24)).min(1).required(),
    }),
  }),
  catchAsync(async (req: Request, res: Response) => {
    const result = await categoryService.reorderCategories(req.body.ordered_ids);
    res.status(result.status).json(result);
  }),
);

router.post(
  '/recompute',
  auth('manageProducts'),
  catchAsync(async (_req: Request, res: Response) => {
    const result = await categoryService.recomputeCategories();
    res.status(result.status).json(result);
  }),
);

router.patch(
  '/:categoryId',
  auth('manageProducts'),
  validate(updateValidation),
  catchAsync(async (req: Request, res: Response) => {
    const result = await categoryService.updateCategory(
      req.params.categoryId as string,
      req.body,
    );
    res.status(result.status).json(result);
  }),
);

router.delete(
  '/:categoryId',
  auth('manageProducts'),
  catchAsync(async (req: Request, res: Response) => {
    const result = await categoryService.deleteCategory(req.params.categoryId as string);
    res.status(result.status).json(result);
  }),
);

export const categoryRouter = router;
