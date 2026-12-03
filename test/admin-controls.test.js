import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import session from 'express-session';
import flash from 'connect-flash';
import ejs from 'ejs';
import { once } from 'node:events';
import organizationsRoutes from '../src/routes/organizationsRoutes.js';
import projectsRoutes from '../src/routes/projectsRoutes.js';
import categoriesRoutes from '../src/routes/categoriesRoutes.js';
import usersRoutes from '../src/routes/usersRoutes.js';

const protectedPaths = [
    ['GET', '/new-organization'],
    ['POST', '/new-organization'],
    ['GET', '/edit-organization/1'],
    ['POST', '/edit-organization/1'],
    ['GET', '/new-project'],
    ['POST', '/new-project'],
    ['GET', '/edit-project/1'],
    ['POST', '/edit-project/1'],
    ['GET', '/new-category'],
    ['POST', '/new-category'],
    ['GET', '/edit-category/1'],
    ['POST', '/edit-category/1'],
    ['GET', '/assign-categories/1'],
    ['POST', '/assign-categories/1'],
    ['GET', '/users']
];

const volunteerPaths = [
    '/project/1/volunteer',
    '/project/1/unvolunteer'
];

test('all administrative routes block anonymous and regular users', async () => {
    const app = express();
    app.use(express.urlencoded({ extended: false }));
    app.use(session({
        secret: 'test-only-session-secret',
        resave: false,
        saveUninitialized: false
    }));
    app.use(flash());
    app.get('/test/login-user', (req, res) => {
        req.session.user = { user_id: 1, name: 'Test User', role_name: 'user' };
        res.sendStatus(204);
    });
    app.use(organizationsRoutes);
    app.use(projectsRoutes);
    app.use(categoriesRoutes);
    app.use(usersRoutes);

    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    try {
        const loginResponse = await fetch(`${baseUrl}/test/login-user`, { redirect: 'manual' });
        const cookie = loginResponse.headers.get('set-cookie').split(';', 1)[0];

        for (const [method, path] of protectedPaths) {
            const anonymousResponse = await fetch(`${baseUrl}${path}`, {
                method,
                redirect: 'manual'
            });
            assert.equal(anonymousResponse.status, 302, `${method} ${path} should require login`);
            assert.equal(anonymousResponse.headers.get('location'), '/login');

            const userResponse = await fetch(`${baseUrl}${path}`, {
                method,
                headers: { Cookie: cookie },
                redirect: 'manual'
            });
            assert.equal(userResponse.status, 302, `${method} ${path} should require admin role`);
            assert.equal(userResponse.headers.get('location'), '/dashboard');
        }

        for (const path of volunteerPaths) {
            const response = await fetch(`${baseUrl}${path}`, {
                method: 'POST',
                redirect: 'manual'
            });
            assert.equal(response.status, 302, `POST ${path} should require login`);
            assert.equal(response.headers.get('location'), '/login');
        }
    } finally {
        server.close();
        server.closeAllConnections();
        await once(server, 'close');
    }
});

test('organization, project, and category controls render only for admins', async () => {
    const shared = { flash: { error: [], success: [] } };
    const templates = [
        ['organizations.ejs', {
            title: 'Find an Organization',
            searchTerm: '',
            organizations: []
        }, ['/new-organization']],
        ['organization.ejs', {
            title: 'Organization',
            organization: {
                organization_id: 1,
                name: 'Example Organization',
                description: 'Community support.',
                contact_email: 'hello@example.com',
                logo_filename: 'logo.svg'
            },
            projects: []
        }, ['/edit-organization/1']],
        ['projects.ejs', {
            title: 'Service Projects',
            searchTerm: '',
            selectedCategory: '',
            categories: [],
            projects: []
        }, ['/new-project']],
        ['project.ejs', {
            title: 'Example Project',
            project: {
                project_id: 1,
                title: 'Example Project',
                description: 'Community work.',
                date: '2026-12-01',
                location: 'Local',
                organization_id: 1,
                organization_name: 'Example Organization'
            },
            categories: []
        }, ['/edit-project/1', '/assign-categories/1']],
        ['categories.ejs', {
            title: 'Service Project Categories',
            categories: [{ category_id: 1, name: 'Education' }]
        }, ['/new-category', '/edit-category/1']],
        ['category-detail.ejs', {
            title: 'Education',
            category: { category_id: 1, name: 'Education' },
            projects: []
        }, ['/edit-category/1']],
        ['assign-categories.ejs', {
            title: 'Assign Categories',
            projectDetails: { title: 'Example Project' },
            projectId: 1,
            categories: [],
            assignedCategories: []
        }, ['/new-category']]
    ];

    for (const [file, data, adminLinks] of templates) {
        const render = (role_name) => ejs.renderFile(`src/views/${file}`, {
            ...shared,
            ...data,
            user: { role_name },
            isLoggedIn: role_name !== null
        });
        const adminPage = await render('admin');
        const userPage = await render('user');

        for (const link of adminLinks) {
            const href = `href="${link}"`;
            assert.ok(adminPage.includes(href), `${file} should show ${link} to admins`);
            assert.ok(!userPage.includes(href), `${file} should hide ${link} from regular users`);
        }
    }
});

