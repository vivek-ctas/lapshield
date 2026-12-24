import { Router } from 'express';
import { auth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import * as blogValidation from '../validations/blog.validation.js';
import * as blogController from '../controllers/blog.controller.js';

const router = Router();

router
  .route('/')
  .get(auth('manageBlog'), blogController.getBlogPosts)
  .post(auth('manageBlog'), validate(blogValidation.createBlogPost), blogController.createBlogPost);

router
  .route('/:postId')
  .get(auth('manageBlog'), blogController.getBlogPost)
  .patch(auth('manageBlog'), validate(blogValidation.updateBlogPost), blogController.updateBlogPost)
  .delete(auth('manageBlog'), blogController.deleteBlogPost);

router.patch(
  '/:postId/status',
  auth('manageBlog'),
  validate(blogValidation.updateBlogPostStatus),
  blogController.updateBlogPostStatus,
);

export const blogRouter = router;
