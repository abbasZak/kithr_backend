-- Some permissions only make sense with the page they are used on, such as editing
-- employees without being able to view them. This records which permission each one needs.
-- Safe to run more than once.
SET @has_requirement = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'permissions'
    AND COLUMN_NAME = 'required_permission_id'
);
SET @add_requirement = IF(
  @has_requirement = 0,
  'ALTER TABLE permissions
     ADD COLUMN required_permission_id INT NULL,
     ADD CONSTRAINT fk_permissions_required FOREIGN KEY (required_permission_id) REFERENCES permissions (id)',
  'DO 0'
);
PREPARE add_requirement FROM @add_requirement;
EXECUTE add_requirement;
DEALLOCATE PREPARE add_requirement;

UPDATE permissions p
JOIN permissions required ON required.name = 'employees.view'
SET p.required_permission_id = required.id
WHERE p.name IN ('employees.viewDetails', 'employees.create', 'employees.update', 'employees.delete');

UPDATE permissions p
JOIN permissions required ON required.name = 'department.view'
SET p.required_permission_id = required.id
WHERE p.name = 'department.create';

UPDATE permissions p
JOIN permissions required ON required.name = 'leaveRequest.view'
SET p.required_permission_id = required.id
WHERE p.name = 'leaveRequest.review';
