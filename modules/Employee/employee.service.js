import pool from '../../config/database/db.js';
import logActivity from '../../utils/activityLogger.js';
import { HttpError } from '../../utils/httpError.js';
import crypto from 'node:crypto';
import { sendMails } from '../../config/mailer/mailer.js';
import { buildEmployeeInviteEmail } from '../../config/mailer/templates/employee-invite.js';
import { EMPLOYEE_DETAIL_FIELDS } from './employeeDetails.js';
import { EMPLOYEE_STATUSES } from './employeeStatus.js';

const UPDATABLE_COLUMNS = {
    name: 'name',
    email: 'email',
    phone: 'phone',
    departmentId: 'department_id',
    status: 'status'
};

// Listed explicitly so the password column is never sent to a client.
const EMPLOYEE_FIELDS = `
    e.id,
    e.name,
    e.email,
    e.phone,
    e.status,
    e.department_id AS departmentId,
    d.name AS departmentName,
    e.created_at AS createdAt`;

const EMPLOYEE_TABLES = `
    employees e
    LEFT JOIN department d ON d.id = e.department_id AND d.organization_id = e.organization_id`;

const INVITE_TTL_HOURS = 48;

function createInviteToken() {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + INVITE_TTL_HOURS * 60 * 60 * 1000);
  return { rawToken, tokenHash, expiresAt };
}

export const findOrganizationName = async (organizationId) => {
    const [organizations] = await pool.execute(
        'SELECT name FROM organizations WHERE id = ?',
        [organizationId]
    );

    if (organizations.length === 0) {
        throw new HttpError(404, 'Organization does not exist');
    }

    return organizations[0].name;
};

export const inviteEmployees = async ({
    name,
    email,
    phone = null,
    departmentId = null,
    organizationId,
    organizationName,
    userId
}) => {
    if (departmentId !== null) {
        await assertDepartmentInOrganization(departmentId, organizationId);
    }

    const normalizedEmail = email.trim().toLowerCase();
    const { rawToken, tokenHash, expiresAt } = createInviteToken();
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [[existing]] = await connection.execute(
            'SELECT id, status, organization_id, user_id FROM employees WHERE email = ?',
            [normalizedEmail]
        );
        let employeeId;

        if (existing) {
            // Emails are unique across all organizations, so this may be another tenant's employee.
            if (existing.organization_id !== organizationId) {
                throw new HttpError(409, 'An employee with this email already exists');
            }

            // Only someone who never accepted, or who has left, can be invited again
            if (!['Invited', 'Inactive', 'Exited'].includes(existing.status)) {
                throw new HttpError(400, 'This person is already an employee');
            }
        }

        // Tell the admin now, because this person wouldn't be able to accept the invite.
        const [[takenLogin]] = await connection.execute(
            'SELECT id FROM Users WHERE email = ? AND organization_id IS NOT NULL LIMIT 1',
            [normalizedEmail]
        );

        if (takenLogin && takenLogin.id !== existing?.user_id) {
            throw new HttpError(409, 'An account with this email already exists');
        }

        if (existing) {
            employeeId = existing.id;

            await connection.execute(
                "UPDATE employees SET status = 'Invited' WHERE id = ?",
                [employeeId]
            );

            // Re-inviting: expire earlier links so only the newest one works.
            await connection.execute(
                'UPDATE employee_invitees SET expires_at = NOW() WHERE employee_id = ? AND accepted_at IS NULL',
                [employeeId]
            );
        } else {
            const [result] = await connection.execute(
                `INSERT INTO employees (name, email, phone, department_id, organization_id, status)
                 VALUES (?, ?, ?, ?, ?, 'Invited')`,
                [name, normalizedEmail, phone, departmentId, organizationId]
            );
            employeeId = result.insertId;

            await logActivity(connection, {
                userId,
                action: 'employee_created',
                description: `A new employee, ${name}, was added`,
                entityType: 'employee',
                entityId: employeeId
            });
        }

        await connection.execute(
            'INSERT INTO employee_invitees (employee_id, token_hash, expires_at) VALUES (?, ?, ?)',
            [employeeId, tokenHash, expiresAt]
        );

        await connection.commit();
    } catch (err) {
        await connection.rollback();

        if (err.code === 'ER_DUP_ENTRY') {
            throw new HttpError(409, 'An employee with this email already exists');
        }

        throw err;
    } finally {
        connection.release();
    }

    // Sent after the commit so a link never goes out for an invite that wasn't saved.
    await sendMails(buildEmployeeInviteEmail({
        email: normalizedEmail,
        employeeName: name,
        organizationName,
        rawToken,
        expiresInHours: INVITE_TTL_HOURS
    }));
};

