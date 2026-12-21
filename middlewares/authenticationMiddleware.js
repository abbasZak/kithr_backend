import jwt from 'jsonwebtoken';
import pool from '../config/database/db.js';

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
            "SELECT id, name, email, role, organization_id FROM Users WHERE id = ? LIMIT 1",
            [decoded.id]
        );

        const user = existingUser[0];

        if ( !user ) {
            return res.status(400).json({ message: "User no longer exists" });
        }
        
        req.user = user;
        next();
    } catch (err) {
        next(err);
    }
}