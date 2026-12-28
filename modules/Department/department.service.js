import pool from '../../config/database/db.js';
import logActivity from '../../utils/activityLogger.js';
import { HttpError } from '../../utils/httpError.js';

export const createDepartment = async ({
    name,
    description,
    status,
    managerId,
    organizationId,
    userId
}) => {
    let connection;
    let transactionStarted = false;

    try {
        connection = await pool.getConnection();

        const [organizationResult] = await connection.execute("SELECT id FROM organizations WHERE id=?", [organizationId]);

        if (organizationResult.length === 0) {
            throw new HttpError(400, 'Organization does not exist');
        }

        if (managerId !== null) {
            const [managerResult] = await connection.execute(
                `SELECT e.id
                 FROM employees e
                 WHERE e.id = ? AND e.organization_id = ?`,
                [managerId, organizationId]
            );

            if (managerResult.length === 0) {
                throw new HttpError(400, 'Manager must be an employee in your organization');
            }
        }

        await connection.beginTransaction();
        transactionStarted = true;

        const [results] = await connection.execute(
            `INSERT INTO department
                (name, description, status, manager_id, organization_id)
             VALUES (?, ?, ?, ?, ?)`,
            [name, description, status, managerId, organizationId]
        );

        if (results.affectedRows !== 1) {
            throw new HttpError(500, 'Failed to create department record');
        }

        await logActivity(connection, {
            userId,
            action: 'department_created',
            description: `Department "${name}" created`,
            entityType: 'department',
            entityId: results.insertId
        });

        await connection.commit();
        transactionStarted = false;

        return { id: results.insertId, name };
    } catch (err) {
        if (transactionStarted) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                throw new AggregateError(
                    [err, rollbackError],
                    'Department creation failed and the transaction could not be rolled back'
                );
            }
        }

        if (err.code === 'ER_DUP_ENTRY') {
            throw new HttpError(409, 'A department with this name already exists in your organization');
        }

        throw err;
    } finally {
        connection?.release();
    }
};

export const findDepartments = async (organizationId) => {
    const [departments] = await pool.execute(
        `SELECT d.id, d.name, d.description, d.status, d.manager_id,
                manager_employee.name AS manager,
                COUNT(e.id) AS employee_number
         FROM department d
         LEFT JOIN employees e ON e.department_id = d.id AND e.organization_id = d.organization_id
         LEFT JOIN employees manager_employee ON manager_employee.id = d.manager_id
            AND manager_employee.organization_id = d.organization_id
         WHERE d.organization_id = ?
         GROUP BY d.id, d.name, d.description, d.status, d.manager_id, manager_employee.name`,
        [organizationId]
    );

    return departments;
};

export const findDepartmentById = async (departmentId, organizationId) => {
    const [departments] = await pool.execute('SELECT id, name FROM department WHERE id=? AND organization_id=?', [departmentId, organizationId]);

    if (departments.length === 0) {
        throw new HttpError(404, 'Department does not exist');
    }

    return departments[0];
};

export const updateDepartment = async ({ departmentId, organizationId, name }) => {
    const [results] = await pool.execute('UPDATE department SET name=? WHERE id=? AND organization_id=?', [name, departmentId, organizationId]);

    if (results.affectedRows === 0) {
        throw new HttpError(404, 'Department Not Found');
    }

    const [department] = await pool.execute('SELECT name FROM department WHERE id=? AND organization_id=? LIMIT 1', [departmentId, organizationId]);

    return department;
};
