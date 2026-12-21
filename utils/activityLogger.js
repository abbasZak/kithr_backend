const logActivity = async (connection, {
    userId,
    action,
    description,
    entityType,
    entityId
}) => {
    await connection.execute(
        `INSERT INTO activities
        (user_id, action, description, entity_type, entity_id)
        VALUES (?, ?, ?, ?, ?)`,
        [userId, action, description, entityType, entityId]
    );
};

export default logActivity;