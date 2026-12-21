import pool from '../config/database/db.js';

export const createAttendance = async (req, res, next) => {
const connection = await pool.getConnection();

    try {
        const { employee_id, check_in } = req.body;
        const cleanEmployeeId = Number(employee_id);

        if (!Number.isInteger(cleanEmployeeId) || cleanEmployeeId <= 0) {
            return res.status(400).json({
                message: 'Employee id is invalid'
            });
        }

        const parsedCheckIn = parseTimestamp(check_in);

        if (parsedCheckIn.invalid) {
            return res.status(400).json({
                message: 'Check-in has an invalid date/time format'
            });
        }

        await connection.beginTransaction();

        // Check if employee exists
        const [employees] = await connection.execute(
            'SELECT id, name FROM employees WHERE id = ?',
            [cleanEmployeeId]
        );

        if (employees.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                message: 'Employee does not exist'
            });
        }

        const employeeName = employees[0].name;

        // Check existing attendance
        const [existingAttendance] = await connection.execute(
            `SELECT id FROM attendance
             WHERE employee_id = ?
             AND check_in >= CURDATE()
             AND check_in < CURDATE() + INTERVAL 1 DAY
             FOR UPDATE`,
            [cleanEmployeeId]
        );

        if (existingAttendance.length > 0) {
            await connection.rollback();

            return res.status(409).json({
                message: 'Attendance already set for today'
            });
        }

        const dbCheckIn = parsedCheckIn.provided
            ? check_in
            : new Date();

        // Create attendance
        const [results] = await connection.execute(
            `INSERT INTO attendance
             (employee_id, check_in)
             VALUES (?, ?)`,
            [cleanEmployeeId, dbCheckIn]
        );

        // Record activity
        await logActivity(connection, {
            userId: req.user.id,
            action: 'attendance_check_in',
            description: `${employeeName} checked in`,
            entityType: 'attendance',
            entityId: results.insertId
        });

        await connection.commit();

        return res.status(201).json({
            message: 'Checked in successfully',
            attendance: {
                id: results.insertId,
                employee_id: cleanEmployeeId,
                check_in: dbCheckIn
            }
        });

    } catch (err) {
        await connection.rollback();
        next(err);

    } finally {
        connection.release();
    }
};


export const getAttendance = async (req, res, next) => {
    try {
        const [attendances] = await pool.execute('SELECT employee_id, check_in, check_out FROM attendance');
        return res.status(200).json({
            message: 'Attendance received successfully',
            attendance: attendances[0]
        })
    } catch (err) {
        next(err);
    }
}

export const getAttendanceById = async (req, res, next) => {
    try {
        const attendanceId = parseInt(req.params.id, 10);

        if ( Number.isNaN(attendanceId) || !Number.isInteger(attendanceId) || attendanceId <= 0 ) {
            return res.status(400).json({
                message: 'Invalid Attendance Id'
            })
        }

        const [attendances] = await pool.execute('SELECT id, employee_id, check_in, check_out FROM attendance WHERE id=?', [attendanceId]);

        if (attendances.length === 0) {
            return res.status(404).json({
                message: 'Attendance does not exists'
            })
        }

        return res.status(200).json({
            message: 'Attendance Retrieved Successfully',
            attendance: attendances[0] 
        })

    } catch(err) {
        next(err);
    }
}


export const checkOutEmployee = async (req, res, next) => {
    const connection = await pool.getConnection();

    try {
        const employeeId = Number(req.params.employeeId);

        if (!Number.isInteger(employeeId) || employeeId <= 0) {
            return res.status(400).json({
                message: 'Employee id is invalid'
            });
        }

        await connection.beginTransaction();

        // Get employee
        const [employees] = await connection.execute(
            'SELECT id, name FROM employees WHERE id = ?',
            [employeeId]
        );

        if (employees.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                message: 'Employee does not exist'
            });
        }

        const employeeName = employees[0].name;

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
            await connection.rollback();

            return res.status(404).json({
                message: 'No check-in record found for today'
            });
        }

        const attendanceRecord = attendance[0];

        if (attendanceRecord.check_out !== null) {
            await connection.rollback();

            return res.status(409).json({
                message: 'Employee has already checked out'
            });
        }

        // Update atten dance
        await connection.execute(
            `UPDATE attendance
             SET check_out = NOW()
             WHERE id = ?`,
            [attendanceRecord.id]
        );

        // Record activity
        await logActivity(connection, {
            userId: req.user.id,
            action: 'attendance_check_out',
            description: `${employeeName} checked out`,
            entityType: 'attendance',
            entityId: attendanceRecord.id
        });

        await connection.commit();

        return res.status(200).json({
            message: 'Checked out successfully',
            attendance: {
                id: attendanceRecord.id,
                employee_id: employeeId,
                check_in: attendanceRecord.check_in,
                check_out: new Date()
            }
        });

    } catch (err) {
        await connection.rollback();
        next(err);

    } finally {
        connection.release();
    }
};
