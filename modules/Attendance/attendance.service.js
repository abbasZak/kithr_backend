import pool from '../../config/database/db.js';
import logActivity from '../../utils/activityLogger.js';
import { HttpError } from '../../utils/httpError.js';

export const parseTimestamp = (value) => {
    if (value === undefined || value === null || value === '') {
        return { provided: false, date: null };
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return { provided: true, invalid: true, date: null };
    }
    return { provided: true, invalid: false, date };
};

const findEmployeeName = async (connection, employeeId, organizationId) => {
    const [employees] = await connection.execute(
        'SELECT id, name FROM employees WHERE id = ? AND organization_id = ?',
        [employeeId, organizationId]
    );

    if (employees.length === 0) {
        throw new HttpError(404, 'Employee does not exist');
    }

    return employees[0].name;
};

export const checkIn = async ({ employeeId, organizationId, checkInTime, userId }) => {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const employeeName = await findEmployeeName(connection, employeeId, organizationId);

        // Check existing attendance
        const [existingAttendance] = await connection.execute(
            `SELECT id FROM attendance
             WHERE employee_id = ?
             AND check_in >= CURDATE()
             AND check_in < CURDATE() + INTERVAL 1 DAY
             FOR UPDATE`,
            [employeeId]
        );

        if (existingAttendance.length > 0) {
            throw new HttpError(409, 'Attendance already set for today');
        }

        // Create attendance
        const [results] = await connection.execute(
            `INSERT INTO attendance
             (employee_id, check_in)
             VALUES (?, ?)`,
            [employeeId, checkInTime]
        );

        // Record activity
        await logActivity(connection, {
            userId,
            action: 'attendance_check_in',
            description: `${employeeName} checked in`,
            entityType: 'attendance',
            entityId: results.insertId
        });

        await connection.commit();

        return {
            id: results.insertId,
            employee_id: employeeId,
            check_in: checkInTime
        };
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};

export const checkOut = async ({ employeeId, organizationId, userId }) => {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const employeeName = await findEmployeeName(connection, employeeId, organizationId);

        // Find today's attendance record
        const [attendance] = await connection.execute(
            `SELECT id, check_in, check_out
             FROM attendance
             WHERE employee_id = ?
             AND check_in >= CURDATE()
             AND check_in < CURDATE() + INTERVAL 1 DAY
             FOR UPDATE`,
            [employeeId]
        );

        if (attendance.length === 0) {
            throw new HttpError(404, 'No check-in record found for today');
        }

        const attendanceRecord = attendance[0];

        if (attendanceRecord.check_out !== null) {
            throw new HttpError(409, 'Employee has already checked out');
        }

        // Update attendance
        await connection.execute(
            `UPDATE attendance
             SET check_out = NOW()
             WHERE id = ?`,
            [attendanceRecord.id]
        );

        // Record activity
        await logActivity(connection, {
            userId,
            action: 'attendance_check_out',
            description: `${employeeName} checked out`,
            entityType: 'attendance',
            entityId: attendanceRecord.id
        });

        await connection.commit();

        return {
            id: attendanceRecord.id,
            employee_id: employeeId,
            check_in: attendanceRecord.check_in,
            check_out: new Date()
        };
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};

export const findAttendance = async (organizationId) => {
    const [attendances] = await pool.execute(
        `SELECT a.employee_id, a.check_in, a.check_out
         FROM attendance a
         INNER JOIN employees e ON e.id = a.employee_id
         WHERE e.organization_id = ?`,
        [organizationId]
    );

    return attendances;
};

export const findAttendanceById = async (attendanceId, organizationId) => {
    const [attendances] = await pool.execute(
        `SELECT a.id, a.employee_id, a.check_in, a.check_out
         FROM attendance a
         INNER JOIN employees e ON e.id = a.employee_id
         WHERE a.id = ? AND e.organization_id = ?`,
        [attendanceId, organizationId]
    );

    if (attendances.length === 0) {
        throw new HttpError(404, 'Attendance does not exists');
    }

    return attendances[0];
};