test('project volunteer controls match the signed-in user status', async () => {
    const shared = {
        title: 'Example Project',
        project: {
            project_id: 1,
            title: 'Example Project',
            description: 'Community work.',
            date: 'December 01, 2026',
            location: 'Local',
            organization_id: 1,
            organization_name: 'Example Organization'
        },
        categories: [],
        flash: { error: [], success: [] }
    };
    const renderProject = (isLoggedIn, is_volunteer) => ejs.renderFile('src/views/project.ejs', {
        ...shared,
        user: isLoggedIn ? { role_name: 'user' } : null,
        isLoggedIn,
        project: { ...shared.project, is_volunteer }
    });

    const guestPage = await renderProject(false, false);
    const signupPage = await renderProject(true, false);
    const volunteerPage = await renderProject(true, true);

    assert.doesNotMatch(guestPage, /\/volunteer|\/unvolunteer/);
    assert.match(signupPage, /action="\/project\/1\/volunteer"/);
    assert.doesNotMatch(signupPage, /\/unvolunteer/);
    assert.match(volunteerPage, /You are volunteering for this project/);
    assert.match(volunteerPage, /action="\/project\/1\/unvolunteer"/);
    assert.doesNotMatch(volunteerPage, /action="\/project\/1\/volunteer"/);
    assert.match(guestPage, /href="\/register\?projectId=1">Get involved/);
});

test('public discovery actions link to the relevant detail pages', async () => {
    const shared = { flash: { error: [], success: [] }, user: null, isLoggedIn: false };
    const projectsPage = await ejs.renderFile('src/views/projects.ejs', {
        ...shared,
        title: 'Service Projects',
        searchTerm: '',
        selectedCategory: '',
        categories: [],
        projects: [{
            project_id: 12,
            title: 'Park Cleanup',
            description: 'Help clean the park.',
            category_names: 'Environmental',
            date: 'February 13, 2027',
            location: 'Maple Park',
            organization_id: 2,
            organization_name: 'GreenHarvest Growers',
            organization_contact_email: 'contact@example.com'
        }]
    });
    const organizationsPage = await ejs.renderFile('src/views/organizations.ejs', {
        ...shared,
        title: 'Find an Organization',
        searchTerm: '',
        organizations: [{
            organization_id: 2,
            name: 'GreenHarvest Growers',
            description: 'A local urban farming collective.',
            contact_email: 'contact@example.com',
            logo_filename: 'greenharvest-logo.svg'
        }]
    });
    const categoriesPage = await ejs.renderFile('src/views/categories.ejs', {
        ...shared,
        title: 'Service Project Categories',
        categories: [{ category_id: 4, name: 'Environmental' }]
    });

    assert.match(projectsPage, /href="\/register\?projectId=12">Get involved/);
    assert.doesNotMatch(projectsPage, /mailto:/);
    assert.match(organizationsPage, /href="\/organization\/2">Explore organization/);
    assert.doesNotMatch(organizationsPage, /mailto:/);
    assert.match(categoriesPage, /href="\/category\/4"[\s\S]*View related projects/);
});

test('project signup reuses the registration form and keeps the selected project', async () => {
    const registrationPage = await ejs.renderFile('src/views/register.ejs', {
        title: 'Create an Account',
        project: { title: 'Park Cleanup' },
        projectId: 12,
        user: null,
        flash: { error: [], success: [] }
    });

    assert.match(registrationPage, /Create an account to join <strong>Park Cleanup<\/strong>/);
    assert.match(registrationPage, /action="\/register\?projectId=12"/);
    assert.match(registrationPage, /name="name"/);
    assert.match(registrationPage, /name="email"/);
    assert.match(registrationPage, /name="password"/);
    assert.match(registrationPage, /href="\/login\?projectId=12">Already registered\? Sign in/);
});

test('dashboard lists volunteered projects with a remove action', async () => {
    const dashboard = await ejs.renderFile('src/views/dashboard.ejs', {
        title: 'Dashboard',
        user: { name: 'Test User', email: 'test@example.com', role_name: 'user' },
        volunteerProjects: [{
            project_id: 2,
            title: 'Park Cleanup',
            project_date: 'February 13, 2027',
            location: 'Maple Park'
        }],
        flash: { error: [], success: [] }
    });

    assert.match(dashboard, /Park Cleanup/);
    assert.match(dashboard, /February 13, 2027/);
    assert.match(dashboard, /action="\/project\/2\/unvolunteer"/);
});
