import bcrypt from 'bcrypt';
import { body, validationResult } from 'express-validator';
import { authenticateUser, createUser, getAllUsers } from '../models/users.js';
import { addVolunteer, getProjectDetails, getVolunteerProjects } from '../models/projects.js';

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

const getRequestedProject = async (req, res) => {
    if (req.query.projectId === undefined) {
        return { projectId: null, project: null };
    }

    const rawProjectId = req.query.projectId;
    const projectId = typeof rawProjectId === 'string' && /^\d+$/.test(rawProjectId)
        ? Number(rawProjectId)
        : NaN;
    if (!Number.isSafeInteger(projectId) || projectId < 1) {
        res.status(404).render('404', { title: 'Page not found' });
        return null;
    }

    const project = await getProjectDetails(projectId);
    if (!project) {
        res.status(404).render('404', { title: 'Page not found' });
        return null;
    }

    return { projectId, project };
};

const authFormPath = (path, projectId) => (
    projectId ? `${path}?projectId=${projectId}` : path
);

const showLoginForm = async (req, res) => {
    const projectContext = await getRequestedProject(req, res);
    if (!projectContext) {
        return;
    }

    if (req.session.user) {
        return res.redirect(projectContext.projectId
            ? `/project/${projectContext.projectId}`
            : '/dashboard');
    }
    return res.render('login', {
        title: 'Sign In',
        ...projectContext
    });
};

const processLoginForm = async (req, res) => {
    const projectContext = await getRequestedProject(req, res);
    if (!projectContext) {
        return;
    }

    const results = validationResult(req);
    if (!results.isEmpty()) {
        results.array().forEach((error) => req.flash('error', error.msg));
        return res.redirect(authFormPath('/login', projectContext.projectId));
    }

    const { email, password } = req.body;
    const user = await authenticateUser(email, password);
    if (!user) {
        req.flash('error', 'Email or password is incorrect.');
        return res.redirect(authFormPath('/login', projectContext.projectId));
    }

    if (projectContext.projectId) {
        await addVolunteer(user.user_id, projectContext.projectId);
    }
    await startUserSession(req, user);
    if (projectContext.projectId) {
        req.flash('success', 'You are welcome to this project.');
        return res.redirect(`/project/${projectContext.projectId}`);
    }
    req.flash('success', 'You are signed in.');
    return res.redirect('/dashboard');
};

const showRegistrationForm = async (req, res) => {
    const projectContext = await getRequestedProject(req, res);
    if (!projectContext) {
        return;
    }

    if (req.session.user) {
        return res.redirect(projectContext.projectId
            ? `/project/${projectContext.projectId}`
            : '/dashboard');
    }
    return res.render('register', {
        title: 'Create an Account',
        ...projectContext
    });
};

const processRegistrationForm = async (req, res, next) => {
    const projectContext = await getRequestedProject(req, res);
    if (!projectContext) {
        return;
    }

    const results = validationResult(req);
    if (!results.isEmpty()) {
        results.array().forEach((error) => req.flash('error', error.msg));
        return res.redirect(authFormPath('/register', projectContext.projectId));
    }

    const name = req.body.name.trim();
    const email = req.body.email;
    const passwordHash = await bcrypt.hash(req.body.password, 12);

    let userId;
    try {
        userId = await createUser(name, email, passwordHash, projectContext.projectId);
    } catch (error) {
        if (error.code === '23505') {
            req.flash('error', 'An account with that email already exists.');
            return res.redirect(authFormPath('/register', projectContext.projectId));
        }
        return next(error);
    }

    await startUserSession(req, {
        user_id: userId,
        name,
        email,
        role_name: 'user'
    });
    if (projectContext.projectId) {
        req.flash('success', 'You are welcome to this project.');
        return res.redirect(`/project/${projectContext.projectId}`);
    }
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
