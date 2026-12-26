import express from 'express';
import { registerUser, loginUser, acceptInvite } from './auth.controller.js';
  
const router = express.Router();

router.post('/', registerUser);
router.post('/login', loginUser);
router.post('/accept-invite', acceptInvite);

export default router;