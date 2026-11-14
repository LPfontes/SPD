import { Router } from 'express';
import usuariosController from '../controllers/usuariosController.js';
import { autenticar, autorizar } from '../middlewares/authMiddleware.js';

const router = Router();

// Todas as rotas de gerenciamento de usuários são restritas a administradores
router.use(autenticar, autorizar(['ADMIN']));

router.post('/', usuariosController.create);
router.get('/visitantes-atividade', usuariosController.listarAtividadeVisitantes);
router.get('/', usuariosController.list);
router.put('/:id', usuariosController.update);
router.delete('/:id', usuariosController.remove);

export default router;

