import express from 'express';
import { createRole, getRole, getRoleById, updateRolesId } 
from './role.controller.js';

const router = express.Router();

router.post('/', createRole);
router.get('/', getRole);
router.get('/:id', getRoleById);
router.patch('/:id', updateRolesId)

export default router;