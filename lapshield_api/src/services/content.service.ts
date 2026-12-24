import httpStatus from 'http-status';
import Joi from 'joi';
import { ContentSection } from '../models/content-section.model.js';
import { ApiError } from '../utils/ApiError.js';

export const CONTENT_SECTION_KEYS = [
  'home_gallery',
  'pillars',
  'install_steps',
  'reviews',
  'stats',
] as const;

export type ContentSectionKey = (typeof CONTENT_SECTION_KEYS)[number];

const SECTION_ITEM_SCHEMAS: Record<ContentSectionKey, Joi.ArraySchema> = {
  home_gallery: Joi.array().items(
    Joi.object().keys({
      id: Joi.string().trim().required(),
      title: Joi.string().trim().required(),
      image: Joi.string().uri({ allowRelative: true }).required(),
    }),
  ),
  pillars: Joi.array().items(
    Joi.object().keys({
      id: Joi.string().trim().required(),
      title: Joi.string().trim().required(),
      desc: Joi.string().trim().required(),
    }),
  ),
  install_steps: Joi.array().items(
    Joi.object().keys({
      num: Joi.string().trim().required(),
      title: Joi.string().trim().required(),
      desc: Joi.string().trim().required(),
    }),
  ),
  reviews: Joi.array().items(
    Joi.object().keys({
      id: Joi.alternatives().try(Joi.number(), Joi.string()).required(),
      quote: Joi.string().trim().required(),
      author: Joi.string().trim().required(),
      role: Joi.string().trim().required(),
      rating: Joi.number().integer().min(1).max(5).default(5),
    }),
  ),
  stats: Joi.array().items(
    Joi.object().keys({
      value: Joi.string().trim().required(),
      label: Joi.string().trim().required(),
    }),
  ),
};

export const listSections = async () => {
  const sections = await ContentSection.find({}).sort({ key: 1 });
  return {
    status: httpStatus.OK,
    message: 'Content sections fetched successfully.',
    data: { sections },
  };
};

export const getSectionByKey = async (key: string) => {
  const normalized = key.trim().toLowerCase();
  const section = await ContentSection.findOne({ key: normalized });
  if (!section) {
    throw new ApiError(httpStatus.NOT_FOUND, `Content section "${normalized}" not found`);
  }
  return {
    status: httpStatus.OK,
    message: 'Content section fetched successfully.',
    data: { section },
  };
};

export const upsertSection = async (key: string, items: any[]) => {
  const normalized = key.trim().toLowerCase() as ContentSectionKey;
  const schema = SECTION_ITEM_SCHEMAS[normalized];
  if (!schema) {
    throw new ApiError(httpStatus.BAD_REQUEST, `Unknown content section key "${normalized}"`);
  }
  const { error, value } = schema.validate(items, { abortEarly: false, stripUnknown: true });
  if (error) {
    throw new ApiError(httpStatus.BAD_REQUEST, error.details.map((d) => d.message).join(', '));
  }

  const section = await ContentSection.findOneAndUpdate(
    { key: normalized },
    { $set: { key: normalized, items: value } },
    { new: true, upsert: true },
  );

  return {
    status: httpStatus.OK,
    message: 'Content section updated successfully.',
    data: { section },
  };
};
