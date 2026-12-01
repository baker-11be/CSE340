import bcrypt from 'bcrypt';
import { body, validationResult } from 'express-validator';
import { authenticateUser, createUser, getAllUsers } from '../models/users.js';
import { getVolunteerProjects } from '../models/projects.js';

const registrationValidation = [
    body('name')
        .trim()
        .notEmpty()
        .withMessage('Name is required.')
        .isLength({ max: 150 })
        .withMessage('Name must be 150 characters or fewer.'),
    body('email')
        .trim()
        .isEmail()
        .withMessage('Enter a valid email address.')
        .normalizeEmail({ all_lowercase: true }),
    body('password')
        .isLength({ min: 8, max: 72 })
        .withMessage('Password must be between 8 and 72 characters.')
        .custom((password) => typeof password === 'string' && Buffer.byteLength(password, 'utf8') <= 72)
        .withMessage('Password must be 72 bytes or fewer.')
];

const loginValidation = [
    body('email')
        .trim()
        .isEmail()
        .withMessage('Enter a valid email address.')
        .normalizeEmail({ all_lowercase: true }),
    body('password')
        .notEmpty()
        .withMessage('Password is required.')
];

const requireLogin = (req, res, next) => {
    if (req.session.user) {
        return next();
    }

    req.flash('error', 'Please sign in to access this page.');
    return res.redirect('/login');
};

const requireRole = (role) => {
    return (req, res, next) => {
        if (req.session.user && req.session.user.role_name === role) {
            return next();
        }

        req.flash('error', 'You do not have permission to access this page.');
        return res.redirect('/dashboard');
    };
};

const startUserSession = (req, user) => new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
        if (error) {
            return reject(error);
        }

        req.session.user = user;
        req.session.save((saveError) => {
            if (saveError) {
                return reject(saveError);
            }
            return resolve();
        });
    });
});

const showLoginForm = (req, res) => {
    if (req.session.user) {
        return res.redirect('/dashboard');
    }
    return res.render('login', { title: 'Sign In' });
};

const processLoginForm = async (req, res) => {
    const results = validationResult(req);
    if (!results.isEmpty()) {
        results.array().forEach((error) => req.flash('error', error.msg));
        return res.redirect('/login');
    }

    const { email, password } = req.body;
    const user = await authenticateUser(email, password);
    if (!user) {
        req.flash('error', 'Email or password is incorrect.');
        return res.redirect('/login');
    }

    await startUserSession(req, user);
    req.flash('success', 'You are signed in.');
    return res.redirect('/dashboard');
};

const showRegistrationForm = (req, res) => {
    if (req.session.user) {
        return res.redirect('/dashboard');
    }
    return res.render('register', { title: 'Create an Account' });
};

const processRegistrationForm = async (req, res, next) => {
    const results = validationResult(req);
    if (!results.isEmpty()) {
        results.array().forEach((error) => req.flash('error', error.msg));
        return res.redirect('/register');
    }

    const name = req.body.name.trim();
    const email = req.body.email;
    const passwordHash = await bcrypt.hash(req.body.password, 12);

    let userId;
    try {
        userId = await createUser(name, email, passwordHash);
    } catch (error) {
        if (error.code === '23505') {
            req.flash('error', 'An account with that email already exists.');
            return res.redirect('/register');
        }
        return next(error);
    }

    await startUserSession(req, {
        user_id: userId,
        name,
        email,
        role_name: 'user'
    });
    req.flash('success', 'Your account has been created.');
    return res.redirect('/dashboard');
};

const processLogout = (req, res, next) => {
    req.session.destroy((error) => {
        if (error) {
            return next(error);
        }
        res.clearCookie('connect.sid');
        return res.redirect('/');
    });
};

const showDashboard = async (req, res) => {
    const user = req.session.user;
    const volunteerProjects = await getVolunteerProjects(user.user_id);

    return res.render('dashboard', {
        title: 'Dashboard',
        user,
        volunteerProjects
    });
};

const showUsersPage = async (req, res) => {
    try {
        const users = await getAllUsers();
        return res.render('users', { title: 'Registered Users', users });
    } catch (error) {
        console.error('Error loading users:', error);
        req.flash('error', 'Error loading users.');
        return res.redirect('/dashboard');
    }
};

export {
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
};
