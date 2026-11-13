import { Router } from 'express';
import authController from '../controllers/authController.js';
import { autenticar } from '../middlewares/authMiddleware.js';

const router = Router();

// Rota pública de login
router.post('/login', authController.login);

// Rota protegida para consultar sessão do usuário logado
router.get('/me', autenticar, authController.me);

export default router;

