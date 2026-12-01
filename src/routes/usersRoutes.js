import express from 'express';
import {
    registrationValidation,
    loginValidation,
    requireLogin,
    requireRole,
    showLoginForm,
    processLoginForm,
    showRegistrationForm,
    processRegistrationForm,
    processLogout,
    showDashboard,
    showUsersPage
} from '../controllers/users.js';

const router = express.Router();

router.get('/register', showRegistrationForm);
router.post('/register', registrationValidation, processRegistrationForm);
router.get('/login', showLoginForm);
router.post('/login', loginValidation, processLoginForm);
router.post('/logout', requireLogin, processLogout);
router.get('/dashboard', requireLogin, showDashboard);
router.get('/users', requireLogin, requireRole('admin'), showUsersPage);

export default router;
