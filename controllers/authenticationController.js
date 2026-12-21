import pool from '../config/database/db.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import "dotenv/config";

const employeeRanges = new Set([
  "1-10",
  "11-50",
  "51-200",
  "201-500",
  "501+",
]);

export const registerUser = async (req, res, next) => {
  const { organization, user } = req.body;

  // 1. Validate request structure
  if (
    !organization ||
    typeof organization !== "object" ||
    !user ||
    typeof user !== "object"
  ) {
    return res.status(400).json({
      message: "Invalid registration data",
    });
  }

  // 2. Validate user fields
  if (
    typeof user.name !== "string" ||
    typeof user.email !== "string" ||
    typeof user.password !== "string" ||
    !user.name.trim() ||
    !user.email.trim() ||
    !user.password
  ) {
    return res.status(400).json({
      message: "All user fields are required",
    });
  }

  // 3. Validate organization fields
  if (
    typeof organization.name !== "string" ||
    typeof organization.industry !== "string" ||
    typeof organization.country !== "string" ||
    typeof organization.organizationEmail !== "string" ||
    typeof organization.employeeRange !== "string" ||
    !organization.name.trim() ||
    !organization.industry.trim() ||
    !organization.country.trim() ||
    !organization.organizationEmail.trim() ||
    !employeeRanges.has(organization.employeeRange)
  ) {
    return res.status(400).json({
      message: "All organization fields are required",
    });
  }

  // 4. Clean user data
  const cleanName = user.name.trim();
  const cleanEmail = user.email.trim().toLowerCase();
  const password = user.password;

  // 5. Clean organization data
  const cleanOrgName = organization.name.trim();
  const cleanOrgEmail =
    organization.organizationEmail.trim().toLowerCase();
  const cleanOrgIndustry = organization.industry.trim();
  const cleanOrgCountry = organization.country.trim();
  const cleanEmployeeRange = organization.employeeRange;

  if (password.length < 6) {
    return res.status(400).json({
      message: "Password must be at least 6 characters long",
    });
  }

  let connection;

  try {
    // 6. Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // 7. Get database connection
    connection = await pool.getConnection();

    // 8. Begin transaction
    await connection.beginTransaction();

    // 9. Check organization email
    const [existingOrganization] = await connection.execute(
      `SELECT id FROM organizations
       WHERE organization_email = ?`,
      [cleanOrgEmail]
    );

    if (existingOrganization.length > 0) {
      const error = new Error("Organization already exists");
      error.statusCode = 409;
      throw error;
    }

    // 10. Check user email
    const [existingUser] = await connection.execute(
      `SELECT id FROM Users WHERE email = ?`,
      [cleanEmail]
    );

    if (existingUser.length > 0) {
      const error = new Error("Account already exists");
      error.statusCode = 409;
      throw error;
    }

    // 11. Create organization
    const [organizationResult] = await connection.execute(
      `INSERT INTO organizations
       (name, industry, employee_range, country, organization_email)
       VALUES (?, ?, ?, ?, ?)`,
      [
        cleanOrgName,
        cleanOrgIndustry,
        cleanEmployeeRange,
        cleanOrgCountry,
        cleanOrgEmail,
      ]
    );

    const organizationId = organizationResult.insertId;

    // 12. Create user
    const defaultRole = "organization_admin";

    const [userResult] = await connection.execute(
      `INSERT INTO Users
       (name, email, password, role, organization_id)
       VALUES (?, ?, ?, ?, ?)`,
      [
        cleanName,
        cleanEmail,
        hashedPassword,
        defaultRole,
        organizationId,
      ]
    );

    // 13. Commit transaction
    await connection.commit();

    // 14. Generate JWT
    const payload = {
      id: userResult.insertId,
      role: defaultRole,
      organization_id: organizationId,
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN,
    });

    return res.status(201).json({
      message: "User created successfully",
      token,
      user: {
        id: userResult.insertId,
        name: cleanName,
        email: cleanEmail,
        role: defaultRole,
        organization_id: organizationId,
      },
      organization: {
        id: organizationId,
        name: cleanOrgName,
        industry: cleanOrgIndustry,
      },
    });

  } catch (err) {

    // 15. Rollback transaction
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Rollback failed:", rollbackError);
      }
    }

    // 16. Handle duplicate entries
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "An account or organization with this email already exists",
      });
    }

    if (err.statusCode) {
      return res.status(err.statusCode).json({
        message: err.message,
      });
    }

    next(err);

  } finally {

    // 17. Release connection
    if (connection) {
      connection.release();
    }
  }
};


export const loginUser = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({message: "Email and Password are needed"})
        }

        const [existingUser] = await pool.execute(
          "SELECT id, name, email, role, organization_id, password FROM Users WHERE email=? LIMIT 1",
          [email]
        );
        const user = existingUser[0];

        if (!user) {
            return res.status(401).json({message: 'Invalid email or password'});
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
            return res.status(401).json({message: "Invalid email or password"});
        }

        const payload = {
            id: user.id,
            role: user.role,
            organization_id: user.organization_id
        };
        


        const token = jwt.sign(payload, process.env.JWT_SECRET, {
            expiresIn: process.env.JWT_EXPIRES_IN
        });

        return res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                organization_id: user.organization_id
            },
        });
    } catch (err) {
        next(err)
    }
}