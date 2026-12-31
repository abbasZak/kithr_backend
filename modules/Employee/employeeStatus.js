// Must match the employees.status column.
export const EMPLOYEE_STATUSES = ['Invited', 'Onboarding', 'Probation', 'Active', 'Inactive', 'Exited'];

// Invited is only ever set by sending an invitation.
export const ASSIGNABLE_STATUSES = EMPLOYEE_STATUSES.filter((status) => status !== 'Invited');

// For queries on Users: whether this person has left, so they can't log in.
export const HAS_EXITED = `EXISTS (
    SELECT 1 FROM employees e WHERE e.user_id = Users.id AND e.status = 'Exited'
) AS hasExited`;

export const EXITED_MESSAGE = 'Your access has ended. Please contact your organization.';
