import pool from '../../config/database/db.js';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import "dotenv/config";
import { HttpError } from '../../utils/httpError.js';

const signToken = ({ id, role, organization_id }) =>
  jwt.sign({ id, role, organization_id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });

// Creates an organization together with its first user (the organization admin).
export const registerOrganization = async ({ user, organization }) => {
  let connection;

  try {
    const hashedPassword = await bcrypt.hash(user.password, 10);

    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Check organization email
    const [existingOrganization] = await connection.execute(
      `SELECT id FROM organizations
       WHERE organization_email = ?`,
      [organization.email]
    );

    if (existingOrganization.length > 0) {
      throw new HttpError(409, "Organization already exists");
    }

    // Check user email
    const [existingUser] = await connection.execute(
      `SELECT id FROM Users WHERE email = ?`,
      [user.email]
    );

    if (existingUser.length > 0) {
      throw new HttpError(409, "Account already exists");
    }

    // Create organization
    const [organizationResult] = await connection.execute(
      `INSERT INTO organizations
       (name, industry, employee_range, country, organization_email)
       VALUES (?, ?, ?, ?, ?)`,
      [
        organization.name,
        organization.industry,
        organization.employeeRange,
        organization.country,
        organization.email,
      ]
    );

    const organizationId = organizationResult.insertId;

    // Create user
    const defaultRole = "organization_admin";

    const [userResult] = await connection.execute(
      `INSERT INTO Users
       (name, email, password, role, organization_id)
       VALUES (?, ?, ?, ?, ?)`,
      [user.name, user.email, hashedPassword, defaultRole, organizationId]
    );

    await connection.commit();

    const createdUser = {
      id: userResult.insertId,
      name: user.name,
      email: user.email,
      role: defaultRole,
      organization_id: organizationId,
    };

    return {
      token: signToken(createdUser),
      user: createdUser,
      organization: {
        id: organizationId,
        name: organization.name,
        industry: organization.industry,
      },
    };
  } catch (err) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Rollback failed:", rollbackError);
      }
    }

    if (err.code === "ER_DUP_ENTRY") {
      throw new HttpError(
        409,
        "An account or organization with this email already exists"
      );
    }

    throw err;
  } finally {
    connection?.release();
  }
};

export const login = async ({ email, password }) => {
  const [existingUser] = await pool.execute(
    "SELECT id, name, email, role, organization_id, password FROM Users WHERE email=? LIMIT 1",
    [email]
  );
  const user = existingUser[0];

  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new HttpError(401, "Invalid email or password");
  }

  return {
    token: signToken(user),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      organization_id: user.organization_id,
    },
  };
};

// Turns an invited employee into a user who can log in.
export const acceptInvite = async ({ token, password }) => {
  // Only the hash is stored, so hash the token from the link to look it up.
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Locked so the same link can't be accepted twice at the same time.
    const [[invite]] = await connection.execute(
      `SELECT i.id, e.id AS employeeId, e.user_id, e.name, e.email, e.organization_id
       FROM employee_invitees i
       JOIN employees e ON e.id = i.employee_id
       WHERE i.token_hash = ?
         AND i.accepted_at IS NULL
         AND i.expires_at > NOW()
         AND e.status <> 'Active'
       FOR UPDATE`,
      [tokenHash]
    );

    if (!invite) {
      throw new HttpError(400, "This invitation link is invalid or has expired");
    }

    const [[existingUser]] = await connection.execute(
      "SELECT id, organization_id FROM Users WHERE email = ? LIMIT 1 FOR UPDATE",
      [invite.email]
    );

    // An existing login can only be reused if it has no organization yet, or is
    // already this employee's own login. Otherwise an invite could take over an account.
    if (
      existingUser &&
      existingUser.organization_id !== null &&
      existingUser.id !== invite.user_id
    ) {
      throw new HttpError(409, "An account with this email already exists");
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const role = "employee";

    let userId;

    if (existingUser) {
      userId = existingUser.id;
      await connection.execute(
        "UPDATE Users SET name = ?, password = ?, role = ?, organization_id = ? WHERE id = ?",
        [invite.name, hashedPassword, role, invite.organization_id, userId]
      );
    } else {
      const [userResult] = await connection.execute(
        `INSERT INTO Users
         (name, email, password, role, organization_id)
         VALUES (?, ?, ?, ?, ?)`,
        [invite.name, invite.email, hashedPassword, role, invite.organization_id]
      );
      userId = userResult.insertId;
    }

    await connection.execute(
      "UPDATE employees SET user_id = ?, status = 'Active' WHERE id = ?",
      [userId, invite.employeeId]
    );

    await connection.execute(
      "UPDATE employee_invitees SET accepted_at = NOW() WHERE id = ?",
      [invite.id]
    );

    await connection.commit();

    const user = {
      id: userId,
      name: invite.name,
      email: invite.email,
      role,
      organization_id: invite.organization_id,
    };

    return { token: signToken(user), user };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
};
