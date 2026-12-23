import * as employeeService from './employee.service.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[0-9\s\-()]{7,20}$/;

export const createEmployee = async (req, res, next) => {
    try {
        const { name, email, phone, department_id } = req.body;

        const cleanName = typeof name === 'string' ? name.trim() : '';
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

        const employee = await employeeService.createEmployee({
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            departmentId: deptId,
            organizationId: req.user.organization_id,
            userId: req.user.id
        });

        return res.status(201).json({
            message: 'Employee created successfully',
            employee
        });
    } catch (err) {
        next(err);
    }
};

export const getEmployee = async (req, res, next) => {
    try {
        const parsedPage = Number.parseInt(req.query.page, 10);
        const parsedLimit = Number.parseInt(req.query.limit, 10);
        const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

        const page = Number.isNaN(parsedPage) ? 1 : Math.max(1, parsedPage);
        const limit = Number.isNaN(parsedLimit)
            ? 10
            : Math.min(100, Math.max(1, parsedLimit));

        const { employees, total } = await employeeService.findEmployees({
            organizationId: req.user.organization_id,
            search,
            page,
            limit
        });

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

        if (Number.isNaN(employeeId) || employeeId <= 0) {
            return res.status(400).json({ message: 'Employee id is not avalible' });
        }

        const employee = await employeeService.updateEmployee({
            employeeId,
            organizationId: req.user.organization_id,
            changes: req.body
        });

        return res.status(200).json({
            message: 'Updated Successfully',
            data: employee
        });
    } catch (err) {
        next(err);
    }
};

export const deleteEmployee = async (req, res, next) => {
    try {
        const employeeId = Number.parseInt(req.params.id);

        if (Number.isNaN(employeeId) || employeeId <= 0) {
            return res.status(400).json({
                message: 'Invalid Employee id'
            });
        }

        await employeeService.deleteEmployee(employeeId, req.user.organization_id);

        return res.status(200).json({
            message: 'Employees Deleted Successfully'
        });
    } catch (err) {
        next(err);
    }
};

export const getEmployeeById = async (req, res, next) => {
    try {
        const employeeId = Number.parseInt(req.params.id);

        if (Number.isNaN(employeeId) || employeeId <= 0) {
            return res.status(400).json({
                message: 'Invalid employee ID'
            });
        }

        const employee = await employeeService.findEmployeeById(employeeId, req.user.organization_id);

        return res.status(200).json({
            message: 'Employee retrieved succesful',
            data: employee
        });
    } catch (err) {
        next(err);
    }
};
