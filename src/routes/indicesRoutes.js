import { Router } from 'express';
import indicesController from '../controllers/indicesController.js';

const router = Router();

router.get('/', indicesController.list);
router.get('/risco', indicesController.listRisco);

export default router;
