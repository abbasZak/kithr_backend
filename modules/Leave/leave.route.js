import express from 'express';
import { createLeaveTypeAdmin, getLeaveTypes } from './leave.controller.js';
import { authorizeRoles } from '../../middlewares/authorizeMiddleware.js';
const router = express.Router();

router.post('/leave-type', authorizeRoles('hr', 'admin', 'organization_admin'), createLeaveTypeAdmin);
router.get('/leave-type', getLeaveTypes);

export default router;