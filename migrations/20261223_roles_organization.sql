-- Roles used to be shared by every organization. Give each one its own copy.
ALTER TABLE roles
  DROP INDEX role_name,
  ADD COLUMN organization_id INT NULL AFTER id,
  ADD CONSTRAINT uq_roles_organization_name UNIQUE (organization_id, role_name),
  ADD CONSTRAINT fk_roles_organization FOREIGN KEY (organization_id)
    REFERENCES organizations (id) ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO roles (role_name, organization_id)
SELECT r.role_name, o.id
FROM (SELECT role_name FROM roles WHERE organization_id IS NULL) r
CROSS JOIN organizations o;

DELETE FROM roles WHERE organization_id IS NULL;

ALTER TABLE roles
  MODIFY COLUMN organization_id INT NOT NULL;
