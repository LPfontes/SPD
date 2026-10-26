import { Router } from 'express';
import relatoriosController from '../controllers/relatoriosController.js';

const router = Router();

router.get('/periodo', relatoriosController.relatorioPeriodo);

export default router;
