import pool from '../../config/database/db.js';
import { HttpError } from '../../utils/httpError.js';
import logActivity from '../../utils/activityLogger.js';

export const createLeaveType = async ({organization_id, name, description, days_allowed, is_paid, is_active}) => {
    try {
        const [result] = await pool.execute(
    `INSERT INTO leave_types
    (organization_id, name, description, days_allowed, is_paid, is_active)
    VALUES (?, ?, ?, ?, ?, ?)`,
        [
            organization_id,
            name,
            description || null,
            days_allowed,
            is_paid,
            is_active
        ]
    );

        return {
            id: result.insertId,
            organization_id: organization_id,
            name: name,
            description: description || null,
            days_allowed: days_allowed,
            is_paid,
            is_active
        };
        
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            throw new HttpError(409, 'Leave type already exists');
        }

        throw err;
    }
}


export const updateLeaveType = async (leaveTypeId, organization_id, updatedData) => {
    const cleanLeaveTypeId = Number(leaveTypeId);
    const cleanOrganizationId = Number(organization_id);

    if (!Number.isInteger(cleanLeaveTypeId) || cleanLeaveTypeId <= 0) {
        throw new HttpError(400, 'Leave type id is not valid');
    }

    if (!Number.isInteger(cleanOrganizationId) || cleanOrganizationId <= 0) {
        throw new HttpError(400, 'Organization id is not valid');
    }

    if (!updatedData || typeof updatedData !== 'object' || Array.isArray(updatedData)) {
        throw new HttpError(400, 'Updated data is necessary');
    }

    const allowedFields = [
        'name',
        'description',
        'days_allowed',
        'is_paid',
        'is_active'
    ];

    const filteredData = {};

    for (const field of allowedFields) {
        if (updatedData[field] === undefined) {
            continue;
        }

        if (field === 'name') {
            if (typeof updatedData[field] !== 'string') {
                throw new HttpError(400, 'Name is not formatted correctly');
            }

            const name = updatedData[field].trim().replace(/\s+/g, ' ');
            if (!name) {
                throw new HttpError(400, 'Name field is compulsory');
            }
            filteredData[field] = name;
        } else if (field === 'description') {
            if (updatedData[field] !== null && typeof updatedData[field] !== 'string') {
                throw new HttpError(400, 'Description is not formatted correctly');
            }
            const description = updatedData[field] === null
                ? null
                : updatedData[field].trim();
            filteredData[field] = description || null;
        } else if (field === 'days_allowed') {
            const daysAllowed = Number(updatedData[field]);
            if (!Number.isInteger(daysAllowed) || daysAllowed <= 0) {
                throw new HttpError(400, 'Allowed days should be more than 0 days');
            }
            filteredData[field] = daysAllowed;
        } else if (field === 'is_paid' || field === 'is_active') {
            if (typeof updatedData[field] !== 'boolean') {
                throw new HttpError(400, 'Paid and active status must be true or false');
            }
            filteredData[field] = updatedData[field];
        }
    }

    if (Object.keys(filteredData).length === 0) {
        throw new HttpError(400, 'Please make your updates');
    }

    const [existingLeaveType] = await pool.execute(
        'SELECT id FROM leave_types WHERE id = ? AND organization_id = ?',
        [cleanLeaveTypeId, cleanOrganizationId]
    );

    if (existingLeaveType.length === 0) {
        throw new HttpError(404, 'Leave type does not exist');
    }

    const fields = Object.keys(filteredData);
    const setClause = fields.map((field) => `${field} = ?`).join(', ');
    const values = [
        ...Object.values(filteredData),
        cleanLeaveTypeId,
        cleanOrganizationId
    ];

    try {
        await pool.execute(
            `UPDATE leave_types SET ${setClause} WHERE id = ? AND organization_id = ?`,
            values
        );
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            throw new HttpError(409, 'Leave type already exists');
        }
        throw err;
    }

    const [updatedLeaveType] = await pool.execute(
        `SELECT id, organization_id, name, description, days_allowed, is_paid, is_active
         FROM leave_types
         WHERE id = ? AND organization_id = ?
         LIMIT 1`,
        [cleanLeaveTypeId, cleanOrganizationId]
    );

    if (updatedLeaveType.length === 0) {
        throw new HttpError(404, 'Leave type does not exist');
    }

    return {
        ...updatedLeaveType[0],
        is_paid: Boolean(updatedLeaveType[0].is_paid),
        is_active: Boolean(updatedLeaveType[0].is_active)
    };
}

export const findLeaveTypes = async (organizationId) => {
    const [rows] = await pool.execute(
        `SELECT id, organization_id, name, description, days_allowed, is_paid, is_active
         FROM leave_types
         WHERE organization_id = ?
         ORDER BY name`,
        [organizationId]
    );

    // MySQL stores booleans as 1/0
    return rows.map((row) => ({
        ...row,
        is_paid: Boolean(row.is_paid),
        is_active: Boolean(row.is_active)
    }));
};


