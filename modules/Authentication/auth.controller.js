import * as authService from './auth.service.js';
import { findUserAccess } from '../Role/role.service.js';
import { parseEmployeeDetails } from '../Employee/employeeDetails.js';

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

  try {
    const result = await authService.registerOrganization({
      user: {
        name: cleanName,
        email: cleanEmail,
        password,
      },
      organization: {
        name: cleanOrgName,
        email: cleanOrgEmail,
        industry: cleanOrgIndustry,
        country: cleanOrgCountry,
        employeeRange: cleanEmployeeRange,
      },
    });

    return res.status(201).json({
      message: "User created successfully",
      ...result,
    });
  } catch (err) {
    next(err);
  }
};

export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and Password are needed" });
    }

    const result = await authService.login({ email, password });

    return res.status(200).json({
      message: "Login successful",
      ...result,
    });
  } catch (err) {
    next(err);
  }
};

// The user's access as it is now, so a change shows up without signing in again.
export const getSession = async (req, res, next) => {
  try {
    return res.status(200).json({
      message: "Session retrieved successfully",
      user: { ...req.user, ...(await findUserAccess(req.user)) },
    });
  } catch (err) {
    next(err);
  }
};

// Lets the onboarding page greet the person, and reject a dead link before they type anything.
export const getInvite = async (req, res, next) => {
  try {
    const { token } = req.body ?? {};

    if (typeof token !== "string" || !token) {
      return res.status(400).json({ message: "Invitation token is required" });
    }

    return res.status(200).json({
      message: "Invitation retrieved successfully",
      data: await authService.findInvite(token),
    });
  } catch (err) {
    next(err);
  }
};

export const acceptInvite = async (req, res, next) => {
  try {
    const { token, password, details: rawDetails } = req.body ?? {};

    if (typeof token !== "string" || !token) {
      return res.status(400).json({ message: "Invitation token is required" });
    }

    if (typeof password !== "string" || password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters long",
      });
    }

    const { details, problem } = parseEmployeeDetails(rawDetails);

    if (problem) {
      return res.status(400).json({ message: problem });
    }

    const result = await authService.acceptInvite({ token, password, details });

    return res.status(201).json({
      message: "Your account is ready",
      ...result,
    });
  } catch (err) {
    next(err);
  }
};
