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
            'SELECT id FROM employees WHERE id = ? AND organization_id = ?',
            [employee_id, organization_id]
        );


        if ( existingEmployee.length === 0 ) {
            const error = new Error('Employee does not exists');
            error.statusCode = 404;
            throw error;
        }

        const [existingOrganization] = await connection.execute('SELECT id FROM organizations WHERE id=?', [organization_id]);
        if (existingOrganization.length === 0) {
            const error = new Error('Organization already exists');
            error.statusCode = 404;
            throw error;
        }

        const [existingLeaveType] = await connection.execute('SELECT id,name FROM leave_types WHERE id=? AND organization_id=?', [leave_type_id, organization_id])
        if (existingLeaveType.length === 0) {
            const error = new Error('Leave type already exists');
            error.statusCode = 404;
            throw error;
        }

        if (reviewed_by !== null && reviewed_by !== undefined) {
            const [existingReviewerId] = await pool.execute(
                'SELECT id FROM Users WHERE id = ?',
                [reviewed_by]
            );
            if (existingReviewerId.length === 0) {
                const error = new Error('Reviewer does not exists');
                error.statusCode = 404;
                throw error;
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
                    'Department creation failed and the transaction could not be rolled back'
                );
            }
        }
        throw err;
    } finally {
        connection?.release();
    }
}