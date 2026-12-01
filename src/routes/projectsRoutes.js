import express from 'express';
import {
    showProjects,
    showProjectDetails,
    projectValidation,
    showNewProjectForm,
    processNewProjectForm,
    showEditProjectForm,
    processEditProjectForm
} from '../controllers/projectsController.js';
import { requireLogin, requireRole } from '../controllers/users.js';

const router = express.Router();
const adminOnly = [requireLogin, requireRole('admin')];

router.get('/projects', showProjects);
router.get('/new-project', ...adminOnly, showNewProjectForm);
router.post('/new-project', ...adminOnly, projectValidation, processNewProjectForm);
router.get('/edit-project/:id', ...adminOnly, showEditProjectForm);
router.post('/edit-project/:id', ...adminOnly, projectValidation, processEditProjectForm);
router.get('/project/:id', showProjectDetails);

export default router;
