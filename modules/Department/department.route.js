import express from 'express';
import { createDepartment, getDepartments, 
    getDepatmentById, editDepartment  
} 
from './department.controller.js'
import { authorizePermissions } from '../../middlewares/authorizeAssignedRoles.js';
import { ADMIN_ROLES, authorizeRoles } from '../../middlewares/authorizeMiddleware.js';

const router = express.Router();

router.post('/', authorizePermissions('department.create'), createDepartment);
// Also used to pick a department in the employee form
router.get('/', authorizePermissions('department.view', 'employees.create', 'employees.update'), getDepartments);
router.get('/:id', authorizePermissions('department.view'), getDepatmentById);
router.patch('/:id', authorizeRoles(...ADMIN_ROLES), editDepartment);

export default router;