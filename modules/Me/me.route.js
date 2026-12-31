import express from 'express';
import { authorizeRoles } from '../../middlewares/authorizeMiddleware.js';
import {
    onboardMe,
    loadOwnEmployee,
    getMyProfile,
    getMyAttendance,
    checkInMe,
    checkOutMe,
    getMyLeaveBalances,
    getMyLeaveRequests,
    createMyLeaveRequest,
    cancelMyLeaveRequest
} from './me.controller.js';

const router = express.Router();

// Before loadOwnEmployee, because the record doesn't exist yet. Employees are
// invited by an admin instead, so only admins and HR can create their own.
router.post('/onboard', authorizeRoles('hr', 'admin', 'organization_admin'), onboardMe);

// The employee always comes from the login, never from the request,
// so nobody can reach another person's records through these routes.
router.use(loadOwnEmployee);

router.get('/', getMyProfile);

router.get('/attendance', getMyAttendance);
router.post('/attendance/check-in', checkInMe);
router.post('/attendance/check-out', checkOutMe);

router.get('/leave-balances', getMyLeaveBalances);
router.get('/leave-requests', getMyLeaveRequests);
router.post('/leave-requests', createMyLeaveRequest);
router.patch('/leave-requests/:leaveRequestId/cancel', cancelMyLeaveRequest);

export default router;
