import { Router } from 'express';
import { auth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import * as contentValidation from '../validations/content.validation.js';
import * as contentController from '../controllers/content.controller.js';

const router = Router();

router.get('/', auth('manageContent'), contentController.listSections);
router
  .route('/:key')
  .get(auth('manageContent'), validate(contentValidation.getSection), contentController.getSection)
  .put(
    auth('manageContent'),
    validate(contentValidation.updateSection),
    contentController.updateSection,
  );

export const contentRouter = router;
