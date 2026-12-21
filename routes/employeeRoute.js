import express from 'express';
import { createEmployee, getEmployee, 
    updateEmployee, deleteEmployee, getEmployeeById } 
from '../controllers/employeeController.js';

const router = express.Router();

router.post('/', createEmployee);
router.get('/', getEmployee);
router.get('/:id', getEmployeeById)
router.patch('/:id', updateEmployee);
router.delete('/:id', deleteEmployee)

export default router;