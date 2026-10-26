import { Router } from 'express';
import reunioesController from '../controllers/reunioesController.js';

const router = Router();

router.post('/', reunioesController.create);
router.get('/', reunioesController.list);
router.get('/:id', reunioesController.getById);
router.put('/:id', reunioesController.update);
router.delete('/:id', reunioesController.remove);

// Lançamento e finalização de presenças da reunião
router.post('/:id/presencas', reunioesController.registrarPresencas);

export default router;
