import { Router } from 'express';
import indicesController from '../controllers/indicesController.js';
import { autenticar, autorizar } from '../middlewares/authMiddleware.js';

const router = Router();

// Todas as rotas de índices exigem usuário autenticado
router.use(autenticar);

// Rota exclusiva para o docente visitante consultar suas próprias faltas e histórico
router.get('/me', indicesController.getMe);
router.post('/me/presencas/:presencaId/justificar', indicesController.solicitarJustificativa);

// Rotas gerais de consolidação e alerta de risco restritas ao Admin
router.get('/', autorizar(['ADMIN']), indicesController.list);
router.get('/risco', autorizar(['ADMIN']), indicesController.listRisco);

export default router;
