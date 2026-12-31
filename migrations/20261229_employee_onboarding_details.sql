-- Filled in by the employee while accepting their invitation, so all are NULL until then.
ALTER TABLE employees
  ADD COLUMN date_of_birth DATE NULL,
  ADD COLUMN gender ENUM('Female', 'Male', 'Prefer not to say') NULL,
  ADD COLUMN home_address VARCHAR(255) NULL,
  ADD COLUMN nin CHAR(11) NULL,
  ADD COLUMN bank_name VARCHAR(100) NULL,
  ADD COLUMN bank_account_number CHAR(10) NULL,
  ADD COLUMN bank_account_name VARCHAR(120) NULL,
  ADD COLUMN next_of_kin_name VARCHAR(120) NULL,
  ADD COLUMN next_of_kin_relationship VARCHAR(50) NULL,
  ADD COLUMN next_of_kin_phone VARCHAR(20) NULL,
  ADD UNIQUE KEY unique_employee_nin (organization_id, nin);