export const assertDepartmentInOrganization = async (departmentId, organizationId) => {
    const [departments] = await pool.execute(
        'SELECT id FROM department WHERE id = ? AND organization_id = ?',
        [departmentId, organizationId]
    );

    if (departments.length === 0) {
        throw new HttpError(404, 'Department does not exists');
    }
};

export const createEmployee = async ({ name, email, phone, departmentId, organizationId, userId }) => {
    try {
        await assertDepartmentInOrganization(departmentId, organizationId);

        const [result] = await pool.execute(
            'INSERT INTO employees(name, email, phone, department_id, organization_id) VALUES(?,?,?,?,?)',
            [name, email, phone, departmentId, organizationId]
        );

        if (result.affectedRows !== 1) {
            throw new HttpError(500, 'Failed to create employee record');
        }

        await logActivity(pool, {
            userId,
            action: 'employee_created',
            description: `A new employee, ${name}, was added`,
            entityType: 'employee',
            entityId: result.insertId
        });

        return {
            id: result.insertId,
            name,
            email,
            phone,
            department_id: departmentId
        };
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            throw new HttpError(409, 'An employee with this email already exists');
        }

        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            throw new HttpError(404, 'Department does not exist');
        }

        throw err;
    }
};

// Also counts how many match the search in every status, for the tabs above the list.
export const findEmployees = async ({ organizationId, search, status, page, limit }) => {
    const offset = (page - 1) * limit;
    const searchClause = search ? 'AND (e.name LIKE ? OR e.email LIKE ?)' : '';
    const searchParams = search ? [`%${search}%`, `%${search}%`] : [];

    const statusClause = status ? 'AND e.status = ?' : '';
    const statusParams = status ? [status] : [];

    const [countRows] = await pool.execute(
        `SELECT e.status, COUNT(*) AS total
         FROM employees e
         WHERE e.organization_id = ? ${searchClause}
         GROUP BY e.status`,
        [organizationId, ...searchParams]
    );
    const statusCounts = Object.fromEntries(EMPLOYEE_STATUSES.map((name) => [name, 0]));
    for (const row of countRows) statusCounts[row.status] = row.total;

    const total = status
        ? statusCounts[status]
        : Object.values(statusCounts).reduce((sum, count) => sum + count, 0);

    const [employees] = await pool.execute(
        `SELECT ${EMPLOYEE_FIELDS}
         FROM ${EMPLOYEE_TABLES}
         WHERE e.organization_id = ? ${searchClause} ${statusClause}
         ORDER BY e.id ASC
         LIMIT ? OFFSET ?`,
        [organizationId, ...searchParams, ...statusParams, limit, offset]
    );

    return { employees, total, statusCounts };
};

// Only the single-employee view includes the NIN and bank details, never the list.
export const findEmployeeById = async (employeeId, organizationId) => {
    const [employees] = await pool.execute(
        `SELECT ${EMPLOYEE_FIELDS}, ${EMPLOYEE_DETAIL_FIELDS}
         FROM ${EMPLOYEE_TABLES}
         WHERE e.id = ? AND e.organization_id = ?
         LIMIT 1`,
        [employeeId, organizationId]
    );

    if (employees.length === 0) {
        throw new HttpError(404, 'Employee does not exist');
    }

    return employees[0];
};

