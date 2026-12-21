import pool from '../config/database/db.js';
import logActivity from '../utils/activityLogger.js';

export const createDepartment = async (req, res, next) => {
    const allowedStatus = ['Active', 'Inactive'];
    let connection;
    let transactionStarted = false;

    try {
        connection = await pool.getConnection();

        const { name, description, status, manager_id } = req.body;
        const cleanName = typeof name === 'string' ? name.trim() : '';
        const cleanDescription = typeof description === 'string' ? description.trim() : '';
        const organization_id = req.user?.organization_id;
        const cleanStatus = typeof status === 'string' ? status.trim() : '';
        const managerId = manager_id === undefined || manager_id === null || manager_id === ''
            ? null
            : Number(manager_id);

        if (!cleanName) {
            return res.status(400).json({
                message: 'Please provide a valid department info'
            });
        }

        if (!organization_id) {
            return res.status(400).json({
                message: 'Invalid Organization'
            })
        }

        if (managerId !== null && (!Number.isInteger(managerId) || managerId <= 0)) {
            return res.status(400).json({
                message: 'Manager is invalid'
            })
        }

        if ( !allowedStatus.includes(cleanStatus)) {
            return res.status(400).json({
                message: 'Invalid Status'
            })
        }



        const [organizationResult] = await connection.execute("SELECT id FROM organizations WHERE id=?", [organization_id]);

        if (organizationResult.length === 0) {
            return res.status(400).json({
                message: 'Organization does not exist'
            })
        }

        if (managerId !== null) {
            const [managerResult] = await connection.execute(
                `SELECT e.id
                 FROM employees e
                 WHERE e.id = ? AND e.organization_id = ?`,
                [managerId, organization_id]
            );

            if (managerResult.length === 0) {
                return res.status(400).json({
                    message: 'Manager must be an employee in your organization'
                });
            }
        }

        await connection.beginTransaction();
        transactionStarted = true;

        const [results] = await connection.execute(
            `INSERT INTO department
                (name, description, status, manager_id, organization_id)
             VALUES (?, ?, ?, ?, ?)`,
            [cleanName, cleanDescription, cleanStatus, managerId, organization_id]
        );

        if (results.affectedRows !== 1) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(500).json({
                message: 'Failed to create department record'
            });
        }

        await logActivity(connection, {
            userId: req.user.id,
            action: 'department_created',
            description: `Department "${cleanName}" created`,
            entityType: 'department',
            entityId: results.insertId
        });

        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            message: 'Department Created Successfully',
            department: {
                id: results.insertId,
                name: cleanName
            }
        });
    } catch (err) {
        if (connection && transactionStarted) {
            try {
                await connection.rollback();
                transactionStarted = false;
            } catch (rollbackError) {
                return next(new AggregateError(
                    [err, rollbackError],
                    'Department creation failed and the transaction could not be rolled back'
                ));
            }
        }

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'A department with this name already exists in your organization'
            });
        }

        return next(err);
    } finally {
        connection?.release();
    }
};

export const getDepartments = async (req, res, next) => {
    try {
        const [departments] = await pool.execute(
            `SELECT d.id, d.name, d.description, d.status, d.manager_id,
                    manager_employee.name AS manager,
                    COUNT(e.id) AS employee_number
             FROM department d
             LEFT JOIN employees e ON e.department_id = d.id
             LEFT JOIN employees manager_employee ON manager_employee.id = d.manager_id
             WHERE d.organization_id = ?
             GROUP BY d.id, d.name, d.description, d.status, d.manager_id, manager_employee.name`,
            [req.user.organization_id]
        );

        return res.status(200).json({
            message: 'Departments Retrieved Successfully',
            department: departments
        });
    } catch (err) {
        return next(err);
    }
}

export const editDepartment = async (req, res, next) => {
    try {
        const id = Number.parseInt(req.params.id, 10);

        if ( Number.isNaN(id) || id <= 0 || !Number.isInteger(id)  ) {
            return res.status(400).json({message: 'Department id is not avalible'});
        }

        const {name} = req.body;
        const cleanName = typeof name === 'string' ? name.trim() : '';

        if ( !cleanName ) {
            return res.status(400).json({
                message: 'Invalid Department Name'
            })
        }
        

        const [results] = await pool.execute('UPDATE department SET name=? WHERE id=?', [cleanName, id]);

        if (results.affectedRows === 0 ) {
            return res.status(404).json({
                message: 'Department Not Found'
            })
        }

        const [department] = await pool.execute('SELECT name FROM department WHERE id=? LIMIT 1', [id]);

        return res.status(200).json({
            message: 'Department updated Successfully',
            dapartment: department
        })
    } catch(err) {
        next(err);
    }
}

export const getDepatmentById = async (req, res, next) => {
    try {
        const departmentId = parseInt(req.params.id);

        if (Number.isNaN(departmentId) || departmentId <= 0 || !Number.isInteger(departmentId)) {
            return res.status(400).json({
                message: 'Invalid Department Id'
            })
        }

        const [departments] = await pool.execute('SELECT id, name FROM department WHERE id=?', [departmentId]);

        if (departments.length === 0 ) {
            return res.status(404).json({
                message: 'Department does not exist'
            })
        }

        return res.status(200).json({
            message: 'Department details retrieved successfully',
            department: departments[0]
        })


    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Department name already exists'
            });
        }
        next(err);
    }
}

