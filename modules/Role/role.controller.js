import * as roleService from './role.service.js';

const parseId = (value) => {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
};

// Returns { role } when everything is valid, or { problem } with the first message.
const parseRole = ({ name, description, permissions } = {}) => {
    const cleanName = typeof name === 'string' ? name.trim() : '';

    if (!cleanName || cleanName.length > 100) {
        return { problem: 'Role name is required, up to 100 characters' };
    }

    if (description != undefined && (typeof description !== 'string' || description.trim().length > 200)) {
        return { problem: 'Description should not be more than 200 characters' };
    }

    if (
        permissions !== undefined &&
        (!Array.isArray(permissions) || permissions.some((name) => typeof name !== 'string'))
    ) {
        return { problem: 'Permissions must be a list of permission names' };
    }

    return { role: { name: cleanName, description: description?.trim(), permissions } };
};

export const createRole = async (req, res, next) => {
    try {
        const { role: input, problem } = parseRole(req.body);

        if (problem) {
            return res.status(400).json({ message: problem });
        }

        const role = await roleService.createRole({
            ...input,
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
        const roleId = parseId(req.params.id);

        if (!roleId) {
            return res.status(400).json({ message: 'Invalid Role Id' });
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
        const roleId = parseId(req.params.id);

        if (!roleId) {
            return res.status(400).json({ message: 'Invalid Role Id' });
        }

        const { role: input, problem } = parseRole(req.body);

        if (problem) {
            return res.status(400).json({ message: problem });
        }

        const role = await roleService.updateRole({
            ...input,
            roleId,
            organizationId: req.user.organization_id,
            userId: req.user.id
        });

        return res.status(200).json({
            message: 'Role Updated Successfully',
            role
        });
    } catch (err) {
        next(err);
    }
};

export const deleteRole = async (req, res, next) => {
    try {
        const roleId = parseId(req.params.id);

        if (!roleId) {
            return res.status(400).json({ message: 'Invalid Role Id' });
        }

        await roleService.deleteRole({
            roleId,
            organizationId: req.user.organization_id,
            userId: req.user.id
        });

        return res.status(200).json({ message: 'Role Deleted Successfully' });
    } catch (err) {
        next(err);
    }
};

export const getPermissions = async (req, res, next) => {
    try {
        return res.status(200).json({
            message: 'Permissions retrieved successfully',
            permissions: await roleService.findPermissions()
        });
    } catch (err) {
        next(err);
    }
};

export const getMembers = async (req, res, next) => {
    try {
        const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));

        const { members, total } = await roleService.findMembers({
            organizationId: req.user.organization_id,
            search,
            page,
            limit
        });

        return res.status(200).json({
            message: 'Members retrieved successfully',
            data: members,
            pagination: {
                total,
                totalPages: Math.ceil(total / limit),
                currentPage: page
            }
        });
    } catch (err) {
        next(err);
    }
};

export const updateMemberAccess = async (req, res, next) => {
    try {
        const memberId = parseId(req.params.userId);
        const { isAdmin, roleIds } = req.body ?? {};

        if (!memberId) {
            return res.status(400).json({ message: 'Invalid user id' });
        }

        if (typeof isAdmin !== 'boolean') {
            return res.status(400).json({ message: 'isAdmin must be true or false' });
        }

        if (!Array.isArray(roleIds) || !roleIds.every((id) => Number.isInteger(id) && id > 0)) {
            return res.status(400).json({ message: 'roleIds must be a list of role ids' });
        }

        await roleService.updateMemberAccess({
            memberId,
            isAdmin,
            roleIds: [...new Set(roleIds)],
            organizationId: req.user.organization_id,
            userId: req.user.id
        });

        return res.status(200).json({ message: 'Access updated successfully' });
    } catch (err) {
        next(err);
    }
};
