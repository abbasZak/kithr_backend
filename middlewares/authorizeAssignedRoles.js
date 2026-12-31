import { findUserAccess } from '../modules/Role/role.service.js';
import { ADMIN_ROLES } from './authorizeMiddleware.js';

// Admins and HR can do everything. Anyone else needs a role, assigned by the
// organization admin, that has at least one of these permissions.
// Looked up on every request, so a removed role stops working immediately.
export const authorizePermissions = (...anyOf) => async (req, res, next) => {
    try {
        if (ADMIN_ROLES.includes(req.user.role)) return next();

        const { permissions } = await findUserAccess(req.user);

        if (!anyOf.some((permission) => permissions.includes(permission))) {
            return res.status(403).json({ message: 'You do not have permission to do this' });
        }

        next();
    } catch (err) {
        next(err);
    }
};
