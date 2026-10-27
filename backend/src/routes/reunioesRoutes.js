import { Router } from 'express';
import reunioesController from '../controllers/reunioesController.js';
import ocrController, { uploadMiddleware } from '../controllers/ocrController.js';

const router = Router();

// OCR e Upload de Imagens de Presença/Ata
router.post('/ocr-frequencia', uploadMiddleware, ocrController.processarFrequencia);
router.post('/ocr-texto', ocrController.processarTextoBruto);
router.post('/upload-imagem', uploadMiddleware, ocrController.uploadImagem);

router.post('/', reunioesController.create);
router.get('/', reunioesController.list);
router.get('/:id', reunioesController.getById);
router.put('/:id', reunioesController.update);
router.delete('/:id', reunioesController.remove);

// Lançamento, alteração e finalização de presenças da reunião
router.post('/:id/presencas', reunioesController.registrarPresencas);
router.put('/:id/presencas', reunioesController.registrarPresencas);

export default router;
