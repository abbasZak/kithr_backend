import pool from '../../config/database/db.js';
import logActivity from '../../utils/activityLogger.js';
import { HttpError } from '../../utils/httpError.js';

const UPDATABLE_COLUMNS = {
    name: 'name',
    email: 'email',
    departmentId: 'Department_id'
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
        `SELECT
            e.id,
            e.name,
            e.email,
            e.department_id AS departmentId
         FROM employees e
         WHERE e.organization_id = ? ${searchClause}
         ORDER BY e.id ASC
         LIMIT ? OFFSET ?`,
        [organizationId, ...searchParams, limit, offset]
    );

    return { employees, total };
};

export const findEmployeeById = async (employeeId, organizationId) => {
    const [employees] = await pool.execute('SELECT * FROM employees WHERE id=? AND organization_id=? LIMIT 1', [employeeId, organizationId]);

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

    const [result] = await pool.execute(
        `UPDATE employees SET ${updates.join(', ')} WHERE id=? AND organization_id=?`,
        [...values, employeeId, organizationId]
    );

    if (result.affectedRows === 0) {
        throw new HttpError(404, 'Employee Not Found');
    }

    const [[updatedEmployee]] = await pool.query(
        `SELECT
            id,
            name,
            email,
            Department_id AS departmentId,
            phone
         FROM employees
         WHERE id = ? AND organization_id = ?`,
        [employeeId, organizationId]
    );

    return updatedEmployee;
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
