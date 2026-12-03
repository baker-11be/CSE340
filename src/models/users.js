import db from './db.js';
import bcrypt from 'bcrypt';

const createUser = async (name, email, passwordHash, projectId = null) => {
    const query = projectId
        ? `
            WITH new_user AS (
                INSERT INTO users (name, email, password_hash, role_id)
                VALUES ($1, $2, $3, (SELECT role_id FROM roles WHERE role_name = 'user'))
                RETURNING user_id
            )
            INSERT INTO project_volunteers (user_id, project_id)
            SELECT user_id, $4 FROM new_user
            RETURNING user_id;
        `
        : `
            INSERT INTO users (name, email, password_hash, role_id)
            VALUES ($1, $2, $3, (SELECT role_id FROM roles WHERE role_name = 'user'))
            RETURNING user_id;
        `;
    const params = projectId
        ? [name, email, passwordHash, projectId]
        : [name, email, passwordHash];
    const result = await db.query(query, params);
    return result.rows[0].user_id;
};

const findUserByEmail = async (email) => {
    const query = `
        SELECT u.user_id, u.name, u.email, u.password_hash, r.role_name
        FROM users u
        JOIN roles r ON u.role_id = r.role_id
        WHERE u.email = $1
    `;
    const result = await db.query(query, [email]);
    return result.rows.length > 0 ? result.rows[0] : null;
};

const authenticateUser = async (email, password) => {
    const user = await findUserByEmail(email);
    if (!user) return null;

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) return null;

    const { password_hash, ...authenticatedUser } = user;
    return authenticatedUser;
};

const getAllUsers = async () => {
    const query = `
        SELECT
            u.user_id,
            u.name,
            u.email,
            r.role_name,
            TO_CHAR(u.created_at, 'YYYY-MM-DD HH24:MI:SS TZ') AS created_at_display
        FROM users u
        JOIN roles r ON u.role_id = r.role_id
        ORDER BY u.user_id ASC
    `;
    const result = await db.query(query);
    return result.rows;
};

export { createUser, authenticateUser, getAllUsers };