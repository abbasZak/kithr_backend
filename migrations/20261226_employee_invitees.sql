ALTER TABLE employees
  ADD COLUMN status ENUM('Active', 'Inactive', 'Invited', 'onboarding') NOT NULL DEFAULT 'Invited';

CREATE TABLE employee_invitees (
  id INT NOT NULL AUTO_INCREMENT,
  employee_id INT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  accepted_at DATETIME NULL,
  expires_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY token_hash (token_hash),
  CONSTRAINT fk_invite_employee FOREIGN KEY (employee_id) REFERENCES employees (id)
);
