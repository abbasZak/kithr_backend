-- Lets an organization admin build roles out of permissions and give them to users.
-- Safe to run on a database that already has some of these tables.
SET @has_description = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'roles' AND COLUMN_NAME = 'description'
);
SET @add_description = IF(
  @has_description = 0,
  'ALTER TABLE roles ADD COLUMN description VARCHAR(200) NULL',
  'DO 0'
);
PREPARE add_description FROM @add_description;
EXECUTE add_description;
DEALLOCATE PREPARE add_description;

CREATE TABLE IF NOT EXISTS permissions (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY name (name)
);

CREATE TABLE IF NOT EXISTS role_permissions (
  id INT NOT NULL AUTO_INCREMENT,
  role_id INT NOT NULL,
  permission_id INT NOT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY unique_role_permission (role_id, permission_id),
  CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE,
  CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_roles (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  role_id INT NOT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY unique_user_role (user_id, role_id),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES Users (id) ON DELETE CASCADE,
  CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE
);

INSERT INTO permissions (name, description) VALUES
  ('dashboard.view', 'View the admin dashboard'),
  ('employees.view', 'View employees'),
  ('employees.viewDetails', 'View personal, NIN and bank details'),
  ('employees.create', 'Create new employees'),
  ('employees.update', 'Edit employees'),
  ('employees.delete', 'Delete employees'),
  ('department.view', 'View departments'),
  ('department.create', 'Create new departments'),
  ('attendance.view', 'View attendance records'),
  ('leaveRequest.view', 'View leave requests'),
  ('leaveRequest.review', 'Approve or reject leave requests'),
  ('leaveType.create', 'Create leave types')
ON DUPLICATE KEY UPDATE name = VALUES(name);
