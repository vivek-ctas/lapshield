import { Router } from 'express';
import { auth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { publicLeadLimiter } from '../middlewares/rateLimiter.js';
import * as leadValidation from '../validations/lead.validation.js';
import * as leadController from '../controllers/lead.controller.js';

const router = Router();

// Temporary compatibility alias for POST /api/leads (public)
router.post(
  '/',
  publicLeadLimiter,
  validate(leadValidation.createPublicLead),
  leadController.createPublicLead,
);

router.get(
  '/',
  auth('manageLeads'),
  validate(leadValidation.getLeads),
  leadController.getLeads,
);
router.patch(
  '/:leadId',
  auth('manageLeads'),
  validate(leadValidation.updateLead),
  leadController.updateLead,
);
router.delete(
  '/:leadId',
  auth('manageLeads'),
  validate(leadValidation.deleteLead),
  leadController.deleteLead,
);

export const leadRouter = router;
