// Tenant guard: must run after authenticateToken. Everything behind it can rely
// on req.user.organization_id, and must use it to filter every query.
export const requireOrganization = (req, res, next) => {
    if (!req.user?.organization_id) {
        return res.status(403).json({ message: 'User is not associated with an organization' });
    }

    next();
};
