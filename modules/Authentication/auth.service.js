import pool from '../../config/database/db.js';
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
