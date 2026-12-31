import pool from '../../config/database/db.js';
import logActivity from '../../utils/activityLogger.js';
import { HttpError } from '../../utils/httpError.js';

const inTransaction = async (work) => {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();
        const result = await work(connection);
        await connection.commit();
        return result;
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

// Also adds the permission that each given one requires.
const replacePermissions = async (connection, roleId, permissions) => {
    const names = [...new Set(permissions)];

    await connection.execute('DELETE FROM role_permissions WHERE role_id = ?', [roleId]);

    if (names.length === 0) return;

    const [found] = await connection.query(
        'SELECT id, required_permission_id FROM permissions WHERE name IN (?)',
        [names]
    );

    if (found.length !== names.length) {
        throw new HttpError(400, 'One or more permissions are invalid');
    }

    const ids = new Set(
        found.flatMap((permission) => [permission.id, permission.required_permission_id]).filter(Boolean)
    );

    await connection.query(
        'INSERT INTO role_permissions (role_id, permission_id) VALUES ?',
        [[...ids].map((id) => [roleId, id])]
    );
};

export const findPermissions = async () => {
    const [permissions] = await pool.execute(
        `SELECT p.name, p.description, required.name AS requires
         FROM permissions p
         LEFT JOIN permissions required ON required.id = p.required_permission_id
         ORDER BY p.name`
    );

    return permissions;
};

// The roles given to a user, and everything those roles allow together.
export const findUserAccess = async ({ id, organization_id }) => {
    const [rows] = await pool.execute(
        `SELECT r.role_name AS role, p.name AS permission
         FROM user_roles ur
         JOIN roles r ON r.id = ur.role_id AND r.organization_id = ?
         LEFT JOIN role_permissions rp ON rp.role_id = r.id
         LEFT JOIN permissions p ON p.id = rp.permission_id
         WHERE ur.user_id = ?
         ORDER BY r.role_name`,
        [organization_id, id]
    );

    return {
        roles: [...new Set(rows.map((row) => row.role))],
        permissions: [...new Set(rows.map((row) => row.permission).filter(Boolean))]
    };
};

const selectRoles = async (organizationId, roleId = null) => {
    const [roles] = await pool.execute(
        `SELECT r.id, r.role_name AS name, r.description,
                (SELECT COUNT(*) FROM user_roles ur WHERE ur.role_id = r.id) AS memberCount
         FROM roles r
         WHERE r.organization_id = ? ${roleId === null ? '' : 'AND r.id = ?'}
         ORDER BY r.role_name`,
        roleId === null ? [organizationId] : [organizationId, roleId]
    );

    if (roles.length === 0) return [];

    const [granted] = await pool.query(
        `SELECT rp.role_id, p.name
         FROM role_permissions rp
         JOIN permissions p ON p.id = rp.permission_id
         WHERE rp.role_id IN (?)
         ORDER BY p.name`,
        [roles.map((role) => role.id)]
    );

    return roles.map((role) => ({
        ...role,
        permissions: granted.filter((row) => row.role_id === role.id).map((row) => row.name)
    }));
};

export const findRoles = (organizationId) => selectRoles(organizationId);

export const findRoleById = async (roleId, organizationId) => {
    const [role] = await selectRoles(organizationId, roleId);

    if (!role) {
        throw new HttpError(404, 'Role does not exist');
    }

    return role;
};

export const createRole = async ({ name, description, permissions = [], organizationId, userId }) => {
    const roleId = await inTransaction(async (connection) => {
        const [result] = await connection.execute(
            'INSERT INTO roles (role_name, organization_id, description) VALUES (?, ?, ?)',
            [name, organizationId, description || null]
        );

        await replacePermissions(connection, result.insertId, permissions);

        await logActivity(connection, {
            userId,
            action: 'role_created',
            description: `Role "${name}" created`,
            entityType: 'role',
            entityId: result.insertId
        });

        return result.insertId;
    });

    return findRoleById(roleId, organizationId);
};

const lockRole = async (connection, roleId, organizationId) => {
    const [[role]] = await connection.execute(
        'SELECT id, role_name AS name FROM roles WHERE id = ? AND organization_id = ? FOR UPDATE',
        [roleId, organizationId]
    );

    if (!role) {
        throw new HttpError(404, 'Role does not exist');
    }

    return role;
};

// Leaves the description and permissions as they are when they aren't given.
export const updateRole = async ({ roleId, organizationId, userId, name, description, permissions }) => {
    await inTransaction(async (connection) => {
        await lockRole(connection, roleId, organizationId);

        await connection.execute('UPDATE roles SET role_name = ? WHERE id = ?', [name, roleId]);

        if (description !== undefined) {
            await connection.execute(
                'UPDATE roles SET description = ? WHERE id = ?',
                [description || null, roleId]
            );
        }

        if (permissions !== undefined) {
            await replacePermissions(connection, roleId, permissions);
        }

        await logActivity(connection, {
            userId,
            action: 'role_updated',
            description: `Role "${name}" updated`,
            entityType: 'role',
            entityId: roleId
        });
    });

    return findRoleById(roleId, organizationId);
};

// Everyone who had the role loses it, through the foreign key.
export const deleteRole = ({ roleId, organizationId, userId }) =>
    inTransaction(async (connection) => {
        const role = await lockRole(connection, roleId, organizationId);

        await connection.execute('DELETE FROM roles WHERE id = ?', [roleId]);

        await logActivity(connection, {
            userId,
            action: 'role_deleted',
            description: `Role "${role.name}" deleted`,
            entityType: 'role',
            entityId: roleId
        });
    });

// Everyone with a login, plus employees who haven't accepted their invitation yet.
const MEMBERS = `
    SELECT u.id AS userId, e.id AS employeeId, u.name, u.email, u.role AS accessLevel,
           d.name AS departmentName
    FROM Users u
    LEFT JOIN employees e ON e.user_id = u.id AND e.organization_id = u.organization_id
    LEFT JOIN department d ON d.id = e.department_id
    WHERE u.organization_id = ?
    UNION ALL
    SELECT NULL, e.id, e.name, e.email, NULL, d.name
    FROM employees e
    LEFT JOIN department d ON d.id = e.department_id
    WHERE e.organization_id = ? AND e.user_id IS NULL`;

export const findMembers = async ({ organizationId, search, page, limit }) => {
    const filter = search ? 'WHERE m.name LIKE ? OR m.email LIKE ?' : '';
    const params = [organizationId, organizationId, ...(search ? [`%${search}%`, `%${search}%`] : [])];

    const [[{ total }]] = await pool.query(
        `SELECT COUNT(*) AS total FROM (${MEMBERS}) m ${filter}`,
        params
    );

    const [members] = await pool.query(
        `SELECT m.* FROM (${MEMBERS}) m ${filter}
         ORDER BY m.userId IS NULL, m.name, m.userId, m.employeeId
         LIMIT ? OFFSET ?`,
        [...params, limit, (page - 1) * limit]
    );

    const userIds = members.map((member) => member.userId).filter(Boolean);
    const [assigned] = userIds.length === 0 ? [[]] : await pool.query(
        `SELECT ur.user_id, r.id, r.role_name AS name
         FROM user_roles ur
         JOIN roles r ON r.id = ur.role_id AND r.organization_id = ?
         WHERE ur.user_id IN (?)
         ORDER BY r.role_name`,
        [organizationId, userIds]
    );

    return {
        total,
        members: members.map((member) => ({
            ...member,
            roles: assigned
                .filter((role) => role.user_id === member.userId)
                .map(({ id, name }) => ({ id, name }))
        }))
    };
};

export const updateMemberAccess = ({ memberId, isAdmin, roleIds, organizationId, userId }) =>
    inTransaction(async (connection) => {
        const [[member]] = await connection.execute(
            'SELECT id, name, role FROM Users WHERE id = ? AND organization_id = ? FOR UPDATE',
            [memberId, organizationId]
        );

        if (!member) {
            throw new HttpError(404, 'User does not exist');
        }

        // Also stops the organization admin from locking themselves out
        if (member.role === 'organization_admin') {
            throw new HttpError(403, 'The organization admin’s access cannot be changed');
        }

        let roles = [];

        if (roleIds.length > 0) {
            [roles] = await connection.query(
                'SELECT id, role_name AS name FROM roles WHERE organization_id = ? AND id IN (?) ORDER BY role_name',
                [organizationId, roleIds]
            );

            if (roles.length !== roleIds.length) {
                throw new HttpError(400, 'One or more roles do not exist');
            }
        }

        const wasAdmin = member.role !== 'employee';

        // Only on a change, so someone in HR isn't turned into an admin by accident
        if (wasAdmin !== isAdmin) {
            await connection.execute(
                'UPDATE Users SET role = ? WHERE id = ?',
                [isAdmin ? 'admin' : 'employee', memberId]
            );
        }

        await connection.execute('DELETE FROM user_roles WHERE user_id = ?', [memberId]);

        if (roles.length > 0) {
            await connection.query(
                'INSERT INTO user_roles (user_id, role_id) VALUES ?',
                [roles.map((role) => [memberId, role.id])]
            );
        }

        const access = [isAdmin && 'administrator', ...roles.map((role) => role.name)].filter(Boolean);

        await logActivity(connection, {
            userId,
            action: 'access_updated',
            description: `Access for ${member.name} set to ${access.join(', ') || 'employee only'}`,
            entityType: 'role',
            entityId: memberId
        });
    });
