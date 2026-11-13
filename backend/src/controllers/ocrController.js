import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { processarImagemFrequencia, extrairCabecalho, extrairLinhasDocentes, reconciliarComBanco, normalizarTexto } from '../services/ocrService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isTestEnvironment = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
export const uploadsDir = isTestEnvironment
  ? path.join(__dirname, '../../uploads_test')
  : path.join(__dirname, '../../uploads');

export function salvarArquivoUpload(buffer, originalname, mimetype, prefixo = 'presenca') {
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  let extensao = '.png';
  if (mimetype === 'image/jpeg') extensao = '.jpg';
  else if (mimetype === 'image/webp') extensao = '.webp';
  else if (originalname) {
    const ext = path.extname(originalname);
    if (ext) extensao = ext.toLowerCase();
  }

  const filename = `${prefixo}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${extensao}`;
  const filePath = path.join(uploadsDir, filename);
  fs.writeFileSync(filePath, buffer);

  return `/uploads/${filename}`;
}

// Configuração do multer com armazenamento em memória (RAM) para processamento rápido
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // Limite de 15MB por imagem
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else if (file.mimetype === 'application/pdf') {
      cb(new Error('PDFs diretos não são suportados nativamente pelo OCR. Por favor, envie uma imagem da página (PNG ou JPG).'));
    } else {
      cb(new Error('Formato de arquivo inválido. Envie uma imagem (JPG, PNG ou WEBP).'));
    }
  },
});

export const uploadMiddleware = (req, res, next) => {
  upload.single('imagem')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    next();
  });
};

export const ocrController = {
  /**
   * POST /api/reunioes/ocr-frequencia
   * Recebe o arquivo da folha de frequência/presença, executa o OCR local, salva a imagem no backend e retorna os dados reconciliados
   */
  async processarFrequencia(req, res) {
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado. Envie o campo "imagem".' });
    }

    if (req.file.buffer.slice(0, 4).toString() === '%PDF') {
      return res.status(400).json({
        error: 'Arquivos PDF não podem ser lidos diretamente como imagem. Por favor converta ou envie em formato PNG/JPG.',
      });
    }

    const { colegiado_id } = req.body;
    const colegiadoIdNum = colegiado_id ? Number(colegiado_id) : null;

    try {
      // Salva a imagem da folha de presença/frequência no backend
      let imagemUrl = null;
      try {
        imagemUrl = salvarArquivoUpload(req.file.buffer, req.file.originalname, req.file.mimetype, 'folha_presenca');
      } catch (errUpload) {
        console.warn('Aviso: Não foi possível gravar imagem no disco:', errUpload.message);
      }

      // Processa a imagem usando o motor Tesseract.js local
      const resultado = await processarImagemFrequencia(req.file.buffer, colegiadoIdNum);

      const presencasFormatadas = (resultado.presencas || []).map((p) => ({
        ...p,
        encontrado: p.encontrado !== undefined ? p.encontrado : !!p.cadastrado_no_sistema,
        nome_lido_ocr: p.nome_lido_ocr || p.nome_lido,
        siape_lido_ocr: p.siape_lido_ocr || p.siape_lido || p.siape,
      }));

      return res.status(200).json({
        sucesso: true,
        folha_frequencia_url: imagemUrl,
        imagem_url: imagemUrl,
        cabecalho: resultado.cabecalho,
        numero_reuniao: resultado.cabecalho?.numero,
        tipo_reuniao: resultado.cabecalho?.tipo,
        data_reuniao: resultado.cabecalho?.data,
        horario: resultado.cabecalho?.horario,
        colegiado_detectado: resultado.cabecalho?.colegiado_detectado,
        presencas: presencasFormatadas,
        docentes: presencasFormatadas,
        reconhecidos: resultado.reconhecidos,
        nao_encontrados: resultado.nao_encontrados,
        total_detectados: resultado.total_detectados,
        total_reconhecidos: resultado.total_reconhecidos,
        total_nao_encontrados: resultado.total_nao_encontrados,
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
   * POST /api/reunioes/upload-imagem
   * Endpoint direto para upload e salvamento de imagem no servidor
   */
  async uploadImagem(req, res) {
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado. Envie o campo "imagem".' });
    }

    try {
      const imagemUrl = salvarArquivoUpload(req.file.buffer, req.file.originalname, req.file.mimetype);
      return res.status(200).json({
        sucesso: true,
        imagem_url: imagemUrl,
        filename: path.basename(imagemUrl),
      });
    } catch (err) {
      console.error('Erro no upload de imagem:', err);
      return res.status(500).json({ error: 'Erro ao salvar arquivo no servidor.', detalhes: err.message });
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

      const reconhecidos = presencas.filter((p) => p.cadastrado_no_sistema);
      const naoEncontrados = presencas.filter((p) => !p.cadastrado_no_sistema);

      return res.status(200).json({
        sucesso: true,
        cabecalho,
        presencas,
        reconhecidos,
        nao_encontrados: naoEncontrados,
        total_detectados: presencas.length,
        total_reconhecidos: reconhecidos.length,
        total_nao_encontrados: naoEncontrados.length,
      });
    } catch (err) {
      console.error('Erro ao processar texto OCR:', err);
      return res.status(500).json({ error: 'Erro ao processar texto OCR.' });
    }
  },
};

export default ocrController;
