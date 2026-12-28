import express from 'express';
import { getDashboardStats, getRecentActivities, getAttendanceRecord } 
from './dashboard.controller.js';

const router = express.Router();

router.get('/stats', getDashboardStats);
router.get('/recent-activities', getRecentActivities)
router.get('/attendance/today', getAttendanceRecord)

export default router;