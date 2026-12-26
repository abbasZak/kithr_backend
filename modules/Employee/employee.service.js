import pool from '../../config/database/db.js';
import logActivity from '../../utils/activityLogger.js';
import { HttpError } from '../../utils/httpError.js';
import crypto from 'node:crypto';
import { sendMails } from '../../config/mailer/mailer.js';
import { buildEmployeeInviteEmail } from '../../config/mailer/templates/employee-invite.js';

const UPDATABLE_COLUMNS = {
    name: 'name',
    email: 'email',
    phone: 'phone',
    departmentId: 'department_id'
};

// Listed explicitly so the password column is never sent to a client.
const EMPLOYEE_FIELDS = `
    e.id,
    e.name,
    e.email,
    e.phone,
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

            if (existing.status === 'Active') {
                throw new HttpError(400, 'Employee is already Active');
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

const assertDepartmentInOrganization = async (departmentId, organizationId) => {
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

export const findEmployees = async ({ organizationId, search, page, limit }) => {
    const offset = (page - 1) * limit;
    const searchClause = search ? 'AND (e.name LIKE ? OR e.email LIKE ?)' : '';
    const searchParams = search ? [`%${search}%`, `%${search}%`] : [];

    const [[{ total }]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM employees e
         WHERE e.organization_id = ? ${searchClause}`,
        [organizationId, ...searchParams]
    );

    const [employees] = await pool.execute(
        `SELECT ${EMPLOYEE_FIELDS}
         FROM ${EMPLOYEE_TABLES}
         WHERE e.organization_id = ? ${searchClause}
         ORDER BY e.id ASC
         LIMIT ? OFFSET ?`,
        [organizationId, ...searchParams, limit, offset]
    );

    return { employees, total };
};

export const findEmployeeById = async (employeeId, organizationId) => {
    const [employees] = await pool.execute(
        `SELECT ${EMPLOYEE_FIELDS}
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

export const updateEmployee = async ({ employeeId, organizationId, changes }) => {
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

    try {
        const [result] = await pool.execute(
            `UPDATE employees SET ${updates.join(', ')} WHERE id=? AND organization_id=?`,
            [...values, employeeId, organizationId]
        );

        if (result.affectedRows === 0) {
            throw new HttpError(404, 'Employee Not Found');
        }
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            throw new HttpError(409, 'An employee with this email already exists');
        }

        throw err;
    }

    return findEmployeeById(employeeId, organizationId);
};

export const deleteEmployee = async (employeeId, organizationId) => {
    try {
        const [result] = await pool.execute('DELETE FROM employees WHERE id=? AND organization_id=?', [employeeId, organizationId]);

        if (result.affectedRows === 0) {
            throw new HttpError(404, 'Employees Does Not Exists');
        }
    } catch (err) {
        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            throw new HttpError(409, 'Cannot delete employee because related records exist');
        }

        throw err;
    }
};
