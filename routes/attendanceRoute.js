import express from 'express';
import { createAttendance, getAttendanceById 
    , getAttendance
} from '../controllers/attendanceController.js';

const router = express.Router();

router.post('/', createAttendance);
router.get('/', getAttendance)
router.get('/:id', getAttendanceById);

export default router;