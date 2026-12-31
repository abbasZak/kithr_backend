import express from 'express';
import { authorizeRoles } from '../../middlewares/authorizeMiddleware.js';
import {
    createRole, getRole, getRoleById, updateRolesId, deleteRole,
    getPermissions, getMembers, updateMemberAccess
} from './role.controller.js';

const router = express.Router();

// Only the organization admin, otherwise an admin could give themselves or others more access
router.use(authorizeRoles('organization_admin'));

// Before /:id, so these words aren't read as a role id
router.get('/permissions', getPermissions);
router.get('/members', getMembers);
router.put('/members/:userId', updateMemberAccess);

router.post('/', createRole);
router.get('/', getRole);
router.get('/:id', getRoleById);
router.patch('/:id', updateRolesId);
router.delete('/:id', deleteRole);

export default router;
