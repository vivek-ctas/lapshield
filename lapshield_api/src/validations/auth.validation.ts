import Joi from 'joi';

export const sendOtp = {
  body: Joi.object().keys({
    email: Joi.string().required().email(),
  }),
};

export const verifyOtp = {
  body: Joi.object().keys({
    email: Joi.string().required().email(),
    otp: Joi.string().length(6).required(),
    challengeId: Joi.string().trim().max(200),
  }),
};

export const refreshTokens = {
  body: Joi.object().keys({
    refresh_token: Joi.string().required(),
  }),
};

export const logout = {
  body: Joi.object().keys({
    refresh_token: Joi.string().required(),
  }),
};

export const updateMe = {
  body: Joi.object()
    .keys({
      name: Joi.string().trim().min(1).max(100),
      contact_number: Joi.string().trim().max(20).allow('', null),
      avatar: Joi.string().trim().uri().allow('', null),
    })
    .min(1),
};
