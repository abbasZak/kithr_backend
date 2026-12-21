import express from "express";
import cors from 'cors';
import authenticationRoute from './routes/authenticationRoute.js';
import { authenticateToken } from './middlewares/authenticationMiddleware.js'
import { authorizeRoles } from './middlewares/authorizeMiddleware.js'
import employeeRoute from './routes/employeeRoute.js';
import departmentRoute from './routes/departmentRoute.js';
import roleRoute from './routes/roleRoute.js';
import attendanceRoute from './routes/attendanceRoute.js';
import dashboardRoute from './routes/dashboardRoute.js';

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

app.use('/api/employees', authenticateToken, authorizeRoles('hr', 'admin', 'organization_admin'), employeeRoute);
app.use('/api/departments', authenticateToken, departmentRoute);
app.use('/api/roles', roleRoute);
app.use('/api/attendances', attendanceRoute);
app.use(
    '/api/dashboard',
    authenticateToken,
    authorizeRoles('organization_admin', 'admin', 'hr'),
    dashboardRoute
);
app.get('/api', (req, res) => {
    const data = "Hello World";
    res.json(data)
})

app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({message: "Something went wrong"});
})


app.listen(port, () => {
     console.log(`Server running at http://localhost:${port}`);
})
