import express from 'express';
import { createLeaveTypeAdmin, getLeaveTypes
    , createLeaveRequests, updateLeaveTypeAdmin
    , getLeaveRequests, reviewLeaveRequestAdmin
    , getLeaveBalances
} 
from './leave.controller.js';
import { authorizePermissions } from '../../middlewares/authorizeAssignedRoles.js';
import { authorizeRoles } from '../../middlewares/authorizeMiddleware.js';

const router = express.Router();

// Leave type routes
router.post('/leave-type', authorizePermissions('leaveType.create'), createLeaveTypeAdmin);
router.get('/leave-type', getLeaveTypes);
router.patch('/leave-type/:leaveTypeId', authorizeRoles('hr', 'admin', 'organization_admin'), updateLeaveTypeAdmin);

//Leave Requests routes http://localhost:3000/api/leave/leave-requests
router.post('/leave-requests', createLeaveRequests)
router.get('/leave-requests', authorizePermissions('leaveRequest.view'), getLeaveRequests);
router.patch('/leave-requests/:leaveRequestId', authorizePermissions('leaveRequest.review'), reviewLeaveRequestAdmin);

// Leave balance routes (employees can only view their own)
router.get('/balances/:employeeId', getLeaveBalances);



export default router;