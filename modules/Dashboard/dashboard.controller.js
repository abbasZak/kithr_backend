import * as dashboardService from './dashboard.service.js';

export const getDashboardStats = async (req, res, next) => {
  try {
    const stats = await dashboardService.getStats(req.user.organization_id);

    return res.status(200).json({
      message: 'Dashboard stats retrieved successfully',
      ...stats
    });
  } catch (err) {
    next(err);
  }
};

export const getRecentActivities = async (req, res, next) => {
  try {
    const activities = await dashboardService.findRecentActivities(req.user.organization_id);

    return res.status(200).json({
      message: 'Recent activities retrieved successfully',
      activities
    });
  } catch (err) {
    next(err);
  }
};

export const getAttendanceRecord = async (req, res, next) => {
  try {
    const attendance = await dashboardService.findTodayAttendance(req.user.organization_id);

    return res.status(200).json({
      message: 'Attendance record gotten successfull',
      attendance
    });
  } catch (err) {
    next(err);
  }
};
