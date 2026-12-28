import {
    createLeaveType,
    findLeaveRequests,
    findLeaveTypes,
    insertLeaveRequest,
    reviewLeaveRequest,
    updateLeaveType
} from './leave.service.js';


export const createLeaveTypeAdmin = async (req, res, next) => {
    try {
        const { name, description, days_allowed, is_paid, is_active } = req.body;
        const organization_id = req.user.organization_id;
    
        const cleanName = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
        const cleanDescription = typeof description === 'string' ? description.trim() : '';
        const cleanOrganizationId = Number(organization_id);
        const cleanDaysAllowed =  Number(days_allowed);

        
        if (!cleanName) {
            return res.status(400).json({
                success: false,
                message: 'Name field is compulsory'
            });
        }

        if (!Number.isInteger(cleanOrganizationId) || cleanOrganizationId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid organization ID'
            });
        }

        if (!Number.isInteger(cleanDaysAllowed) || cleanDaysAllowed <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Allowed days should be more than 0 days'
            });
        }

        if (typeof is_paid !== 'boolean' || typeof is_active !== 'boolean') {
            return res.status(400).json({
                success: false,
                message: 'Invalid paid or active status'
            });
        }
        
        
        const leaveType = await createLeaveType({
            organization_id: cleanOrganizationId,
            name: cleanName,
            description: cleanDescription,
            days_allowed: cleanDaysAllowed,
            is_paid: is_paid,
            is_active: is_active
        });

        res.status(201).json({
            success: true,
            message: 'Leave type created successfully',
            data: leaveType
        });

    } catch(err) {
        next(err);
    }
}

export const getLeaveTypes = async (req, res, next) => {
    try {
        const leaveTypes = await findLeaveTypes(req.user.organization_id);

        res.status(200).json({
            success: true,
            message: 'Leave types retrieved successfully',
            data: leaveTypes
        });
    } catch (err) {
        next(err);
    }
};

export const updateLeaveTypeAdmin = async (req, res, next) => {
    try {
        const leaveTypeId = Number(req.params.leaveTypeId);

        if (!Number.isInteger(leaveTypeId) || leaveTypeId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid leave type ID'
            });
        }

        const leaveType = await updateLeaveType(
            leaveTypeId,
            req.user.organization_id,
            req.body
        );

        return res.status(200).json({
            success: true,
            message: 'Leave type updated successfully',
            data: leaveType
        });
    } catch (err) {
        next(err);
    }
};

export const createLeaveRequests = async (req, res, next) => {
    try {
        const {
            employee_id,
            leave_type_id,
            start_date,
            end_date,
            total_days,
            reason
        } = req.body;

        const cleanEmployeeId = Number(employee_id);
        const cleanLeaveTypeId = Number(leave_type_id);
        const cleanTotalDays = Number(total_days);
        const cleanReason = typeof reason === 'string' ? reason.trim() : '';

        if ( cleanEmployeeId <=0 || !Number.isInteger(cleanEmployeeId)) {
            return res.status(400).json({
                message: 'Invalid Employee id'
            });
        }

        if ( cleanLeaveTypeId <=0 || !Number.isInteger(cleanLeaveTypeId)) {
            return res.status(400).json({
                message: 'Invalid Leave Type id'
            });
        }

        if ( start_date > end_date ) {
            return res.status(400).json({
                message: 'Start date is higher than the end date'
            })
        }

         if ( cleanTotalDays <=0 || !Number.isInteger(cleanTotalDays)) {
            return res.status(400).json({
                message: 'Total days should not be less or equal to zero'
            });
        }

        if (!cleanReason) {
            return res.status(400).json({
                message: 'Please provide a reason'
            })
        }

        const leaveRequest = await insertLeaveRequest({
            employee_id: cleanEmployeeId,
            userId: req.user.id,
            userRole: req.user.role,
            organization_id: req.user.organization_id,
            leave_type_id: cleanLeaveTypeId,
            start_date,
            end_date,
            total_days: cleanTotalDays,
            reason: cleanReason,
            status: 'pending',
            reviewed_by: null,
            rejection_reason: null
        });

        return res.status(201).json({
            success: true,
            message: 'Leave request submitted successfully',
            data: leaveRequest
        });

    } catch (err) {
        next(err);
    }
}

export const getLeaveRequests = async (req, res, next) => {
    try {
        const leaveRequests = await findLeaveRequests(req.user.organization_id);

        return res.status(200).json({
            success: true,
            message: 'Leave requests retrieved successfully',
            data: leaveRequests
        });
    } catch (err) {
        next(err);
    }
};

export const reviewLeaveRequestAdmin = async (req, res, next) => {
    try {
        const leaveRequestId = Number(req.params.leaveRequestId);
        const { status, rejection_reason } = req.body ?? {};
        const cleanRejectionReason = typeof rejection_reason === 'string' ? rejection_reason.trim() : '';

        if (!Number.isInteger(leaveRequestId) || leaveRequestId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid leave request ID'
            });
        }

        if (status !== 'approved' && status !== 'rejected') {
            return res.status(400).json({
                success: false,
                message: 'Status must be approved or rejected'
            });
        }

        if (status === 'rejected' && !cleanRejectionReason) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a reason for the rejection'
            });
        }

        if (cleanRejectionReason.length > 200) {
            return res.status(400).json({
                success: false,
                message: 'Rejection reason should not be more than 200 characters'
            });
        }

        const leaveRequest = await reviewLeaveRequest({
            leaveRequestId,
            organizationId: req.user.organization_id,
            userId: req.user.id,
            status,
            rejectionReason: status === 'rejected' ? cleanRejectionReason : null
        });

        return res.status(200).json({
            success: true,
            message: `Leave request ${status} successfully`,
            data: leaveRequest
        });
    } catch (err) {
        next(err);
    }
};
