ALTER TABLE department
  DROP INDEX name,
  ADD CONSTRAINT uq_department_organization_name UNIQUE (organization_id, name);
