import Joi from 'joi';

export const createBlogPost = {
  body: Joi.object().keys({
    title: Joi.string().trim().min(2).max(200).required(),
    slug: Joi.string()
      .trim()
      .lowercase()
      .pattern(/^[a-z0-9-]+$/)
      .max(200),
    excerpt: Joi.string().trim().min(2).max(500).required(),
    cover_image: Joi.string().uri({ allowRelative: true }).required(),
    content: Joi.string().min(1).max(50000).required(),
    author: Joi.string().trim().max(120).default('Lapshield Team'),
    read_time: Joi.string().trim().max(40).default('2 min read'),
    tags: Joi.array().items(Joi.string().trim()).max(20).default([]),
    published_at: Joi.date().iso().allow(null),
    status: Joi.number().valid(0, 1).default(1),
    meta_title: Joi.string().trim().allow('').max(200),
    meta_description: Joi.string().trim().allow('').max(400),
  }),
};

export const updateBlogPost = {
  params: Joi.object().keys({
    postId: Joi.string().required(),
  }),
  body: Joi.object()
    .keys({
      title: Joi.string().trim().min(2).max(200),
      slug: Joi.string()
        .trim()
        .lowercase()
        .pattern(/^[a-z0-9-]+$/)
        .max(200),
      excerpt: Joi.string().trim().min(2).max(500),
      cover_image: Joi.string().uri({ allowRelative: true }),
      content: Joi.string().min(1).max(50000),
      author: Joi.string().trim().max(120),
      read_time: Joi.string().trim().max(40),
      tags: Joi.array().items(Joi.string().trim()).max(20),
      published_at: Joi.date().iso().allow(null),
      status: Joi.number().valid(0, 1),
      meta_title: Joi.string().trim().allow('').max(200),
      meta_description: Joi.string().trim().allow('').max(400),
    })
    .min(1),
};

export const updateBlogPostStatus = {
  params: Joi.object().keys({
    postId: Joi.string().required(),
  }),
  body: Joi.object().keys({
    status: Joi.number().valid(0, 1).required(),
  }),
};
