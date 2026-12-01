import express from 'express';
import {
    showCategories,
    showCategoryDetails,
    categoryValidation,
    showNewCategoryForm,
    processNewCategoryForm,
    showEditCategoryForm,
    processEditCategoryForm,
    showAssignCategoriesForm,
    processAssignCategoriesForm
} from '../controllers/categoriesController.js';
import { requireLogin, requireRole } from '../controllers/users.js';

const router = express.Router();
const adminOnly = [requireLogin, requireRole('admin')];

router.get('/categories', showCategories);
router.get('/category/:id', showCategoryDetails);
router.get('/new-category', ...adminOnly, showNewCategoryForm);
router.post('/new-category', ...adminOnly, categoryValidation, processNewCategoryForm);
router.get('/edit-category/:id', ...adminOnly, showEditCategoryForm);
router.post('/edit-category/:id', ...adminOnly, categoryValidation, processEditCategoryForm);
router.get('/assign-categories/:projectId', ...adminOnly, showAssignCategoriesForm);
router.post('/assign-categories/:projectId', ...adminOnly, processAssignCategoriesForm);

export default router;
