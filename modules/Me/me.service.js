import pool from '../../config/database/db.js';
import { HttpError } from '../../utils/httpError.js';
import logActivity from '../../utils/activityLogger.js';
import { assertDepartmentInOrganization } from '../Employee/employee.service.js';
import { buildDetailsUpdate, toDetailsError } from '../Employee/employeeDetails.js';

// Gives an admin their own employee record. Their login and role stay the same.
export const createOwnEmployee = async ({ user, phone, departmentId, details }) => {
    if (departmentId !== null) {
        await assertDepartmentInOrganization(departmentId, user.organization_id);
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Locks the login so a double click can't create two records
        await connection.execute('SELECT id FROM Users WHERE id = ? FOR UPDATE', [user.id]);

        const [matches] = await connection.execute(
            `SELECT id, user_id, organization_id FROM employees
             WHERE user_id = ? OR email = ?
             FOR UPDATE`,
            [user.id, user.email]
        );

        if (matches.some((employee) => employee.user_id === user.id)) {
            throw new HttpError(409, 'You already have an employee profile');
        }

        // Emails are unique across organizations. A record with this email can only be
        // claimed if it's in this organization and nobody uses it yet.
        const [existing] = matches;

        if (existing && (existing.user_id !== null || existing.organization_id !== user.organization_id)) {
            throw new HttpError(409, 'Another employee already uses your email address');
        }

        let employeeId = existing?.id;

        if (!employeeId) {
            const [result] = await connection.execute(
                'INSERT INTO employees (name, email, organization_id) VALUES (?, ?, ?)',
                [user.name, user.email, user.organization_id]
            );
            employeeId = result.insertId;
        }

        const { assignments, values } = buildDetailsUpdate(details);

        await connection.execute(
            `UPDATE employees
             SET user_id = ?, status = 'Active', phone = ?, department_id = ?, ${assignments}
             WHERE id = ?`,
            [user.id, phone, departmentId, ...values, employeeId]
        );

        await logActivity(connection, {
            userId: user.id,
            action: 'employee_created',
            description: `${user.name} set up their own employee profile`,
            entityType: 'employee',
            entityId: employeeId
        });

        await connection.commit();
    } catch (err) {
        await connection.rollback();
        throw toDetailsError(err);
    } finally {
        connection.release();
    }
};

export const findOwnEmployee = async (userId, organizationId) => {
    const [employees] = await pool.execute(
        `SELECT e.id, e.name, e.email, d.name AS department_name
         FROM employees e
         LEFT JOIN department d ON d.id = e.department_id
         WHERE e.user_id = ? AND e.organization_id = ?
         LIMIT 1`,
        [userId, organizationId]
    );

    if (employees.length === 0) {
        throw new HttpError(404, 'Your account is not linked to an employee record. Please contact HR.');
    }

    return employees[0];
};
