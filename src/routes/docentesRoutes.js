import { Router } from 'express';
import docentesController from '../controllers/docentesController.js';

const router = Router();

router.post('/', docentesController.create);
router.post('/confirmar-ocr', docentesController.confirmarDocenteOcr);
router.get('/', docentesController.list);
router.get('/:id', docentesController.getById);
router.put('/:id', docentesController.update);
router.delete('/:id', docentesController.remove);

export default router;
