import multer from 'multer';
import { processarImagemFrequencia, extrairCabecalho, extrairLinhasDocentes, reconciliarComBanco, normalizarTexto } from '../services/ocrService.js';

// Configuração do multer com armazenamento em memória (RAM) para processamento rápido
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // Limite de 15MB por imagem
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Formato de arquivo inválido. Envie uma imagem (JPG, PNG) ou PDF.'));
    }
  },
});

export const uploadMiddleware = upload.single('imagem');

export const ocrController = {
  /**
   * POST /api/reunioes/ocr-frequencia
   * Recebe o arquivo da folha de frequência, executa o OCR local e retorna os dados reconciliados
   */
  async processarFrequencia(req, res) {
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado. Envie o campo "imagem".' });
    }

    const { colegiado_id } = req.body;
    const colegiadoIdNum = colegiado_id ? Number(colegiado_id) : null;

    try {
      // Processa a imagem usando o motor Tesseract.js local
      const resultado = await processarImagemFrequencia(req.file.buffer, colegiadoIdNum);

      return res.status(200).json({
        sucesso: true,
        cabecalho: resultado.cabecalho,
        presencas: resultado.presencas,
        total_detectados: resultado.total_detectados,
      });
    } catch (err) {
      console.error('Erro no processamento OCR de frequência:', err);
      return res.status(500).json({
        error: 'Falha ao processar imagem da folha de frequência com OCR.',
        detalhes: err.message,
      });
    }
  },

  /**
   * POST /api/reunioes/ocr-texto
   * Permite simular ou testar diretamente com texto bruto de OCR sem depender de imagem
   */
  async processarTextoBruto(req, res) {
    const { texto, colegiado_id } = req.body;

    if (!texto) {
      return res.status(400).json({ error: 'Campo "texto" é obrigatório.' });
    }

    try {
      const linhas = normalizarTexto(texto);
      const cabecalho = extrairCabecalho(texto);
      const itensLinhas = extrairLinhasDocentes(linhas);
      const presencas = await reconciliarComBanco(itensLinhas, colegiado_id ? Number(colegiado_id) : null);

      return res.status(200).json({
        sucesso: true,
        cabecalho,
        presencas,
        total_detectados: presencas.length,
      });
    } catch (err) {
      console.error('Erro ao processar texto OCR:', err);
      return res.status(500).json({ error: 'Erro ao processar texto OCR.' });
    }
  },
};

export default ocrController;
