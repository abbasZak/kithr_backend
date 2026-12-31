import pool from '../../config/database/db.js';

export const getStats = async (organizationId) => {
  const [
    [[employeeRow]],
    [[departmentRow]],
    [[attendanceCheckInRow]],
    [[attendanceCheckOutRow]],
    [[abentRow]],
    [[presentRow]],
    [[lateRow]]
  ] = await Promise.all([
    pool.execute("SELECT COUNT(*) AS total_employees FROM employees WHERE organization_id=? AND status <> 'Exited'", [organizationId]),
    pool.execute('SELECT COUNT(*) AS total_departments FROM department WHERE organization_id=?', [organizationId]),
    pool.execute('SELECT COUNT(*) AS total_checkIn FROM attendance a INNER JOIN employees e ON e.id = a.employee_id WHERE e.organization_id=? AND a.check_in >= CURDATE() AND a.check_in < CURDATE() + INTERVAL 1 DAY', [organizationId]),
    pool.execute('SELECT COUNT(*) AS total_checkOut FROM attendance a INNER JOIN employees e ON e.id = a.employee_id WHERE e.organization_id=? AND a.check_out >= CURDATE() AND a.check_out < CURDATE() + INTERVAL 1 DAY', [organizationId]),
    pool.execute("SELECT COUNT(e.id) AS total_absent_today FROM employees e LEFT JOIN attendance a ON a.employee_id = e.id AND a.Check_in IS NOT NULL AND a.Check_in >= CURDATE() AND a.Check_in < CURDATE() + INTERVAL 1 DAY WHERE a.id IS NULL AND e.organization_id=? AND e.status <> 'Exited'", [organizationId]),
    pool.execute('SELECT COUNT(DISTINCT e.id) AS total_present_today FROM employees e INNER JOIN attendance a ON a.employee_id = e.id AND a.check_in >= CURDATE() AND a.check_in < CURDATE() + INTERVAL 1 DAY WHERE e.organization_id=?', [organizationId]),
    pool.execute("SELECT COUNT(DISTINCT e.id) AS total_late_today FROM employees e INNER JOIN attendance a ON a.employee_id = e.id AND DATE(a.check_in) = CURDATE() AND TIME(a.check_in) > '09:00:00' WHERE e.organization_id=?", [organizationId])
  ]);

  const totalEmployees = Number(employeeRow?.total_employees ?? 0);
  const totalDepartments = Number(departmentRow?.total_departments ?? 0);
  const totalCheckedIns = Number(attendanceCheckInRow?.total_checkIn ?? 0);
  const totalCheckedOuts = Number(attendanceCheckOutRow?.total_checkOut ?? 0)
  const totalAbsentToday = Number(abentRow?.total_absent_today ?? 0);
  const presentToday = Number(presentRow?.total_present_today ?? 0);

  return {
    total_employees: totalEmployees,
    total_departments: totalDepartments,
    total_checkIns: totalCheckedIns,
    total_checkOut: totalCheckedOuts,
    total_absent_today: totalAbsentToday,
    present_today: presentToday,
    late_today: Number(lateRow?.total_late_today ?? 0)
  };
};

export const findRecentActivities = async (organizationId) => {
  const [recentActivity] = await pool.execute(
    `SELECT a.id, a.user_id, u.name AS user_name, a.action, a.description, a.entity_type, a.entity_id, a.created_at
     FROM activities a
     INNER JOIN Users u ON u.id = a.user_id
     WHERE u.organization_id = ?
     ORDER BY a.created_at DESC
     LIMIT 20`,
    [organizationId]
  );

  return recentActivity;
};

export const findTodayAttendance = async (organizationId) => {
  const [attendanceRecord] = await pool.execute("SELECT e.id AS employee_id, e.name, e.email, IFNULL(a.check_in, 'Not checked in') AS check_in, IFNULL(a.check_out, 'Not checked out') AS check_out, IF(a.id IS NULL, 'Not checked in', IF(a.check_out IS NULL, 'Checked in', 'Checked out')) AS attendance_status FROM employees e LEFT JOIN attendance a ON e.id = a.employee_id AND a.check_in IS NOT NULL AND a.check_in >= CURDATE() AND a.check_in < CURDATE() + INTERVAL 1 DAY WHERE e.organization_id = ? AND (e.status <> 'Exited' OR a.id IS NOT NULL) ORDER BY e.name ASC", [organizationId]);

  return attendanceRecord;
};
