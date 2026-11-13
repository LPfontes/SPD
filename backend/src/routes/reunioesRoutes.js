import { Router } from 'express';
import reunioesController from '../controllers/reunioesController.js';
import ocrController, { uploadMiddleware } from '../controllers/ocrController.js';
import { autenticar, autorizar } from '../middlewares/authMiddleware.js';

const router = Router();

// Todas as rotas de reuniões exigem autenticação
router.use(autenticar);

// Rotas de avisos de justificativa: Restritas a Administradores
router.get('/justificativas-pendentes', autorizar(['ADMIN']), reunioesController.listarJustificativasPendentes);
router.patch('/presencas/:presencaId/validar-justificativa', autorizar(['ADMIN']), reunioesController.validarJustificativa);

// Rotas de leitura: Admin tem visão completa e Visitante visualiza reuniões agendadas
router.get('/', reunioesController.list);
router.get('/:id', reunioesController.getById);

// Rotas de escrita, gestão e OCR: Restritas a Administradores
router.post('/ocr-frequencia', autorizar(['ADMIN']), uploadMiddleware, ocrController.processarFrequencia);
router.post('/ocr-texto', autorizar(['ADMIN']), ocrController.processarTextoBruto);
router.post('/upload-imagem', autorizar(['ADMIN']), uploadMiddleware, ocrController.uploadImagem);

router.post('/', autorizar(['ADMIN']), reunioesController.create);
router.put('/:id', autorizar(['ADMIN']), reunioesController.update);
router.delete('/:id', autorizar(['ADMIN']), reunioesController.remove);

// Lançamento, alteração e finalização de presenças da reunião
router.post('/:id/presencas', autorizar(['ADMIN']), reunioesController.registrarPresencas);
router.put('/:id/presencas', autorizar(['ADMIN']), reunioesController.registrarPresencas);

export default router;
