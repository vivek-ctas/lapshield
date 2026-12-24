import Joi from 'joi';
import { objectId } from './custom.validation.js';

export const createPublicLead = {
  body: Joi.object().keys({
    name: Joi.string().trim().min(2).max(120).required(),
    email: Joi.string().email().trim().lowercase().required(),
    phone: Joi.string().trim().allow('').max(25),
    message: Joi.string().trim().min(3).max(2000).required(),
    source: Joi.string().trim().max(60).default('contact_form'),
    website: Joi.string().allow('').max(0), // honeypot
  }),
};

export const getLeads = {
  query: Joi.object().keys({
    q: Joi.string().allow('').trim().max(100),
    search: Joi.string().allow('').trim().max(100), // backwards-compatible alias for q
    status: Joi.string().valid('all', 'new', 'contacted', 'closed'),
    sortBy: Joi.string().allow('').max(100),
    sortDir: Joi.string().valid('asc', 'desc'),
    limit: Joi.number().integer().min(1).max(200),
    page: Joi.number().integer().min(1),
  }),
};

export const updateLead = {
  params: Joi.object().keys({
    leadId: Joi.string().custom(objectId).required(),
  }),
  body: Joi.object()
    .keys({
      status: Joi.string().valid('new', 'contacted', 'closed'),
      admin_note: Joi.string().trim().allow('').max(1000),
    })
    .min(1),
};

export const deleteLead = {
  params: Joi.object().keys({
    leadId: Joi.string().custom(objectId).required(),
  }),
};
