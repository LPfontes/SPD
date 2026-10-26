import { Router } from 'express';
import colegiadosController from '../controllers/colegiadosController.js';

const router = Router();

router.get('/', colegiadosController.list);
router.post('/', colegiadosController.create);
router.put('/:id', colegiadosController.update);
router.delete('/:id', colegiadosController.remove);

export default router;
