# kithr_backend
KithHR is a Human Resource Management System designed to help organizations manage their employees, departments, attendance, and other HR-related operations. This repository contains the backend API built with Node.js, Express, TypeScript, and MySQL.

## Features

- User authentication and authorization
- Organization registration
- Employee management
- Department management
- Attendance management
- Dashboard statistics
- Role-based access control
- Organization-based data isolation

## Technologies Used

- Node.js
- Express.js
- TypeScript
- MySQL
- JWT (JSON Web Tokens)
- bcrypt
- Axios (Frontend integration)

## Project structure

Code is organized by feature. Each module has a route file (endpoints), a
controller (request validation and responses) and a service (business logic and SQL).

```
├── config/database/db.js
├── middlewares/          # Authentication and role checks shared by all modules
├── migrations/
├── modules/
│   ├── Attendance/
│   ├── Authentication/
│   ├── Dashboard/
│   ├── Department/
│   ├── Employee/
│   └── Role/
├── utils/                # Shared helpers (activity logger, HttpError)
└── server.js
```

## Roles and access

- `Users.role` is the access level. `organization_admin`, `admin` and `hr` can use the whole
  admin portal. Only `organization_admin` can manage roles and access.
- An `employee` can also be given roles (`user_roles`). Each role is a set of permissions
  (`role_permissions`) and opens only the parts of the admin portal it allows.
- Protect a route with `authorizePermissions('employees.view')`. It passes if the user has
  any of the listed permissions. New permissions need a row in `permissions` (add a migration).
- If a permission needs another one to be useful, set its `required_permission_id`. The required
  permission is then added to the role automatically. Only one level is followed, so point it at
  a permission that has no requirement of its own.

## Installation and setup instructions
## Installation and Setup

### 1. Clone the repository

git clone YOUR_BACKEND_REPOSITORY_URL

### 2. Navigate into the project

cd kithhr-backend

### 3. Install dependencies

npm install

### 4. Configure environment variables

Create a .env file in the root directory.

Add the following variables:

PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=kithhr
JWT_SECRET=your_secret_key

### 5. Start the development server

npm run dev

## Database Setup

1. Install MySQL.
2. Create a database named `kithhr`.
3. Configure your database credentials in the `.env` file.
4. Run the database migrations or SQL setup scripts.

## Related Repository
Frontend Repository: https://github.com/abbasZak/kithr_frontend
