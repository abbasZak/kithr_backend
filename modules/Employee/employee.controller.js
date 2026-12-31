import * as employeeService from './employee.service.js';
import { PHONE_REGEX } from './employeeDetails.js';
import { ASSIGNABLE_STATUSES, EMPLOYEE_STATUSES } from './employeeStatus.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const cleanText = (value) => (typeof value === 'string' ? value.trim() : '');

const cleanEmployee = ({ name, email, phone, departmentId }) => ({
    name: cleanText(name),
    email: cleanText(email).toLowerCase(),
    phone: cleanText(phone),
    departmentId: Number(departmentId)
});

const FIELD_CHECKS = {
    name: {
        isValid: (name) => name.length > 0 && name.length <= 120,
        message: 'Valid employee name is required'
    },
    email: {
        isValid: (email) => EMAIL_REGEX.test(email),
        message: 'Valid email address is required'
    },
    phone: {
        isValid: (phone) => PHONE_REGEX.test(phone),
        message: 'Valid phone number is required'
    },
    departmentId: {
        isValid: (departmentId) => Number.isInteger(departmentId) && departmentId > 0,
        message: 'Valid department_id is required'
    },
    status: {
        isValid: (status) => ASSIGNABLE_STATUSES.includes(status),
        message: `Status must be one of: ${ASSIGNABLE_STATUSES.join(', ')}`
    }
};

// Returns the message for the first invalid field, or undefined if all are valid.
const findInvalidField = (employee) => {
    const invalidField = Object.keys(employee).find(
        (field) => !FIELD_CHECKS[field].isValid(employee[field])
    );

    return invalidField && FIELD_CHECKS[invalidField].message;
};

export const createEmployee = async (req, res, next) => {
    try {
        const { name, email, phone, department_id } = req.body;
        const newEmployee = cleanEmployee({ name, email, phone, departmentId: department_id });
        const problem = findInvalidField(newEmployee);

        if (problem) {
            return res.status(400).json({ message: problem });
        }

        const organizationId = req.user.organization_id;
        const organizationName = await employeeService.findOrganizationName(organizationId);

        await employeeService.inviteEmployees({
            ...newEmployee,
            organizationId,
            organizationName,
            userId: req.user.id
        });

        return res.status(201).json({ message: 'Employee invited successfully' });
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

        const { status } = req.query;

        if (status && !EMPLOYEE_STATUSES.includes(status)) {
            return res.status(400).json({ message: 'Unknown employee status' });
        }

        const { employees, total, statusCounts } = await employeeService.findEmployees({
            organizationId: req.user.organization_id,
            search,
            status,
            page,
            limit
        });

        const totalPages = Math.ceil(total / limit);

        return res.status(200).json({
            message: 'Employees retrieved successfully',
            data: employees,
            statusCounts,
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

        const cleaned = { ...cleanEmployee(req.body), status: req.body.status };
        const changes = Object.fromEntries(
            Object.entries(cleaned).filter(([field]) => req.body[field] != undefined)
        );
        const problem = findInvalidField(changes);

        if (problem) {
            return res.status(400).json({ message: problem });
        }

        const employee = await employeeService.updateEmployee({
            employeeId,
            organizationId: req.user.organization_id,
            changes,
            actorId: req.user.id,
            actorRole: req.user.role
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

        await employeeService.deleteEmployee({
            employeeId,
            organizationId: req.user.organization_id,
            actorRole: req.user.role
        });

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
