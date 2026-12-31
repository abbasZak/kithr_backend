-- Adds Probation and Exited. Existing employees keep the status they have.
ALTER TABLE employees
  MODIFY COLUMN status
    ENUM('Invited', 'Onboarding', 'Probation', 'Active', 'Inactive', 'Exited')
    NOT NULL DEFAULT 'Invited';
