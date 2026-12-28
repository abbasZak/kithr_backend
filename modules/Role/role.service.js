import pool from '../../config/database/db.js';
import logActivity from '../../utils/activityLogger.js';
import { HttpError } from '../../utils/httpError.js';

export const createRole = async ({ name, organizationId, userId }) => {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [results] = await connection.execute(
            'INSERT INTO roles(role_name, organization_id) VALUES(?, ?)',
            [name, organizationId]
        );

        if (results.affectedRows === 0) {
            throw new HttpError(500, 'Error adding roles');
        }

        await logActivity(connection, {
            userId,
            action: 'role_created',
            description: `Role "${name}" created`,
            entityType: 'role',
            entityId: results.insertId
        });

        await connection.commit();

        return { id: results.insertId, name };
    } catch (err) {
        await connection.rollback();

        if (err.code === 'ER_DUP_ENTRY') {
            throw new HttpError(409, 'This role already exists');
        }

        throw err;
    } finally {
        connection.release();
    }
};

export const findRoles = async (organizationId) => {
    const [roles] = await pool.execute('SELECT id, role_name FROM roles WHERE organization_id=?', [organizationId]);
    return roles;
};

export const findRoleById = async (roleId, organizationId) => {
    const [roles] = await pool.execute('SELECT id, role_name FROM roles WHERE id=? AND organization_id=? LIMIT 1', [roleId, organizationId]);

    if (roles.length === 0) {
        throw new HttpError(404, 'Roles Does Not Exists');
    }

    return roles[0];
};

export const updateRole = async ({ roleId, organizationId, name }) => {
    const [existingRole] = await pool.execute(
        'SELECT id FROM roles WHERE id = ? AND organization_id = ?',
        [roleId, organizationId]
    );

    if (existingRole.length === 0) {
        throw new HttpError(404, 'Role does not exist');
    }

    try {
        await pool.execute('UPDATE roles SET role_name=? WHERE id=? AND organization_id=?', [name, roleId, organizationId]);
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            throw new HttpError(409, 'This role already exist');
        }

        throw err;
    }

    return { id: roleId, name };
};
