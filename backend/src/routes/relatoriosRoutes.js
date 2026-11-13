import { Router } from 'express';
import relatoriosController from '../controllers/relatoriosController.js';
import { autenticar, autorizar } from '../middlewares/authMiddleware.js';

const router = Router();

// Relatórios analíticos e institucionais restritos a administradores
router.use(autenticar, autorizar(['ADMIN']));

router.get('/periodo', relatoriosController.relatorioPeriodo);
router.get('/assiduidade', relatoriosController.relatorioPeriodo);

export default router;
