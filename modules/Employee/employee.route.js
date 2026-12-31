import express from 'express';
import { createEmployee, getEmployee, 
    updateEmployee, deleteEmployee, getEmployeeById } 
from './employee.controller.js';
import { authorizePermissions } from '../../middlewares/authorizeAssignedRoles.js';

const router = express.Router();

router.post('/', authorizePermissions('employees.create'), createEmployee);
// Also used to pick a manager when creating a department
router.get('/', authorizePermissions('employees.view', 'department.create'), getEmployee);
// Includes the NIN and bank details
router.get('/:id', authorizePermissions('employees.viewDetails'), getEmployeeById);
router.patch('/:id', authorizePermissions('employees.update'), updateEmployee);
router.delete('/:id', authorizePermissions('employees.delete'), deleteEmployee);

export default router;