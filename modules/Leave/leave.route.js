import express from 'express';
import { createLeaveTypeAdmin, getLeaveTypes
    , createLeaveRequests, updateLeaveTypeAdmin
    , getLeaveRequests, reviewLeaveRequestAdmin
} 
from './leave.controller.js';
import { authorizeRoles } from '../../middlewares/authorizeMiddleware.js';

const router = express.Router();

// Leave type routes
router.post('/leave-type', authorizeRoles('hr', 'admin', 'organization_admin'), createLeaveTypeAdmin);
router.get('/leave-type', getLeaveTypes);
router.patch('/leave-type/:leaveTypeId', authorizeRoles('hr', 'admin', 'organization_admin'), updateLeaveTypeAdmin);

//Leave Requests routes http://localhost:3000/api/leave/leave-requests
router.post('/leave-requests', createLeaveRequests)
router.get('/leave-requests', authorizeRoles('hr', 'admin', 'organization_admin'), getLeaveRequests);
router.patch('/leave-requests/:leaveRequestId', authorizeRoles('hr', 'admin', 'organization_admin'), reviewLeaveRequestAdmin);



export default router;