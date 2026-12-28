import * as roleService from './role.service.js';

export const createRole = async (req, res, next) => {
    try {
        const { name } = req.body;
        const cleanName = typeof name === 'string' ? name.trim() : '';

        if (!cleanName) {
            return res.status(400).json({
                message: 'Name is not formatted correctly'
            });
        }

        const role = await roleService.createRole({
            name: cleanName,
            organizationId: req.user.organization_id,
            userId: req.user.id
        });

        return res.status(201).json({
            message: 'Role Added Successfully',
            role
        });
    } catch (err) {
        next(err);
    }
};

export const getRole = async (req, res, next) => {
    try {
        const roles = await roleService.findRoles(req.user.organization_id);

        return res.status(200).json({
            message: 'Roles displayed successfully',
            roles
        });
    } catch (err) {
        next(err);
    }
};

export const getRoleById = async (req, res, next) => {
    try {
        const roleId = parseInt(req.params.id);

        if (Number.isNaN(roleId) || roleId <= 0) {
            return res.status(400).json({
                message: 'Invalid Role Id'
            });
        }

        const role = await roleService.findRoleById(roleId, req.user.organization_id);

        return res.status(200).json({
            message: 'Role Retrieved Successfully',
            role
        });
    } catch (err) {
        next(err);
    }
};

export const updateRolesId = async (req, res, next) => {
    try {
        const roleId = parseInt(req.params.id);

        if (Number.isNaN(roleId) || roleId <= 0) {
            return res.status(400).json({
                message: 'Invalid Role Id'
            });
        }

        const { name } = req.body;
        const cleanName = typeof name === 'string' ? name.trim() : '';

        if (!cleanName) {
            return res.status(400).json({
                message: 'Name is not formatted correctly'
            });
        }

        const role = await roleService.updateRole({
            roleId,
            organizationId: req.user.organization_id,
            name: cleanName
        });

        return res.status(200).json({
            message: 'Role Updated Successfully',
            role
        });
    } catch (err) {
        next(err);
    }
};
