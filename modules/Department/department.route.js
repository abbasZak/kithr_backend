import express from 'express';
import { createDepartment, getDepartments, 
    getDepatmentById, editDepartment  
} 
from './department.controller.js'

const router = express.Router();

router.post('/', createDepartment);
router.get('/', getDepartments);
router.get('/:id', getDepatmentById);
router.patch('/:id', editDepartment)

export default router;