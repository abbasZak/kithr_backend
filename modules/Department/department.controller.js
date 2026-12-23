import * as departmentService from './department.service.js';

const ALLOWED_STATUS = ['Active', 'Inactive'];

export const createDepartment = async (req, res, next) => {
    try {
        const { name, description, status, manager_id } = req.body;
        const cleanName = typeof name === 'string' ? name.trim() : '';
        const cleanDescription = typeof description === 'string' ? description.trim() : '';
        const organizationId = req.user.organization_id;
        const cleanStatus = typeof status === 'string' ? status.trim() : '';
        const managerId = manager_id === undefined || manager_id === null || manager_id === ''
            ? null
            : Number(manager_id);

        if (!cleanName) {
            return res.status(400).json({
                message: 'Please provide a valid department info'
            });
        }

        if (managerId !== null && (!Number.isInteger(managerId) || managerId <= 0)) {
            return res.status(400).json({
                message: 'Manager is invalid'
            });
        }

        if (!ALLOWED_STATUS.includes(cleanStatus)) {
            return res.status(400).json({
                message: 'Invalid Status'
            });
        }

        const department = await departmentService.createDepartment({
            name: cleanName,
            description: cleanDescription,
            status: cleanStatus,
            managerId,
            organizationId,
            userId: req.user.id
        });

        return res.status(201).json({
            message: 'Department Created Successfully',
            department
        });
    } catch (err) {
        next(err);
    }
};

export const getDepartments = async (req, res, next) => {
    try {
        const departments = await departmentService.findDepartments(req.user.organization_id);

        return res.status(200).json({
            message: 'Departments Retrieved Successfully',
            department: departments
        });
    } catch (err) {
        next(err);
    }
};

export const editDepartment = async (req, res, next) => {
    try {
        const id = Number.parseInt(req.params.id, 10);

        if (Number.isNaN(id) || id <= 0) {
            return res.status(400).json({ message: 'Department id is not avalible' });
        }

        const { name } = req.body;
        const cleanName = typeof name === 'string' ? name.trim() : '';

        if (!cleanName) {
            return res.status(400).json({
                message: 'Invalid Department Name'
            });
        }

        const department = await departmentService.updateDepartment({
            departmentId: id,
            organizationId: req.user.organization_id,
            name: cleanName
        });

        return res.status(200).json({
            message: 'Department updated Successfully',
            dapartment: department
        });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'A department with this name already exists in your organization'
            });
        }

        next(err);
    }
};

export const getDepatmentById = async (req, res, next) => {
    try {
        const departmentId = parseInt(req.params.id);

        if (Number.isNaN(departmentId) || departmentId <= 0) {
            return res.status(400).json({
                message: 'Invalid Department Id'
            });
        }

        const department = await departmentService.findDepartmentById(departmentId, req.user.organization_id);

        return res.status(200).json({
            message: 'Department details retrieved successfully',
            department
        });
    } catch (err) {
        next(err);
    }
};
