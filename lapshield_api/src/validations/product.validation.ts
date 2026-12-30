import Joi from 'joi';
import { ASPECT_RATIOS, DEVICE_TYPES, FINISH_TYPES } from '../config/catalog-constants.js';

const imageSchema = Joi.object().keys({
  _id: Joi.any().strip(),
  id: Joi.any().strip(),
  url: Joi.string().uri({ allowRelative: true }).required(),
  alt: Joi.string().trim().allow(''),
});

const specSchema = Joi.object().keys({
  _id: Joi.any().strip(),
  id: Joi.any().strip(),
  label: Joi.string().trim().required(),
  value: Joi.string().trim().required(),
});

export const createProduct = {
  body: Joi.object().keys({
    name: Joi.string().trim().min(2).max(200).required(),
    slug: Joi.string()
      .trim()
      .lowercase()
      .pattern(/^[a-z0-9-]+$/)
      .max(200),
    subtitle: Joi.string().trim().allow('').max(300),
    ribbon: Joi.string().trim().allow('').max(80),
    short_description: Joi.string().trim().allow('').max(500),
    description: Joi.string().trim().allow('').max(5000),
    full_html: Joi.string().allow('').max(20000),
    price: Joi.number().min(0).max(1000000).required(),
    compare_at_price: Joi.number().min(0).max(1000000).allow(null),
    size: Joi.string().trim().max(40).default('14.2'),
    screen_size: Joi.number().min(1).max(40).allow(null),
    product_type: Joi.string().trim().max(60).default('PRIVACY'),
    device_type: Joi.string()
      .valid(...DEVICE_TYPES)
      .default('laptop'),
    brand_id: Joi.string().allow(null, ''),
    brand: Joi.string().trim().allow('').max(80),
    device_name: Joi.string().trim().allow('').max(120),
    series: Joi.string().trim().allow('').max(80),
    model_numbers: Joi.array().items(Joi.string().trim().max(40)).max(50).default([]),
    model_years: Joi.array().items(Joi.number().integer().min(1990).max(2100)).max(20).default([]),
    aspect_ratio: Joi.string()
      .valid(...ASPECT_RATIOS, '')
      .allow(null, ''),
    finish: Joi.string()
      .valid(...FINISH_TYPES, '')
      .allow(null, ''),
    search_keywords: Joi.array().items(Joi.string().trim().max(80)).max(40).default([]),
    category_overrides: Joi.array().items(Joi.string().trim()).max(20).default([]),
    compatible_device_ids: Joi.array().items(Joi.string().trim()).max(200),
    images: Joi.array().items(imageSchema).max(12).default([]),
    features: Joi.array().items(Joi.string().trim()).max(30).default([]),
    specs: Joi.array().items(specSchema).max(30).default([]),
    tags: Joi.array().items(Joi.string().trim()).max(20).default([]),
    is_available: Joi.boolean().default(true),
    track_stock: Joi.boolean().default(false),
    stock_quantity: Joi.number().integer().min(0).allow(null),
    status: Joi.number().valid(0, 1).default(1),
    meta_title: Joi.string().trim().allow('').max(200),
    meta_description: Joi.string().trim().allow('').max(400),
  }),
};

export const updateProduct = {
  params: Joi.object().keys({
    productId: Joi.string().required(),
  }),
  body: Joi.object()
    .keys({
      name: Joi.string().trim().min(2).max(200),
      slug: Joi.string()
        .trim()
        .lowercase()
        .pattern(/^[a-z0-9-]+$/)
        .max(200),
      subtitle: Joi.string().trim().allow('').max(300),
      ribbon: Joi.string().trim().allow('').max(80),
      short_description: Joi.string().trim().allow('').max(500),
      description: Joi.string().trim().allow('').max(5000),
      full_html: Joi.string().allow('').max(20000),
      price: Joi.number().min(0).max(1000000),
      compare_at_price: Joi.number().min(0).max(1000000).allow(null),
      size: Joi.string().trim().max(40),
      screen_size: Joi.number().min(1).max(40).allow(null),
      product_type: Joi.string().trim().max(60),
      device_type: Joi.string().valid(...DEVICE_TYPES),
      brand_id: Joi.string().allow(null, ''),
      brand: Joi.string().trim().allow('').max(80),
      device_name: Joi.string().trim().allow('').max(120),
      series: Joi.string().trim().allow('').max(80),
      model_numbers: Joi.array().items(Joi.string().trim().max(40)).max(50),
      model_years: Joi.array().items(Joi.number().integer().min(1990).max(2100)).max(20),
      aspect_ratio: Joi.string()
        .valid(...ASPECT_RATIOS, '')
        .allow(null, ''),
      finish: Joi.string()
        .valid(...FINISH_TYPES, '')
        .allow(null, ''),
      search_keywords: Joi.array().items(Joi.string().trim().max(80)).max(40),
      category_overrides: Joi.array().items(Joi.string().trim()).max(20),
      compatible_device_ids: Joi.array().items(Joi.string().trim()).max(200),
      images: Joi.array().items(imageSchema).max(12),
      features: Joi.array().items(Joi.string().trim()).max(30),
      specs: Joi.array().items(specSchema).max(30),
      tags: Joi.array().items(Joi.string().trim()).max(20),
      is_available: Joi.boolean(),
      track_stock: Joi.boolean(),
      stock_quantity: Joi.number().integer().min(0).allow(null),
      status: Joi.number().valid(0, 1),
      meta_title: Joi.string().trim().allow('').max(200),
      meta_description: Joi.string().trim().allow('').max(400),
    })
    .min(1),
};

export const updateProductStatus = {
  params: Joi.object().keys({
    productId: Joi.string().required(),
  }),
  body: Joi.object().keys({
    status: Joi.number().valid(0, 1).required(),
  }),
};
