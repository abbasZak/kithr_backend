ALTER TABLE Users
  MODIFY COLUMN role ENUM('admin', 'organization_admin', 'hr', 'employee') NULL DEFAULT 'employee';
