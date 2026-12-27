import express from 'express';
import { createLeaveTypeAdmin, getLeaveTypes 
    , createLeaveRequests
} 
from './leave.controller.js';
import { authorizeRoles } from '../../middlewares/authorizeMiddleware.js';

const router = express.Router();

// Leave type routes
router.post('/leave-type', authorizeRoles('hr', 'admin', 'organization_admin'), createLeaveTypeAdmin);
router.get('/leave-type', getLeaveTypes);

//Leave Requests routes http://localhost:3000/api/leave/leave-requests
router.post('/leave-requests', createLeaveRequests)



export default router;