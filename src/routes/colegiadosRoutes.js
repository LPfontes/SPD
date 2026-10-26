import { Router } from 'express';
import colegiadosController from '../controllers/colegiadosController.js';

const router = Router();

router.get('/', colegiadosController.list);
router.post('/', colegiadosController.create);

export default router;
