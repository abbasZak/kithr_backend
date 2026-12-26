import * as attendanceService from './attendance.service.js';

export const createAttendance = async (req, res, next) => {
    try {
        const { employee_id, check_in } = req.body;
        const cleanEmployeeId = Number(employee_id);

        if (!Number.isInteger(cleanEmployeeId) || cleanEmployeeId <= 0) {
            return res.status(400).json({
                message: 'Employee id is invalid'
            });
        }

        const parsedCheckIn = attendanceService.parseTimestamp(check_in);

        if (parsedCheckIn.invalid) {
            return res.status(400).json({
                message: 'Check-in has an invalid date/time format'
            });
        }

        const attendance = await attendanceService.checkIn({
            employeeId: cleanEmployeeId,
            organizationId: req.user.organization_id,
            checkInTime: parsedCheckIn.provided ? check_in : new Date(),
            userId: req.user.id
        });

        return res.status(201).json({
            message: 'Checked in successfully',
            attendance
        });
    } catch (err) {
        next(err);
    }
};

export const getAttendance = async (req, res, next) => {
    try {
        const { date } = req.query;
        if (date !== undefined && (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
            return res.status(400).json({
                message: 'Attendance date must use YYYY-MM-DD format'
            });
        }

        const attendances = await attendanceService.findAttendance(req.user.organization_id, date ?? null);
        return res.status(200).json({
            message: 'Attendance received successfully',
            attendance: attendances
        });
    } catch (err) {
        next(err);
    }
};

// eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MSwicm9sZSI6ImVtcGxveWVlIiwib3JnYW5pemF0aW9uX2lkIjoyLCJpYXQiOjE3OTgyODI1MjksImV4cCI6MTc5ODI4NjEyOX0.WC2qHY-oA7oQXbqhed2AL-QPiCOIAEgVGa0eBGZv7mA

export const getAttendanceById = async (req, res, next) => {
    try {
        const attendanceId = parseInt(req.params.id, 10);

        if (Number.isNaN(attendanceId) || attendanceId <= 0) {
            return res.status(400).json({
                message: 'Invalid Attendance Id'
            });
        }

        const attendance = await attendanceService.findAttendanceById(attendanceId, req.user.organization_id);

        return res.status(200).json({
            message: 'Attendance Retrieved Successfully',
            attendance
        });
    } catch (err) {
        next(err);
    }
};

export const checkOutEmployee = async (req, res, next) => {
    try {
        const employeeId = Number(req.params.employeeId);

        if (!Number.isInteger(employeeId) || employeeId <= 0) {
            return res.status(400).json({
                message: 'Employee id is invalid'
            });
        }

        const attendance = await attendanceService.checkOut({
            employeeId,
            organizationId: req.user.organization_id,
            userId: req.user.id
        });

        return res.status(200).json({
            message: 'Checked out successfully',
            attendance
        });
    } catch (err) {
        next(err);
    }
};
