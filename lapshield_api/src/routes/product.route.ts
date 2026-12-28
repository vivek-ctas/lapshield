import { Router } from 'express';
import { auth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import * as productValidation from '../validations/product.validation.js';
import * as productController from '../controllers/product.controller.js';

const router = Router();

router
  .route('/')
  .get(auth('manageProducts'), productController.getProducts)
  .post(auth('manageProducts'), validate(productValidation.createProduct), productController.createProduct);

router.get('/export', auth('manageProducts'), productController.exportProducts);
router.post('/import', auth('manageProducts'), productController.importProducts);

router.patch(
  '/reorder',
  auth('manageProducts'),
  validate(productValidation.reorderProducts),
  productController.reorderProducts,
);

router
  .route('/:productId')
  .get(auth('manageProducts'), productController.getProduct)
  .patch(auth('manageProducts'), validate(productValidation.updateProduct), productController.updateProduct)
  .delete(auth('manageProducts'), productController.deleteProduct);

router.patch(
  '/:productId/status',
  auth('manageProducts'),
  validate(productValidation.updateProductStatus),
  productController.updateProductStatus,
);

export const productRouter = router;
