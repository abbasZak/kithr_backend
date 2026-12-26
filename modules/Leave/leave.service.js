import pool from '../../config/database/db.js';
import { HttpError } from '../../utils/httpError.js';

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
