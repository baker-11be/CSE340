import assert from 'node:assert/strict';
import test from 'node:test';
import bcrypt from 'bcrypt';
import ejs from 'ejs';
import { readFile } from 'node:fs/promises';
import { requireLogin, requireRole } from '../src/controllers/users.js';

const createResponse = () => ({
    destination: null,
    redirect(destination) {
        this.destination = destination;
        return this;
    }
});

test('requireRole allows admins through and redirects other roles to the dashboard', () => {
    let nextCalled = false;
    const adminResponse = createResponse();
    requireRole('admin')(
        { session: { user: { role_name: 'admin' } } },
        adminResponse,
        () => {
            nextCalled = true;
        }
    );
    assert.equal(nextCalled, true);
    assert.equal(adminResponse.destination, null);

    const messages = [];
    const userResponse = createResponse();
    requireRole('admin')(
        {
            session: { user: { role_name: 'user' } },
            flash: (type, message) => messages.push({ type, message })
        },
        userResponse,
        () => assert.fail('Non-admin users must not proceed')
    );
    assert.equal(userResponse.destination, '/dashboard');
    assert.equal(messages[0].type, 'error');
});

test('requireLogin redirects unauthenticated visitors to the login form', () => {
    const messages = [];
    const response = createResponse();
    requireLogin(
        { session: {}, flash: (type, message) => messages.push({ type, message }) },
        response,
        () => assert.fail('Unauthenticated visitors must not proceed')
    );

    assert.equal(response.destination, '/login');
    assert.equal(messages[0].type, 'error');
});

test('admin test account hash matches the documented password', async () => {
    const hash = '$2b$12$oMUaSL3rFnGlkZNoEmuW..l.UDfKkMK1PazM2IEw/3wlhbGhMuPGa';
    assert.equal(await bcrypt.compare('cse340!', hash), true);

    for (const file of ['../src/setup.sql', '../src/migrations/001_auth.sql']) {
        const sql = await readFile(new URL(file, import.meta.url), 'utf8');
        assert.ok(sql.includes('admin@example.com'));
        assert.ok(sql.includes(hash));
        assert.match(sql, /INSERT INTO roles \(role_name\) VALUES \('user'\), \('admin'\)/);
        assert.match(sql, /WHERE role_name = 'admin'/);
    }
});

test('dashboard exposes the users link only to admins', async () => {
    const flash = { error: [], success: [] };
    const renderFor = async (role_name) => ejs.renderFile('src/views/dashboard.ejs', {
        title: 'Dashboard',
        user: { name: 'Test User', email: 'test@example.com', role_name },
        volunteerProjects: [],
        flash
    });

    const adminDashboard = await renderFor('admin');
    const userDashboard = await renderFor('user');

    assert.match(adminDashboard, /href="\/users"/);
    assert.doesNotMatch(userDashboard, /href="\/users"/);
});

test('navigation displays login or logout actions for the current auth state', async () => {
    const flash = { error: [], success: [] };
    const loginPage = await ejs.renderFile('src/views/login.ejs', {
        title: 'Sign In',
        user: null,
        flash
    });
    const dashboard = await ejs.renderFile('src/views/dashboard.ejs', {
        title: 'Dashboard',
        user: { name: 'Test User', email: 'test@example.com', role_name: 'user' },
        volunteerProjects: [],
        flash
    });

    assert.match(loginPage, /href="\/register">Register/);
    assert.match(dashboard, /action="\/logout"/);
    assert.doesNotMatch(dashboard, /href="\/login"/);
});

test('users page renders each account name, email, and role', async () => {
    const page = await ejs.renderFile('src/views/users.ejs', {
        title: 'Registered Users',
        users: [{
            name: 'Jamie Volunteer',
            email: 'jamie@example.com',
            role_name: 'user',
            created_at_display: '2026-12-04 00:00:00 UTC'
        }],
        user: { role_name: 'admin' },
        flash: { error: [], success: [] }
    });

    assert.match(page, /Jamie Volunteer/);
    assert.match(page, /jamie@example\.com/);
    assert.match(page, />user</);
    assert.match(page, /2026-12-04 00:00:00 UTC/);
});

test('new accounts receive a database-generated registration timestamp', async () => {
    const schema = await readFile(new URL('../src/setup.sql', import.meta.url), 'utf8');
    const migration = await readFile(
        new URL('../src/migrations/003_user_created_at.sql', import.meta.url),
        'utf8'
    );

    assert.match(schema, /created_at\s+TIMESTAMPTZ NOT NULL DEFAULT NOW\(\)/);
    assert.match(migration, /ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ/);
    assert.match(migration, /ALTER COLUMN created_at SET DEFAULT NOW\(\)/);
});
