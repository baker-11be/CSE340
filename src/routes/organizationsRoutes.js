import express from 'express';
import {
    showOrganizations,
    showOrganizationDetails,
    organizationFieldsValidation,
    organizationValidation,
    showNewOrganizationForm,
    processNewOrganizationForm,
    showEditOrganizationForm,
    processEditOrganizationForm
} from '../controllers/organizationsController.js';
import { requireLogin, requireRole } from '../controllers/users.js';

const router = express.Router();
const adminOnly = [requireLogin, requireRole('admin')];

router.get('/organizations', showOrganizations);
router.get('/new-organization', ...adminOnly, showNewOrganizationForm);
router.post('/new-organization', ...adminOnly, organizationFieldsValidation, processNewOrganizationForm);
router.get('/edit-organization/:id', ...adminOnly, showEditOrganizationForm);
router.post('/edit-organization/:id', ...adminOnly, organizationValidation, processEditOrganizationForm);
router.get('/organization/:id', showOrganizationDetails);

export default router;
