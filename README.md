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
backend/
│
├── src/
│   ├── config/
│   │   └── database.ts
│   │
│   ├── controllers/
│   │   ├── AuthController.ts
│   │   ├── EmployeeController.ts
│   │   ├── DepartmentController.ts
│   │   └── DashboardController.ts
│   │
│   ├── middleware/
│   │   ├── authMiddleware.ts
│   │   └── roleMiddleware.ts
│   │
│   ├── routes/
│   │   ├── authRoutes.ts
│   │   ├── employeeRoutes.ts
│   │   └── departmentRoutes.ts
│   │
│   ├── services/
│   ├── types/
│   └── server.ts
│
├── .env.example
├── package.json
├── tsconfig.json
└── README.md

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
