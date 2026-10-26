import { createWorker } from 'tesseract.js';
import pool from '../db/index.js';

/**
 * Normaliza e limpa linhas de texto removendo caracteres especiais de OCR
 */
export function normalizarTexto(texto) {
  if (!texto) return '';
  return texto
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

/**
 * Extrai informações estruturadas do cabeçalho da folha de frequência
 */
export function extrairCabecalho(textoBruto) {
  const cabecalho = {
    numero: null,
    tipo: 'ORDINARIA',
    data: null,
    horario: null,
    colegiado_detectado: null,
  };

  // 1. Número da reunião (ex: "31ª Reunião", "31a Reuniao", "Reunião Ordinária nº 31")
  const matchNumero = textoBruto.match(/(\d{1,3})\s*[ªºaA°]?\s*Reuni[ãa]o/i) ||
                      textoBruto.match(/Reuni[ãa]o\s*(?:Ordin[áa]ria|Extraordin[áa]ria)?\s*(?:n[º°]?\s*)?(\d{1,3})/i);
  if (matchNumero) {
    cabecalho.numero = parseInt(matchNumero[1], 10);
  }

  // 2. Tipo da reunião
  if (/Extraordin[áa]ria/i.test(textoBruto)) {
    cabecalho.tipo = 'EXTRAORDINARIA';
  } else {
    cabecalho.tipo = 'ORDINARIA';
  }

  // 3. Data (ex: "Dia 16/10/2026", "16/10/2026", "16-10-2026")
  const matchData = textoBruto.match(/(\d{1,2})[\/\.-](\d{1,2})[\/\.-](\d{4})/);
  if (matchData) {
    const dia = matchData[1].padStart(2, '0');
    const mes = matchData[2].padStart(2, '0');
    const ano = matchData[3];
    cabecalho.data = `${ano}-${mes}-${dia}`;
  }

  // 4. Horário (ex: "14h", "14:00", "14h30")
  const matchHorario = textoBruto.match(/(\d{1,2})[hH](\d{2})?/) || textoBruto.match(/(\d{1,2}):(\d{2})/);
  if (matchHorario) {
    const hora = matchHorario[1].padStart(2, '0');
    const minuto = (matchHorario[2] || '00').padStart(2, '0');
    cabecalho.horario = `${hora}:${minuto}`;
  }

  // 5. Órgão / Colegiado detectado
  const matchColegiado = textoBruto.match(/COLEGIADO\s*(?:DO)?\s*([^\n\r]+)/i) ||
                         textoBruto.match(/DEPARTAMENTO\s*DE\s*([^\n\r]+)/i);
  if (matchColegiado) {
    cabecalho.colegiado_detectado = matchColegiado[0].trim();
  }

  return cabecalho;
}

/**
 * Extrai as linhas de docentes com SIAPE, Nome e inferência de presença
 */
export function extrairLinhasDocentes(linhasTexto) {
  const docentesEncontrados = [];

  for (let linha of linhasTexto) {
    if (!linha || linha.trim().length === 0) continue;

    // Ignora linhas de cabeçalho puro de colunas
    if (/^\s*(?:N\.?\s+)?NOME\s+(?:SIAPE|NOME\/SIAPE)\s+ASSINATURA/i.test(linha)) {
      continue;
    }

    // Caso especial: linha fundida contendo "TÉCNICOS-ADMINISTRATIVO ... TÉCNICO EM ENFERMAGEM ..."
    if (linha.includes('TÉCNICO EM ENFERMAGEM') && linha.includes('TÉCNICO')) {
      const idx = linha.indexOf('TÉCNICO EM ENFERMAGEM');
      if (idx > 0) {
        linha = linha.substring(idx);
      }
    }

    // 1. Padrão com número de ordem no início: "01 Andréa Mendes Araújo 17467132 [ASSINATURA]"
    // ou "14 Juliana Nunes Abath Cananéa  - "
    const matchComNumero = linha.match(/^\s*(\d{1,2})\s+([A-Za-zÀ-ÿ\s\.\-]+?)\s+(?:(\d{5,8})|(-))\s*(.*)$/);

    if (matchComNumero) {
      const numOrdem = parseInt(matchComNumero[1], 10);
      const nomeLimpo = matchComNumero[2].trim().replace(/\s+/g, ' ');
      const siape = matchComNumero[3] || null;
      const aposSiape = (matchComNumero[5] || '').trim().toUpperCase();

      let statusSugerido = 'FALTA';
      let justificativa = null;

      if (/AFASTAMENTO|LICEN[CÇ]A|ATESTADO|F[EÉ]RIAS|VIAGEM|CONGRESSO/i.test(aposSiape)) {
        statusSugerido = 'JUSTIFICADA';
        if (/AFASTAMENTO/i.test(aposSiape)) justificativa = 'AFASTAMENTO';
        else if (/LICEN/i.test(aposSiape)) justificativa = 'LICENÇA';
        else if (/ATESTADO/i.test(aposSiape)) justificativa = 'ATESTADO MÉDICO';
        else justificativa = aposSiape;
      } else if (aposSiape.length > 0 && aposSiape !== '-' && aposSiape !== '.') {
        statusSugerido = 'PRESENTE';
      }

      docentesEncontrados.push({
        ordem: numOrdem,
        nome_lido: nomeLimpo,
        siape_lido: siape,
        status_sugerido: statusSugerido,
        justificativa,
      });
      continue;
    }

    // 2. Padrão para Técnicos Administrativos ou linhas sem número de ordem
    // Ex: "TÉCNICO EM ENFERMAGEM Aline Paiva Feitosa  - 1759079"
    // ou "TÉCNICO EM CUIDADOS DE IDOSOS Liana Oliveira Biam - 1761550"
    const matchSiape = linha.match(/\b(\d{5,8})\b/);
    if (matchSiape) {
      const siape = matchSiape[1];
      const indexSiape = linha.indexOf(siape);
      let antesSiape = linha.substring(0, indexSiape).trim();

      // Remove prefixos de cargo conhecidos sem consumir o nome do servidor
      antesSiape = antesSiape.replace(
        /^(?:TÉCNICO\s+(?:EM\s+)?(?:ENFERMAGEM|CUIDADOS\s+DE\s+IDOSOS|[A-Za-zÀ-ÿ]+(?:\s+DE\s+[A-Za-zÀ-ÿ]+)?)|REPRESENTANTE\s+DISCENTE)\s*[-–_\|]*\s*/i,
        ''
      );
      antesSiape = antesSiape.replace(/^TÉCNICO\s+/i, '');
      antesSiape = antesSiape.replace(/[-–_\|]+$/, '').trim();
      const nomeLimpo = antesSiape.replace(/^\d+[\s\.\-]+/, '').trim().replace(/\s+/g, ' ');

      const aposSiape = linha.substring(indexSiape + siape.length).trim().toUpperCase();

      let statusSugerido = 'FALTA';
      let justificativa = null;

      if (/AFASTAMENTO|LICEN[CÇ]A|ATESTADO|F[EÉ]RIAS|VIAGEM|CONGRESSO/i.test(aposSiape)) {
        statusSugerido = 'JUSTIFICADA';
        justificativa = /AFASTAMENTO/i.test(aposSiape) ? 'AFASTAMENTO' : aposSiape;
      } else if (aposSiape.length > 0 && aposSiape !== '-' && aposSiape !== '.') {
        statusSugerido = 'PRESENTE';
      }

      if (nomeLimpo.length >= 3) {
        docentesEncontrados.push({
          ordem: null,
          nome_lido: nomeLimpo,
          siape_lido: siape,
          status_sugerido: statusSugerido,
          justificativa,
        });
      }
    }
  }

  return docentesEncontrados;
}

/**
 * Cruza os dados extraídos pelo OCR com a base de dados SQL
 */
export async function reconciliarComBanco(itensExtraidos, colegiadoId = null) {
  const reconciliados = [];

  for (const item of itensExtraidos) {
    let docenteBanco = null;

    // 1. Busca prioritária por SIAPE
    const resSiape = await pool.query(
      `SELECT d.id, d.nome, d.siape, d.colegiado_id, c.nome AS colegiado_nome
       FROM docente d
       JOIN colegiado c ON d.colegiado_id = c.id
       WHERE d.siape = $1`,
      [item.siape_lido]
    );

    if (resSiape.rows.length > 0) {
      docenteBanco = resSiape.rows[0];
    } else {
      // 2. Fallback: busca por similaridade de nome
      const resNome = await pool.query(
        `SELECT d.id, d.nome, d.siape, d.colegiado_id, c.nome AS colegiado_nome
         FROM docente d
         JOIN colegiado c ON d.colegiado_id = c.id
         WHERE d.nome ILIKE $1`,
        [`%${item.nome_lido}%`]
      );
      if (resNome.rows.length > 0) {
        docenteBanco = resNome.rows[0];
      }
    }

    reconciliados.push({
      docente_id: docenteBanco ? docenteBanco.id : null,
      docente_nome: docenteBanco ? docenteBanco.nome : item.nome_lido,
      nome_lido: item.nome_lido,
      siape: docenteBanco ? docenteBanco.siape : item.siape_lido,
      siape_lido: item.siape_lido,
      colegiado_id: docenteBanco ? docenteBanco.colegiado_id : colegiadoId,
      colegiado_nome: docenteBanco ? docenteBanco.colegiado_nome : null,
      status: item.status_sugerido,
      justificativa: item.justificativa,
      cadastrado_no_sistema: !!docenteBanco,
    });
  }

  return reconciliados;
}

/**
 * Função principal: Executa o Tesseract.js e o pipeline de extração completo
 */
export async function processarImagemFrequencia(imagemInput, colegiadoId = null) {
  let worker = null;
  let textoExtraido = '';

  try {
    // Inicializa o worker do Tesseract
    worker = await createWorker('por');
    const ret = await worker.recognize(imagemInput);
    textoExtraido = ret.data.text;
  } catch (err) {
    console.warn('Falha no motor Tesseract, tentando com idioma eng ou fallback:', err.message);
    if (!worker) {
      worker = await createWorker('eng');
      const ret = await worker.recognize(imagemInput);
      textoExtraido = ret.data.text;
    }
  } finally {
    if (worker) {
      await worker.terminate();
    }
  }

  const linhas = normalizarTexto(textoExtraido);
  const cabecalho = extrairCabecalho(textoExtraido);
  const itensLinhas = extrairLinhasDocentes(linhas);
  const presencasReconciliadas = await reconciliarComBanco(itensLinhas, colegiadoId);

  const reconhecidos = presencasReconciliadas.filter((p) => p.cadastrado_no_sistema);
  const naoEncontrados = presencasReconciliadas.filter((p) => !p.cadastrado_no_sistema);

  return {
    cabecalho,
    presencas: presencasReconciliadas,
    reconhecidos,
    nao_encontrados: naoEncontrados,
    total_detectados: presencasReconciliadas.length,
    total_reconhecidos: reconhecidos.length,
    total_nao_encontrados: naoEncontrados.length,
    texto_bruto_ocr: textoExtraido,
  };
}

export default {
  normalizarTexto,
  extrairCabecalho,
  extrairLinhasDocentes,
  reconciliarComBanco,
  processarImagemFrequencia,
};
