import Joi from 'joi';
import { objectId } from './custom.validation.js';
import { roles } from '../config/roles.js';

export const createUser = {
  body: Joi.object().keys({
    name: Joi.string().required().trim().max(100),
    email: Joi.string().required().email(),
    role: Joi.string().valid(...roles),
    contact_number: Joi.string().trim().max(20).allow('', null),
  }),
};

export const getUsers = {
  query: Joi.object().keys({
    q: Joi.string().allow('').trim().max(100),
    role: Joi.string().valid(...roles),
    status: Joi.number().integer().valid(0, 1, 2),
    sortBy: Joi.string(),
    limit: Joi.number().integer().min(1).max(200),
    page: Joi.number().integer().min(1),
    populate: Joi.string(),
  }),
};

export const getUser = {
  params: Joi.object().keys({
    userId: Joi.string().custom(objectId).required(),
  }),
};

export const updateUser = {
  params: Joi.object().keys({
    userId: Joi.string().custom(objectId).required(),
  }),
  body: Joi.object()
    .keys({
      name: Joi.string().trim().max(100),
      role: Joi.string().valid(...roles),
      status: Joi.number().integer().valid(0, 1, 2),
      contact_number: Joi.string().trim().max(20).allow('', null),
      avatar: Joi.string().trim().uri().allow('', null),
    })
    .min(1),
};

export const deleteUser = {
  params: Joi.object().keys({
    userId: Joi.string().custom(objectId).required(),
  }),
};
