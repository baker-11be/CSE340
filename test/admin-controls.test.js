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
            user: { role_name }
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
