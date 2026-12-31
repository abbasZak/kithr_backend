import express from 'express';
import { createAttendance, getAttendanceById 
    , getAttendance
} from './attendance.controller.js';
import { authorizePermissions } from '../../middlewares/authorizeAssignedRoles.js';
import { ADMIN_ROLES, authorizeRoles } from '../../middlewares/authorizeMiddleware.js';

const router = express.Router();

router.post('/', authorizeRoles(...ADMIN_ROLES), createAttendance);
// The dashboard shows today's attendance
router.get('/', authorizePermissions('attendance.view', 'dashboard.view'), getAttendance);
router.get('/:id', authorizePermissions('attendance.view'), getAttendanceById);

export default router;