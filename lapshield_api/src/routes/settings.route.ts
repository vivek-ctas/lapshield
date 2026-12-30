import { Router } from 'express';
import { auth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import * as settingsValidation from '../validations/settings.validation.js';
import * as settingsController from '../controllers/settings.controller.js';

const router = Router();

router
  .route('/')
  .get(auth('manageSettings'), settingsController.getSettings)
  .put(
    auth('manageSettings'),
    validate(settingsValidation.updateSettings),
    settingsController.updateSettings,
  );

export const settingsRouter = router;
