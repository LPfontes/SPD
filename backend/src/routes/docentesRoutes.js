import { Router } from 'express';
import docentesController from '../controllers/docentesController.js';

const router = Router();

router.post('/', docentesController.create);
router.post('/confirmar-ocr', docentesController.confirmarDocenteOcr);

// Operações de Edição e Exclusão em Massa
router.patch('/em-massa/colegiado', docentesController.atualizarColegiadoEmMassa);
router.post('/em-massa/excluir', docentesController.excluirEmMassa);
router.delete('/em-massa', docentesController.excluirEmMassa);

router.get('/', docentesController.list);
router.get('/:id/presencas', docentesController.getPresencas);
router.put('/:id/presencas', docentesController.updatePresencas);
router.get('/:id', docentesController.getById);
router.put('/:id', docentesController.update);
router.delete('/:id', docentesController.remove);

export default router;
