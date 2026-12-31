import express from 'express';
import { authenticateToken } from '../../middlewares/authenticationMiddleware.js';
import { registerUser, loginUser, getSession, getInvite, acceptInvite } from './auth.controller.js';
  
const router = express.Router();

router.post('/', registerUser);
router.post('/login', loginUser);
router.get('/session', authenticateToken, getSession);
// POST so the token stays out of URLs and server logs
router.post('/invite', getInvite);
router.post('/accept-invite', acceptInvite);

export default router;