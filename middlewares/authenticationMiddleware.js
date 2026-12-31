import jwt from 'jsonwebtoken';
import pool from '../config/database/db.js';
import { EXITED_MESSAGE, HAS_EXITED } from '../modules/Employee/employeeStatus.js';

export const authenticateToken = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({message: "Access denied. No token provided."});
    }

    const token = authHeader.split(" ")[1];
    let decoded;

    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        return res.status(403).json({message: 'Invalid or expired token.'});
    }

    if (!decoded?.id) {
        return res.status(401).json({ message: "Invalid token payload." });
    }

    try {
        const [existingUser] = await pool.execute(
            `SELECT id, name, email, role, organization_id, ${HAS_EXITED}
             FROM Users WHERE id = ? LIMIT 1`,
            [decoded.id]
        );

        const { hasExited, ...user } = existingUser[0] ?? {};

        if ( !user.id ) {
            return res.status(400).json({ message: "User no longer exists" });
        }

        // Ends sessions that were already open when they left
        if (hasExited) {
            return res.status(401).json({ message: EXITED_MESSAGE });
        }

        req.user = user;
        next();
    } catch (err) {
        next(err);
    }
}