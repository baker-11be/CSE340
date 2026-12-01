# BakerSERVE

BakerSERVE helps people discover local volunteer projects and community organizations. The responsive site includes a photo-led home page, searchable organization listings, project filters, and service project categories.

## Run the application

Requires Node.js.

1. Install dependencies with `npm install`.
2. Set `DB_URL` in the ignored `.env` file to your PostgreSQL connection string. For a fresh database, apply `src/setup.sql` and then `src/migrations/001_auth.sql`. If the database already contains project data, apply only `src/migrations/001_auth.sql`; `src/setup.sql` drops and recreates project tables. The server loads `.env` automatically for local development.
3. Start the development server with `npm run dev`.
4. Open http://127.0.0.1:3000. The site also serves `/projects`, `/project/:id`, `/organizations`, `/organization/:id`, `/categories`, `/category/:id`, `/success-stories`, and `/about`. Visitors can register at `/register` and sign in at `/login`; authenticated users have a `/dashboard`. Admins can view registered users at `/users`.

The database setup seeds an admin testing account: `admin@example.com` with password `cse340!`. Change this password before using the account outside assignment testing.

Browsing organizations, projects, and categories is public. Creating or editing those records, including assigning project categories, requires an administrator account.

Use `npm start` to run the server without Nodemon. The app uses `PORT` and `NODE_ENV` environment variables when provided.

Pages are rendered from EJS templates in `src/views/`, with request handling separated into controllers and route modules under `src/controllers/` and `src/routes/`. Database queries are in `src/models/`. Shared header and footer partials are in `src/views/partials/`; styles and images are served from `public/`.

## Deploy to Render

The `render.yaml` Blueprint configures a Node.js web service with `npm ci` and `npm start`. In Render, create a new Blueprint from this GitHub repository and apply the `render.yaml` configuration. In the web service's environment settings, set `DB_URL` to the PostgreSQL database's internal connection URL (or external URL if the database is not on Render) and set `SESSION_SECRET` to a strong, randomly generated value, then redeploy. Apply `src/setup.sql` only for a fresh database, then apply `src/migrations/001_auth.sql`; for an existing database, apply only the auth migration. `DB_URL` and `SESSION_SECRET` are intentionally not stored in this repository; do not commit `.env` or other secrets. Render sets the service's `PORT`.