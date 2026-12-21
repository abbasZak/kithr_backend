import pool from '../config/database/db.js';
import logActivity from '../utils/activityLogger.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[0-9\s\-()]{7,20}$/;

export const createEmployee = async (req, res, next) => {
    try {   
        const { name, email, phone, department_id } = req.body;

        const cleanName = typeof name === 'string' ? name.trim(): '';
        const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
        const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
        const deptId = Number(department_id);


        if (!cleanName || cleanName.length > 120) {
            return res.status(400).json({ message: 'Valid employee name is required' });
        }

        if (!EMAIL_REGEX.test(cleanEmail)) {
            return res.status(400).json({ message: 'Valid email address is required' });
        }

        if (!PHONE_REGEX.test(cleanPhone)) {
            return res.status(400).json({ message: 'Valid phone number is required' });
        }

        if (!Number.isInteger(deptId) || deptId <= 0) {
            return res.status(400).json({ message: 'Valid department_id is required' });
        }

        const [departments] = await pool.execute('SELECT id FROM department WHERE id = ?', [department_id]);
        
    
        if ( departments.length === 0 ) {
            return res.status(404).json({message: 'Department does not exists'});
        }
        const [result] = await pool.execute('INSERT INTO employees(name, email, phone, department_id) VALUES(?,?,?,?)', [name, email, phone, department_id]);

        if (result.affectedRows !== 1) {
            return res.status(500).json({ message: 'Failed to create employee record' });
        }

        await logActivity({
            userId: req.user.id,
            action: 'employee_created',
            description: `A new employee, ${cleanName}, was added`,
            entityType: 'employee',
            entityId: result.insertId
        });


        return res.status(201).json({
        message: 'Employee created successfully',
        employee: {
            id: result.insertId,
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            department_id: deptId,
        },
    });



    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ message: 'An employee with this email already exists' });
        }

        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(404).json({ message: 'Department does not exist' });
        }
        next(err);
    }
}

export const getEmployee = async (req, res, next) => {
    try {
        const organizationId = req.user?.organization_id;
        if (!organizationId) {
            return res.status(403).json({ message: 'User is not associated with an organization' });
        }

        const parsedPage = Number.parseInt(req.query.page, 10);
        const parsedLimit = Number.parseInt(req.query.limit, 10);
        const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

        const page = Number.isNaN(parsedPage) ? 1 : Math.max(1, parsedPage);
        const limit = Number.isNaN(parsedLimit)
            ? 10
            : Math.min(100, Math.max(1, parsedLimit));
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

        const totalPages = Math.ceil(total / limit);

        return res.status(200).json({
            message: 'Employees retrieved successfully',
            data: employees,
            pagination: {
                total,
                totalPages,
                currentPage: page,
                limit,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1
            }
        });
    } catch (err) {
        next(err);
    }
};

export const updateEmployee = async (req, res, next) => {
    try {
        const employeeId = Number.parseInt(req.params.id);

        if ( !Number.isNaN(employeeId) || employeeId <= 0  ) {
            return res.status(400).json({message: 'Employee id is not avalible'});
        }

        const ALLOWED_FIELDS = {
            name: 'name',
            email: 'email',
            departmentId: 'Department_id'
        };  

        const updates = [];
        const values = [];

        for (const [bodyKey, columnName] of Object.entries(ALLOWED_FIELDS)) {
            if ( Object.prototype.hasOwnProperty.call(req.body, bodyKey) && req.body[bodyKey] != undefined ) {
                updates.push(`${columnName} = ?`);
                values.push(req.body[bodyKey]);
            }
        }

        values.push(employeeId);

        if ( updates.length === 0 ) {
            return res.status(400).json({
                message: 'Update atleast one data'
            })
        }

        const [result] = await pool.execute(`UPDATE employees SET ${updates.Join(' ,')} WHERE id=?`, values);

        if ( result.affectedRows === 0 ) {
            return res.status(404).json({
                message: 'Employee Not Found'
            })
        }

        const [[updatedEmployee]] = await pool.query(
            `SELECT
                id,
                name,
                email,
                Department_id AS departmentId,
                phone
             FROM employees
             WHERE id = ?`,
            [id]
        );

        return res.status(200).json({
            message: 'Updated Successfully',
            data: updatedEmployee
        });
    
    } catch (err) {
        next(err);
    }
}

export const deleteEmployee = async (req, res, next) => {
    try {
        const employeeId = Number.parseInt(req.params.id);

        if (Number.isNaN(employeeId) || employeeId <= 0) {
            return res.status(400).json({
                message: 'Invalid Employee id'
            })
        }

        const [result] = await pool.execute('DELETE FROM employees WHERE id=?', [employeeId]);

        if (result.affectedRow === 0) {
            return res.status(404).json({
                message: 'Employees Does Not Exists'
            })
        }

        return res.status(200).json({
            message: 'Employees Deleted Successfully',
        })

    } catch (err) {
        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: 'Cannot delete employee because related records exist'
            });
        }
        next(err);
    }
}

export const getEmployeeById = async (req, res, next)  => {
    try {
        const employeeId = Number.parseInt(req.params.id);

        if ( Number.isNaN(employeeId) || employeeId <= 0 ) {
            return res.status(400).json({
                message: 'Invalid employee ID'
            })
        }

        const [employees] = await pool.execute('SELECT * FROM employees WHERE id=? LIMIT 1', [employeeId]);

        if ( employees.length === 0 ) {
           return res.status(404).json({
            message: 'Employee does not exist'
           })
        }

        return res.status(200).json({
            message: 'Employee retrieved succesful',
            data: employees[0]
        });

    } catch (err) {
        next(err);
    }
}