export function checkOwnership(req, res, next) {
    const userId = Number(req.params.id);
    
    if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(401).json({message: 'Invalid Id'});
    }

    if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
    }

    if (userId !== req.user.id) {
        return res.status(403).json({message: 'Account does not match'})
    }

    next();
}