export const insertLeaveRequest = async ({
    employee_id,
    userId,
    userRole,
    organization_id,
    leave_type_id,
    start_date,
    end_date,
    total_days,
    reason,
    status,
    reviewed_by,
    rejection_reason
}) => {
    let connection;
    let transactionStarted = false;

    try {
        connection = await pool.getConnection()

        const [existingEmployee] = await connection.execute(
            'SELECT id, user_id FROM employees WHERE id = ? AND organization_id = ?',
            [employee_id, organization_id]
        );


        if ( existingEmployee.length === 0 ) {
            throw new HttpError(404, 'Employee does not exist');
        }

        // Admins and HR can submit for anyone in their organization, employees only for themselves
        const canSubmitForOthers = ['hr', 'admin', 'organization_admin'].includes(userRole);
        if (!canSubmitForOthers && existingEmployee[0].user_id !== userId) {
            throw new HttpError(403, 'You can only submit leave requests for yourself');
        }

        const [existingOrganization] = await connection.execute('SELECT id FROM organizations WHERE id=?', [organization_id]);
        if (existingOrganization.length === 0) {
            throw new HttpError(404, 'Organization does not exist');
        }

        const [existingLeaveType] = await connection.execute('SELECT id,name FROM leave_types WHERE id=? AND organization_id=?', [leave_type_id, organization_id])
        if (existingLeaveType.length === 0) {
            throw new HttpError(404, 'Leave type does not exist');
        }

        if (reviewed_by !== null && reviewed_by !== undefined) {
            const [existingReviewerId] = await pool.execute(
                'SELECT id FROM Users WHERE id = ?',
                [reviewed_by]
            );
            if (existingReviewerId.length === 0) {
                throw new HttpError(404, 'Reviewer does not exist');
            }
        }


        await connection.beginTransaction();
        transactionStarted = true;

        const [result] = await connection.execute(
            `INSERT INTO leave_requests
                (employee_id, leave_type_id, start_date, end_date, total_days, reason, status, reviewed_by, rejection_reason)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                employee_id,
                leave_type_id,
                start_date,
                end_date,
                total_days,
                reason,
                status,
                reviewed_by,
                rejection_reason
            ]
        );

        await logActivity(connection, {
            userId,
            action: 'leave_request_created',
            description: 'Leave request submitted',
            entityType: 'leave_request',
            entityId: result.insertId
        });

        await connection.commit();
        transactionStarted = false;

        let leave_type_name = existingLeaveType[0].name;

        return {
            id: result.insertId,
            employee_id,
            leave_type_id,
            leave_type_name,
            start_date,
            end_date,
            total_days,
            reason,
            status,
            reviewed_by,
            rejection_reason
        };

    } catch (err) {
        if (transactionStarted) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                throw new AggregateError(
                    [err, rollbackError],
                    'Leave request creation failed and the transaction could not be rolled back'
                );
            }
        }
        throw err;
    } finally {
        connection?.release();
    }
}

// leave_requests has no reliable organization_id, so the tenant comes from the employee.
// Dates are formatted in SQL to stop timezone conversion from shifting the day.
const LEAVE_REQUEST_SELECT = `
    SELECT lr.id, lr.employee_id, e.name AS employee_name, d.name AS department_name,
           lr.leave_type_id, lt.name AS leave_type_name,
           DATE_FORMAT(lr.start_date, '%Y-%m-%d') AS start_date,
           DATE_FORMAT(lr.end_date, '%Y-%m-%d') AS end_date,
           lr.total_days, lr.reason, lr.status, lr.rejection_reason,
           reviewer.name AS reviewed_by_name, lr.reviewed_at, lr.created_at
    FROM leave_requests lr
    INNER JOIN employees e ON e.id = lr.employee_id
    INNER JOIN leave_types lt ON lt.id = lr.leave_type_id
    LEFT JOIN department d ON d.id = e.department_id
    LEFT JOIN Users reviewer ON reviewer.id = lr.reviewed_by`;

export const findLeaveRequests = async (organizationId) => {
    const [leaveRequests] = await pool.execute(
        `${LEAVE_REQUEST_SELECT}
         WHERE e.organization_id = ?
         ORDER BY lr.created_at DESC, lr.id DESC`,
        [organizationId]
    );

    return leaveRequests;
};

export const reviewLeaveRequest = async ({
    leaveRequestId,
    organizationId,
    userId,
    status,
    rejectionReason
}) => {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Lock the row so two reviewers can't both decide the same request
        const [existingRequests] = await connection.execute(
            `SELECT lr.status, e.name AS employee_name
             FROM leave_requests lr
             INNER JOIN employees e ON e.id = lr.employee_id
             WHERE lr.id = ? AND e.organization_id = ?
             FOR UPDATE`,
            [leaveRequestId, organizationId]
        );

        if (existingRequests.length === 0) {
            throw new HttpError(404, 'Leave request does not exist');
        }

        const existingRequest = existingRequests[0];

        if (existingRequest.status !== 'pending') {
            throw new HttpError(409, `Leave request has already been ${existingRequest.status}`);
        }

        await connection.execute(
            `UPDATE leave_requests
             SET status = ?, rejection_reason = ?, reviewed_by = ?, reviewed_at = NOW()
             WHERE id = ?`,
            [status, rejectionReason, userId, leaveRequestId]
        );

        await logActivity(connection, {
            userId,
            action: `leave_request_${status}`,
            description: `Leave request for ${existingRequest.employee_name} ${status}`,
            entityType: 'leave_request',
            entityId: leaveRequestId
        });

        const [updatedRequests] = await connection.execute(
            `${LEAVE_REQUEST_SELECT}
             WHERE lr.id = ?`,
            [leaveRequestId]
        );

        await connection.commit();

        return updatedRequests[0];
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};
