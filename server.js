import express from "express";
import cors from 'cors';
import authenticationRoute from './modules/Authentication/auth.route.js';
import { authenticateToken } from './middlewares/authenticationMiddleware.js'
import { authorizeRoles } from './middlewares/authorizeMiddleware.js'
import { authorizePermissions } from './middlewares/authorizeAssignedRoles.js'
import { requireOrganization } from './middlewares/requireOrganization.js';
import employeeRoute from './modules/Employee/employee.route.js';
import departmentRoute from './modules/Department/department.route.js';
import roleRoute from './modules/Role/role.route.js';
import attendanceRoute from './modules/Attendance/attendance.route.js';
import dashboardRoute from './modules/Dashboard/dashboard.route.js';
import leaveRoute from './modules/Leave/leave.route.js';
import meRoute from './modules/Me/me.route.js';
import { HttpError } from './utils/httpError.js';

const app = express();
const port = process.env.PORT || 3001; 


// Parse income json request
app.use(express.json());
app.use(cors());

// Authentication route
app.use('/api/auth', authenticationRoute);
app.get('/profile', authenticateToken, (req, res) => {
    res.status(200).json({
        message: "Access granted",
        user: req.user
    });
});

app.get(
    '/admin-dashboard',
    authenticateToken,
    authorizeRoles('organization_admin', 'admin'),
    (req, res) => {
        res.json({ message: 'Welcome to the admin dashboard' });
    }
);

// Employee, department, attendance and leave routes check permissions themselves
app.use('/api/employees', authenticateToken, requireOrganization, employeeRoute);
app.use('/api/departments', authenticateToken, requireOrganization, departmentRoute);
app.use('/api/roles', authenticateToken, requireOrganization, roleRoute);
app.use('/api/attendances', authenticateToken, requireOrganization, attendanceRoute);
app.use(
    '/api/dashboard',
    authenticateToken,
    requireOrganization,
    authorizePermissions('dashboard.view'),
    dashboardRoute
);
app.use('/api/leave', authenticateToken, requireOrganization, leaveRoute);
app.use('/api/me', authenticateToken, requireOrganization, meRoute);

app.get('/api', (req, res) => {
    const data = "Hello World";
    res.json(data)
})

app.use((err, req, res, next) => {
    if (err instanceof HttpError) {
        return res.status(err.statusCode).json({ message: err.message });
    }

    console.error(err.stack);
    res.status(500).json({message: "Something went wrong"});
})


app.listen(port, () => {
     console.log(`Server running at http://localhost:${port}`);
})
