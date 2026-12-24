import Joi from 'joi';
import { CONTENT_SECTION_KEYS } from '../services/content.service.js';

export const getSection = {
  params: Joi.object().keys({
    key: Joi.string()
      .valid(...CONTENT_SECTION_KEYS)
      .required(),
  }),
};

export const updateSection = {
  params: Joi.object().keys({
    key: Joi.string()
      .valid(...CONTENT_SECTION_KEYS)
      .required(),
  }),
  body: Joi.object().keys({
    items: Joi.array().required(),
  }),
};
