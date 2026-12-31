import * as attendanceService from '../Attendance/attendance.service.js';
import { createLeaveRequests, getLeaveBalances } from '../Leave/leave.controller.js';
import { cancelLeaveRequest, findEmployeeLeaveRequests } from '../Leave/leave.service.js';
import { parseEmployeeDetails, PHONE_REGEX } from '../Employee/employeeDetails.js';
import { createOwnEmployee, findOwnEmployee } from './me.service.js';

export const onboardMe = async (req, res, next) => {
    try {
        const { phone, departmentId = null, details: rawDetails } = req.body ?? {};
        const cleanPhone = typeof phone === 'string' ? phone.trim() : '';

        // An organization may not have any departments yet, so this can be left out
        if (departmentId !== null && (!Number.isInteger(departmentId) || departmentId <= 0)) {
            return res.status(400).json({ success: false, message: 'Choose a valid department' });
        }

        if (!PHONE_REGEX.test(cleanPhone)) {
            return res.status(400).json({ success: false, message: 'Valid phone number is required' });
        }

        const { details, problem } = parseEmployeeDetails(rawDetails);

        if (problem) {
            return res.status(400).json({ success: false, message: problem });
        }

        await createOwnEmployee({ user: req.user, phone: cleanPhone, departmentId, details });

        return res.status(201).json({
            success: true,
            message: 'Your employee profile is ready',
            data: await findOwnEmployee(req.user.id, req.user.organization_id)
        });
    } catch (err) {
        next(err);
    }
};

export const loadOwnEmployee = async (req, res, next) => {
    try {
        req.employee = await findOwnEmployee(req.user.id, req.user.organization_id);
        next();
    } catch (err) {
        next(err);
    }
};

export const getMyProfile = (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Profile retrieved successfully',
        data: req.employee
    });
};

export const getMyAttendance = async (req, res, next) => {
    try {
        const { month } = req.query;

        if (typeof month !== 'string' || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) {
            return res.status(400).json({
                success: false,
                message: 'Month must use YYYY-MM format'
            });
        }

        const attendance = await attendanceService.findEmployeeAttendance(req.employee.id, month);

        return res.status(200).json({
            success: true,
            message: 'Attendance retrieved successfully',
            data: attendance
        });
    } catch (err) {
        next(err);
    }
};

export const checkInMe = async (req, res, next) => {
    try {
        // Always the server's time, so an employee can't backdate their arrival
        const attendance = await attendanceService.checkIn({
            employeeId: req.employee.id,
            organizationId: req.user.organization_id,
            checkInTime: new Date(),
            userId: req.user.id
        });

        return res.status(201).json({
            success: true,
            message: 'Checked in successfully',
            data: attendance
        });
    } catch (err) {
        next(err);
    }
};

export const checkOutMe = async (req, res, next) => {
    try {
        const attendance = await attendanceService.checkOut({
            employeeId: req.employee.id,
            organizationId: req.user.organization_id,
            userId: req.user.id
        });

        return res.status(200).json({
            success: true,
            message: 'Checked out successfully',
            data: attendance
        });
    } catch (err) {
        next(err);
    }
};

export const getMyLeaveBalances = (req, res, next) => {
    req.params.employeeId = req.employee.id;
    return getLeaveBalances(req, res, next);
};

export const getMyLeaveRequests = async (req, res, next) => {
    try {
        const leaveRequests = await findEmployeeLeaveRequests(req.employee.id);

        return res.status(200).json({
            success: true,
            message: 'Leave requests retrieved successfully',
            data: leaveRequests
        });
    } catch (err) {
        next(err);
    }
};

export const createMyLeaveRequest = (req, res, next) => {
    req.body = { ...req.body, employee_id: req.employee.id };
    return createLeaveRequests(req, res, next);
};

export const cancelMyLeaveRequest = async (req, res, next) => {
    try {
        const leaveRequestId = Number(req.params.leaveRequestId);

        if (!Number.isInteger(leaveRequestId) || leaveRequestId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid leave request ID'
            });
        }

        await cancelLeaveRequest({
            leaveRequestId,
            employeeId: req.employee.id,
            userId: req.user.id
        });

        return res.status(200).json({
            success: true,
            message: 'Leave request cancelled successfully'
        });
    } catch (err) {
        next(err);
    }
};
