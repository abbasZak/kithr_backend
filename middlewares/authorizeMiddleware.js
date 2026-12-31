import pool from '../config/database/db.js';

// These can do everything in the admin portal, except manage roles.
export const ADMIN_ROLES = ['organization_admin', 'admin', 'hr'];

export const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !req.user.role || !req.user.id) {
            return res.status(401).json({message: 'Unauthorized: No user role found'});
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: `Forbidden: Role '${req.user.role}' does not have access to this resource` 
            })
        }

        next();

    }
}

export const authorizeEmployeeAccess = async (req, res, next) => {
    const employeeId = Number(req.params.id);

    // 1. Validate employee ID
    if (!Number.isInteger(employeeId) || employeeId <= 0) {
        return res.status(400).json({
            message: 'Invalid employee ID'
        });
    }

    try {
        // 2. Find the employee record
        const [existingEmployees] = await pool.execute(
            `SELECT id, user_id, department_id
             FROM Employees
             WHERE id = ? AND organization_id = ?
             LIMIT 1`,
            [employeeId, req.user.organization_id]
        );

        const employee = existingEmployees[0];

        // 3. Check whether employee exists
        if (!employee) {
            message: 'Employee not found'
            return res.status(404).json({
            });
        }

        // 4. Allow admins and HR to access any employee record
        if (
            req.user.role === 'admin' ||
            req.user.role === 'organization_admin' ||
            req.user.role === 'hr'
        ) {
            req.employee = employee;
            return next();
        }

        // 5. Check whether the employee owns this record
        if (employee.user_id === req.user.id) {
            req.employee = employee;
            return next();
        }

        // 6. Deny access if neither condition is satisfied
        return res.status(403).json({
            message: 'You do not have permission to access this employee'
        });

    } catch (err) {
        next(err);
    }
};
