import pool from '../config/database/db.js';

export const createRole = async (req, res, next) => {
    const connection = await pool.getConnection();

    try {
        const { name } = req.body;
        const cleanName = typeof name === 'string' ? name.trim() : '';

        if (!cleanName) {
            return res.status(400).json({
                message: 'Name is not formatted correctly'
            });
        }

        await connection.beginTransaction();

        const [results] = await connection.execute(
            'INSERT INTO roles(role_name) VALUES(?)',
            [cleanName]
        );

        if (results.affectedRows === 0) {
            await connection.rollback();
            return res.status(500).json({
                message: 'Error adding roles'
            });
        }

        await logActivity(connection, {
            userId: req.user.id,
            action: 'role_created',
            description: `Role "${cleanName}" created`,
            entityType: 'role',
            entityId: results.insertId
        });

        await connection.commit();

        return res.status(201).json({
            message: 'Role Added Successfully',
            role: {
                id: results.insertId,
                name: cleanName
            }
        });
    } catch (err) {
        await connection.rollback();

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'This role already exists'
            });
        }

        next(err);
    } finally {
        connection.release();
    }
};

export const getRole = async (req, res, next) =>  {
    try {
        const [roles] = await pool.execute('SELECT id, role_name FROM roles');
        return res.status(200).json({
            message: 'Roles displayed successfully',
            roles: roles
        })

    } catch (err) {
        next(err)
    }
}

export const getRoleById = async (req, res, next) => {
    try {
        const roleId = parseInt(req.params.id);

        if (Number.isNaN(roleId) || !Number.isInteger(roleId) || roleId <= 0) {
            return res.status(400).json({
                message: 'Invalid Role Id'
            })
        }

        const [roles] = await pool.execute('SELECT id, role_name FROM roles WHERE id=? LIMIT 1', [roleId]);

        if (roles.length === 0) {
            return res.status(404).json({
                message: 'Roles Does Not Exists'
            })
        }

        return res.status(200).json({
            message: 'Role Retrieved Successfully',
            role: roles[0]
        })
    } catch (err) {
        next(err);
    }
}

export const updateRolesId = async (req, res, next) => {
    try {
        const roleId = parseInt(req.params.id);

        if (Number.isNaN(roleId) || !Number.isInteger(roleId) || roleId <= 0) {
            return res.status(400).json({
                message: 'Invalid Role Id'
            })
        }

        const {name} = req.body;

        const cleanName = typeof name === 'string' ? name.trim() : '';
        
        if ( !cleanName ) {
            return res.status(400).json({
                message: 'Name is not formatted correctly'
            })
        }

        const [existingRole] = await pool.execute(
            'SELECT id FROM roles WHERE id = ?',
            [roleId]
        );
        if (existingRole.length === 0) {
            return res.status(404).json({

                message: 'Role does not exist'
            });
        }

        const [results] = await pool.execute('UPDATE roles SET role_name=? WHERE id=?', [cleanName, roleId]) 

        return res.status(200).json({
            message: 'Role Updated Successfully',
            role: {
                id: roleId,
                name: cleanName
            }
        })

    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'This role already exist'
            })
        }

        next(err);
    }
}  

