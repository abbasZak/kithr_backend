import pool from '../config/database/db.js';

export const getDashboardStats = async (req, res, next) => {
  try {
    const organization_id = req?.user?.organization_id;
    const [
      [[employeeRow]],
      [[departmentRow]],
      [[attendanceCheckInRow]],
      [[attendanceCheckOutRow]],
      [[abentRow]],
      [[presentRow]]
    ] = await Promise.all([
      pool.execute('SELECT COUNT(*) AS total_employees FROM employees WHERE organization_id=?', [organization_id]),
      pool.execute('SELECT COUNT(*) AS total_departments FROM department'),
      pool.execute('SELECT COUNT(*) AS total_checkIn FROM attendance WHERE check_in IS NOT NULL AND Check_in >= CURDATE() AND Check_in < CURDATE() + INTERVAL 1 DAY'),
      pool.execute('SELECT COUNT(*) AS total_checkOut FROM attendance WHERE check_out IS NOT NULL AND Check_out >= CURDATE() AND Check_out < CURDATE() + INTERVAL 1 DAY'),
      pool.execute('SELECT COUNT(e.id) AS total_absent_today FROM employees e LEFT JOIN attendance a ON a.employee_id = e.id AND a.Check_in IS NOT NULL AND a.Check_in >= CURDATE() AND a.Check_in < CURDATE() + INTERVAL 1 DAY WHERE a.Id IS NULL;'),
      pool.execute('SELECT COUNT(DISTINCT e.id) AS total_present_today FROM employees e INNER JOIN attendance a ON a.employee_id = e.id AND a.check_in >= CURDATE() AND a.check_in < CURDATE() + INTERVAL 1 DAY;')
    ]);

    const totalEmployees = Number(employeeRow?.total_employees ?? 0);
    const totalDepartments = Number(departmentRow?.total_departments ?? 0);
    const totalCheckedIns = Number(attendanceCheckInRow?.total_checkIn ?? 0);
    const totalCheckedOuts = Number(attendanceCheckOutRow?.total_checkOut ?? 0)
    const totalAbsentToday = Number(abentRow?.total_absent_today ?? 0);
    const presentToday = Number(presentRow?.total_present_today ?? 0);

    return res.status(200).json({
      message: 'Dashboard stats retrieved successfully',
      total_employees: totalEmployees,
      total_departments: totalDepartments,
      total_checkIns: totalCheckedIns,
      total_checkOut: totalCheckedOuts,
      total_absent_today: totalAbsentToday,
      present_today: presentToday
    });
  } catch (err) {
    next(err);
  }
};

export const getRecentActivities = async (req, res, next) => {
  try {
    const [recentActivity] = await pool.execute(
      `SELECT id, user_id, action, description, entity_type, entity_id, created_at
       FROM activities
       ORDER BY created_at DESC
       LIMIT 20`
    );

    return res.status(200).json({
      message: 'Recent activities retrieved successfully',
      activities: recentActivity
    });
  } catch (err) {
    next(err);
  }
};

export const getAttendanceRecord = async (req, res, next) => {
  try {
    const [attendanceRecord] = await pool.execute("SELECT e.id AS employee_id, e.name, e.email, IFNULL(a.check_in, 'Not checked in') AS check_in, IFNULL(a.check_out, 'Not checked out') AS check_out, IF(a.id IS NULL, 'Not checked in', IF(a.check_out IS NULL, 'Checked in', 'Checked out')) AS attendance_status FROM employees e LEFT JOIN attendance a ON e.id = a.employee_id AND a.check_in IS NOT NULL AND a.check_in >= CURDATE() AND a.check_in < CURDATE() + INTERVAL 1 DAY ORDER BY e.name ASC;");
    return res.status(200).json({
      message: 'Attendance record gotten successfull',
      attendance: attendanceRecord
    })
  } catch (err) {
    next(err);
  }
}

