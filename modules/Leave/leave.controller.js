import { createLeaveType, findLeaveTypes } from './leave.service.js';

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