// Locks the employee together with the role of their login, if they have one.
const lockEmployee = async (connection, employeeId, organizationId) => {
    const [[employee]] = await connection.execute(
        `SELECT e.name, e.status, e.user_id, u.role
         FROM employees e
         LEFT JOIN Users u ON u.id = e.user_id AND u.organization_id = e.organization_id
         WHERE e.id = ? AND e.organization_id = ?
         FOR UPDATE`,
        [employeeId, organizationId]
    );

    if (!employee) {
        throw new HttpError(404, 'Employee does not exist');
    }

    return employee;
};

// Used when someone leaves, so admin access can't outlive the job.
const removeAdminAccess = async (connection, { user_id, role }, actorRole) => {
    if (role !== null && role !== 'employee' && actorRole !== 'organization_admin') {
        throw new HttpError(403, 'Only the organization admin can remove an administrator');
    }

    if (role !== null && role !== 'organization_admin') {
        await connection.execute("UPDATE Users SET role = 'employee' WHERE id = ?", [user_id]);
        await connection.execute('DELETE FROM user_roles WHERE user_id = ?', [user_id]);
    }
};

export const updateEmployee = async ({ employeeId, organizationId, changes, actorId, actorRole }) => {
    const updates = [];
    const values = [];

    for (const [bodyKey, columnName] of Object.entries(UPDATABLE_COLUMNS)) {
        if (Object.prototype.hasOwnProperty.call(changes, bodyKey) && changes[bodyKey] != undefined) {
            updates.push(`${columnName} = ?`);
            values.push(changes[bodyKey]);
        }
    }

    if (updates.length === 0) {
        throw new HttpError(400, 'Update atleast one data');
    }

    if (changes.departmentId != undefined) {
        await assertDepartmentInOrganization(changes.departmentId, organizationId);
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const current = await lockEmployee(connection, employeeId, organizationId);
        const isNewStatus = changes.status !== undefined && changes.status !== current.status;

        if (isNewStatus && current.status === 'Invited') {
            throw new HttpError(409, 'The status can be changed once they accept their invitation');
        }

        if (isNewStatus && changes.status === 'Exited') {
            // Exited people can't log in, so this would lock everyone out of managing access
            if (current.role === 'organization_admin') {
                throw new HttpError(409, 'The organization admin cannot be marked as exited');
            }

            await removeAdminAccess(connection, current, actorRole);
        }

        await connection.execute(
            `UPDATE employees SET ${updates.join(', ')} WHERE id=? AND organization_id=?`,
            [...values, employeeId, organizationId]
        );

        if (isNewStatus) {
            await logActivity(connection, {
                userId: actorId,
                action: 'employee_status_changed',
                description: `${changes.name ?? current.name} was moved from ${current.status} to ${changes.status}`,
                entityType: 'employee',
                entityId: employeeId
            });
        }

        await connection.commit();
    } catch (err) {
        await connection.rollback();

        if (err.code === 'ER_DUP_ENTRY') {
            throw new HttpError(409, 'An employee with this email already exists');
        }

        throw err;
    } finally {
        connection.release();
    }

    // Without the NIN and bank details, which not everyone who can edit may see
    const [[employee]] = await pool.execute(
        `SELECT ${EMPLOYEE_FIELDS} FROM ${EMPLOYEE_TABLES} WHERE e.id = ? AND e.organization_id = ?`,
        [employeeId, organizationId]
    );

    return employee;
};

export const deleteEmployee = async ({ employeeId, organizationId, actorRole }) => {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const employee = await lockEmployee(connection, employeeId, organizationId);

        await removeAdminAccess(connection, employee, actorRole);
        await connection.execute('DELETE FROM employees WHERE id = ?', [employeeId]);

        await connection.commit();
    } catch (err) {
        await connection.rollback();

        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            throw new HttpError(409, 'Cannot delete employee because related records exist');
        }

        throw err;
    } finally {
        connection.release();
    }
};
