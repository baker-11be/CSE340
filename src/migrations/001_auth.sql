CREATE TABLE IF NOT EXISTS roles (
    role_id   SERIAL PRIMARY KEY,
    role_name VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS users (
    user_id       SERIAL PRIMARY KEY,
    name          VARCHAR(150) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role_id       INT NOT NULL REFERENCES roles(role_id),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO roles (role_name) VALUES ('user'), ('admin')
ON CONFLICT (role_name) DO NOTHING;

INSERT INTO users (name, email, password_hash, role_id)
SELECT 'Site Administrator', 'admin@example.com',
       '$2b$12$oMUaSL3rFnGlkZNoEmuW..l.UDfKkMK1PazM2IEw/3wlhbGhMuPGa',
       role_id
FROM roles
WHERE role_name = 'admin'
ON CONFLICT (email) DO UPDATE
SET name = EXCLUDED.name,
    password_hash = EXCLUDED.password_hash,
    role_id = EXCLUDED.role_id;
