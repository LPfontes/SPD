import { createWorker, PSM } from 'tesseract.js';
import sharp from 'sharp';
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
 * Repara tokens de SIAPE com erros típicos de substituição de OCR
 * Exemplo: 'TO7226' -> '707226' (T->7, O->0), 'S0269' -> '50269' (S->5), 'l048500' -> '1048500'
 */
export function repararSiapeOcr(token) {
  if (!token) return null;
  const limpo = token.trim().replace(/[.,;:|/_\-]+$/, '').replace(/^[.,;:|/_\-]+/, '');
  if (/^\d{5,8}$/.test(limpo)) return limpo;

  // Substituições comuns de OCR em campos numéricos (5 a 8 caracteres)
  if (/^[0-9OoDIl|!ZzEASsGbTtBgq]{5,8}$/.test(limpo)) {
    const mapaConfusao = {
      O: '0', o: '0', D: '0',
      I: '1', l: '1', '|': '1', '!': '1',
      Z: '2', z: '2',
      E: '3',
      A: '4',
      S: '5', s: '5',
      G: '6', b: '6',
      T: '7', t: '7',
      B: '8',
      g: '9', q: '9',
    };
    const reparado = limpo.replace(/[OoDIl|!ZzEASsGbTtBgq]/g, (m) => mapaConfusao[m] || m);
    if (/^\d{5,8}$/.test(reparado)) {
      return reparado;
    }
  }
  return null;
}

/**
 * Repara números de ordem da coluna de numeração com erros comuns de OCR (ex: Ol->1, O8->8, 0l->1)
 */
export function repararNumeroOrdemOcr(token) {
  if (!token) return null;
  const limpo = token.trim().replace(/^[|│┃¦.\-_]+|[|│┃¦.\-_]+$/g, '');
  if (/^\d{1,2}$/.test(limpo)) {
    return parseInt(limpo, 10);
  }
  if (/^[Oo0][0-9lIbB]$|^[0-9][lI]$|^[Oo0][0-9]$/i.test(limpo)) {
    const mapa = { O: '0', o: '0', l: '1', I: '1', '|': '1', S: '5', s: '5', b: '6', B: '8' };
    const numStr = limpo.replace(/[OolISsbB|]/g, (m) => mapa[m] || m);
    if (/^\d{1,2}$/.test(numStr)) {
      return parseInt(numStr, 10);
    }
  }
  return null;
}

/**
 * Remove pipes (|), numeração de ordem residual e artefatos de tabela do nome extraído por OCR
 */
export function limparNomeOcr(str) {
  if (!str) return '';
  return str
    .replace(/[|│┃¦"”'“~`@#$%^*+=<>?\/\\\[\]{}]/g, ' ')
    // Remove prefixos ruidosos antes do número de ordem (ex: "NS 15 Marcella", "Fo 12 Jairo", "L18 Márcia", "$ 24 Verbena", "LOS Betânia")
    .replace(/^\s*(?:[A-Za-z$]{1,3}\s+)?(?:[0-9]{1,2}|[Oo0Ll][0-9lIbB]|[OoLl][0-9]|[0-9][lI]|L[O0]S|N[oº°.]?|\d{1,2}[ªº°]?)\s+/i, '')
    .replace(/^\s*(?:[0-9]{1,2}|[Oo0Ll][0-9lIbB]|[OoLl][0-9]|[0-9][lI]|N[oº°.]?|\d{1,2}[ªº°]?)\s+/i, '')
    .replace(/^\s*(?:T[EÉ]CNICO|[E!I]*NICO|[E!I]*NO)\s+(?:EM\s+)?(?:ENFERMAGEM|CUIDADOS\s+DE\s+IDOSOS)\s*/i, '')
    .replace(/^\s*[-–—_.:,;()]+\s*/, '')
    .replace(/\s*[-–—_.:,;()]+\s*$/, '')
    .replace(/\s+(?:[a-z]{1,2}|[0-9]{1,2}|=|:|\]|\[)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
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
  // Procura padrões comuns de colegiados acadêmicos, cursos e departamentos com suporte a múltiplas linhas
  const linhasTexto = textoBruto.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  let colDetectado = null;

  for (let i = 0; i < linhasTexto.length; i++) {
    const linha = linhasTexto[i];
    if (/(?:C[O0o]L[EÉeé0]GIAD[O0o]|C[O0o]NSELH[O0o]|C[O0o][O0o]RDENA[CÇ][AÃ]O|DEPARTAMENT[O0o]|CURS[O0o])/i.test(linha)) {
      if (/^\s*(?:ASSINATURA|NOWE|SIAPE|NOME|PRESENCIAL|\d{1,3}[ªºaA°]?\s*REUNI[AÃ]O|DIA\s+\d)/i.test(linha)) continue;

      let linhaAtual = linha;

      // Verifica se a linha seguinte é uma continuação do nome do colegiado/departamento (ex: quebra de linha de títulos longos)
      if (i + 1 < linhasTexto.length) {
        const prox = linhasTexto[i + 1];
        const ehParada = /^\s*(?:\d{1,3}[ªºaA°]?\s*REUNI[AÃ]O|DIA\s+\d|PRESENCIAL|ASSINATURA|SIAPE|NOME|\b\d{1,2}h\b)/i.test(prox);
        const pareceContinuacao =
          /[,–—\-\/]\s*$/.test(linhaAtual) ||
          /\b(?:DE|DO|DA|DOS|DAS|E|COM|EM)\s*$/i.test(linhaAtual) ||
          /\([A-Z0-9\-]+\)/.test(prox) ||
          /(?:PROMO[CÇ][AÃ]O|ASSIST[EÊ]NCIA|SA[UÚ]DE|CURSO|CAMPUS|DRPAS|CPT|ETS|UFPB)/i.test(prox);

        if (!ehParada && pareceContinuacao) {
          linhaAtual += ' ' + prox;
          i++; // avança o cursor pois a linha foi absorvida
        }
      }

      let limpa = linhaAtual
        .replace(/^[|│┃¦.\-_:;, ]+/, '')
        .replace(/[|│┃¦.\-_:;, ]+$/, '')
        .replace(/\s+/g, ' ')
        .trim();

      limpa = limpa.replace(/^FREQU[EÊ]NCIA\s+(?:DA\s+REUNI[AÃ]O\s+|DE\s+REUNI[AÃ]O\s+)?(?:D[OAE]S?|EM)?\s*/i, '');
      limpa = limpa.replace(/^ATA\s+(?:DA\s+REUNI[AÃ]O\s+|DE\s+REUNI[AÃ]O\s+)?(?:D[OAE]S?|EM)?\s*/i, '');
      limpa = limpa.replace(/^FOLHA\s+(?:DE\s+PRESEN[CÇ]A\s+)?(?:D[OAE]S?|EM)?\s*/i, '');

      if (limpa.length >= 3) {
        colDetectado = limpa;
        if (/C[O0o]L[EÉeé0]GIAD[O0o]/i.test(linha)) {
          break;
        }
      }
    }
  }

  // Fallback para regex direto no texto bruto
  if (!colDetectado) {
    const matchColegiado = textoBruto.match(/(?:C[O0o]L[EÉeé0]GIAD[O0o]|DEPARTAMENT[O0o]\s*DE|CURS[O0o]\s*DE|C[O0o]NSELH[O0o]\s*DE)\s*(?:D[OAE]S?)?\s*([^\n\r]+)/i);
    if (matchColegiado) {
      let colLido = matchColegiado[0].trim().replace(/[|│┃¦,.:;_\-–—]+$/, '').trim();
      colLido = colLido.replace(/^FREQU[EÊ]NCIA\s+(?:D[OAE]S?\s*)?/i, '');
      colDetectado = colLido;
    }
  }

  if (colDetectado) {
    cabecalho.colegiado_detectado = colDetectado;
  }

  return cabecalho;
}

/**
 * Classifica o texto encontrado na coluna de assinatura (após o SIAPE)
 * em PRESENTE, FALTA ou JUSTIFICADA.
 * - Detecta palavras de justificativa (AFASTAMENTO, FÉRIAS, LICENÇA, ATESTADO, JUSTIFICADO(A), GREVE, etc.) -> JUSTIFICADA
 * - Detecta a letra 'F' isolada (ex: "F", "F.", "| F") ou as palavras "FALTA" / "AUSENTE" -> FALTA
 * - Detecta vazia, traço '-' ou ruído de 1 caractere de borda ('|', '[', ']', '.') -> FALTA
 * - Qualquer outra rubrica/assinatura -> PRESENTE
 */
export function classificarAssinaturaOcr(textoAssinatura) {
  const bruto = (textoAssinatura || '').trim();
  const limpo = bruto
    .replace(/^[|│┃¦\[\](){}.,;:\-_–—\s]+|[|│┃¦\[\](){}.,;:\-_–—\s]+$/g, '')
    .trim();

  if (!limpo) {
    return { status_sugerido: 'FALTA', justificativa: null };
  }

  // 1. Verifica justificativas explícitas (incluindo variações com ruído de OCR como FERIA, TERIA, JUSTIFICAD)
  if (/AFASTAMENT|LICEN[CÇ]|ATESTAD|[FT][EÉ]RIA|VIAGEM|CONGRESSO|JUSTIFICAD|GREVE/i.test(limpo)) {
    let justificativa = limpo.toUpperCase();
    if (/AFASTAMENT/i.test(limpo)) justificativa = 'AFASTAMENTO';
    else if (/[FT][EÉ]RIA/i.test(limpo)) justificativa = 'FÉRIAS';
    else if (/LICEN/i.test(limpo)) justificativa = 'LICENÇA';
    else if (/ATESTAD/i.test(limpo)) justificativa = 'ATESTADO MÉDICO';
    else if (/JUSTIFICAD/i.test(limpo)) justificativa = 'JUSTIFICADO';
    else if (/GREVE/i.test(limpo)) justificativa = 'GREVE';
    return { status_sugerido: 'JUSTIFICADA', justificativa };
  }

  // 2. Verifica marcação explícita de FALTA: letra "F" na coluna de assinatura (ex: "F", "F.", "LE", "LF", "E", "3:E", "Cs E") ou palavras "FALTA" / "AUSENTE"
  if (
    /^(?:F|F\.|FALTA|FALTOU|AUSENTE)$/i.test(limpo) ||
    /\b(?:FALTA|FALTOU|AUSENTE)\b/i.test(limpo) ||
    /^(?:[|lI1\[L0-9:;\s]{0,4})?[FE]\.?$/i.test(limpo) ||
    /^(?:[A-Za-z]{1,2}\s+)?[FE]$/i.test(limpo)
  ) {
    return { status_sugerido: 'FALTA', justificativa: null };
  }

  // 3. Descarta artefatos curtos de borda/ruído (1 caractere qualquer ou 2 caracteres sem letras minúsculas/vogais que são ruído de borda)
  if (limpo.length <= 1) {
    return { status_sugerido: 'FALTA', justificativa: null };
  }

  return { status_sugerido: 'PRESENTE', justificativa: null };
}

/**
 * Extrai as linhas de docentes com SIAPE, Nome e inferência de presença
 */
export function extrairLinhasDocentes(linhasTexto) {
  const docentesEncontrados = [];

  for (let linha of linhasTexto) {
    if (!linha || linha.trim().length === 0) continue;

    // Caso especial: linha fundida contendo cabeçalho TAE e primeiro TAE
    if (linha.includes('TÉCNICO EM ENFERMAGEM') && linha.includes('TÉCNICO')) {
      const idx = linha.indexOf('TÉCNICO EM ENFERMAGEM');
      if (idx > 0) {
        linha = linha.substring(idx);
      }
    }

    // Ignora linha de cabeçalho de colunas e seções administrativas sem SIAPE
    if (/^\s*(?:N\.?\s+)?NOME\s+(?:SIAPE|NOME\/SIAPE)?\s+ASSINATURA/i.test(linha) ||
        (/(?:ASSINATURA|ASI[AÁ]TURA|NOME[\s\/]*SIAPE|NOWE|NOWERIAPE|ADMINISTRATI[VW]O|DISCENTE|RERESENTANTE|REPRESENTANTE)/i.test(linha) && !/\b\d{5,8}\b/.test(linha))) {
      continue;
    }
    if (/(?:UNIVERSIDADE|FEDERAL\s+DA\s+PARA[IÍ]BA|CENTRO\s+PROFISSIONAL|TECNOL[OÓ]GICO|ESCOLA\s+T[EÉ]CNICA|DEPARTAMENTO\s+DE\s+REGISTRO|DEPART\s+AMENTO|FREQU[EÊ]NCIA\s+DO\s+COLEGIADO|PROMO[CÇ][AÃ]O|ASSIST[EÊ]NCIA|DRPAS|CPT-ETS|ETS-UFPB|\d{1,2}[ªºaA°]?\s*Reuni[ãa]o|PRESENCIAL|Dia\s+\d{1,2}|\b\d{1,2}h\b)/i.test(linha)) {
      continue;
    }

    // 1. Padrão com número de ordem no início: "01 Andréa Mendes Araújo 17467132 [ASSINATURA]" ou com traço "14 Juliana Nunes ... - "
    // ou com token numérico com OCR ruidoso (ex: TO7226, S0269) ou ruídos na numeração (ex: Ol, O8)
    const matchComNumero = linha.match(/^\s*(?:[|│┃¦\[\]]\s*)?([0-9Oo][0-9lIOo]?|\d{1,2})\s*(?:[|│┃¦\[\]]\s*)?([A-Za-zÀ-ÿ'\s.\-|│┃¦]+?)\s+(?:[|│┃¦\[\]]\s*)?(?:(\d{5,8})|(-))\s*(.*)$/);
    let numOrdem1 = null;
    let nomeLimpo1 = null;
    let siape1 = null;
    let aposSiape1 = '';

    if (matchComNumero) {
      numOrdem1 = repararNumeroOrdemOcr(matchComNumero[1]);
      nomeLimpo1 = limparNomeOcr(matchComNumero[2]);
      siape1 = matchComNumero[3] || null;
      aposSiape1 = (matchComNumero[5] || '').trim().toUpperCase();
    } else {
      // Procura tokens com possíveis substituições de OCR no SIAPE (ex: TO7226, S0269) ou no número de ordem (ex: Ol, O8)
      const tokensLinha = linha.trim().split(/\s+/);
      const numOrdemCandidato = tokensLinha.length >= 3 ? repararNumeroOrdemOcr(tokensLinha[0]) : null;
      if (tokensLinha.length >= 3 && numOrdemCandidato !== null) {
        for (let i = tokensLinha.length - 1; i >= 1; i--) {
          const siapeCandidato = repararSiapeOcr(tokensLinha[i]);
          if (siapeCandidato) {
            numOrdem1 = numOrdemCandidato;
            nomeLimpo1 = limparNomeOcr(tokensLinha.slice(1, i).join(' '));
            siape1 = siapeCandidato;
            aposSiape1 = tokensLinha.slice(i + 1).join(' ').trim().toUpperCase();
            break;
          }
        }
      }
    }

    if (nomeLimpo1 && nomeLimpo1.length >= 2) {
      const { status_sugerido: statusSugerido, justificativa } = classificarAssinaturaOcr(aposSiape1);

      docentesEncontrados.push({
        ordem: numOrdem1,
        nome_lido: nomeLimpo1,
        siape_lido: siape1,
        status_sugerido: statusSugerido,
        justificativa,
      });
      continue;
    }

    // 2. Padrão para Técnicos Administrativos no formato limpo
    const matchSiapeLimpo = linha.match(/\b(\d{5,8})\b/);
    if (matchSiapeLimpo && !linha.includes('[')) {
      const siape2 = matchSiapeLimpo[1];
      const indexSiape = linha.indexOf(siape2);
      let antesSiape = linha.substring(0, indexSiape).trim();

      antesSiape = antesSiape.replace(
        /^(?:T[EÉ]CNICO\s+(?:EM\s+)?(?:ENFERMAGEM|CUIDADOS\s+DE\s+IDOSOS|[A-Za-zÀ-ÿ]+(?:\s+DE\s+[A-Za-zÀ-ÿ]+)?)|REPRESENTANTE\s+DISCENTE)\s*[-–_\|]*\s*/i,
        ''
      );
      antesSiape = antesSiape.replace(/^T[EÉ]CNICO\s+/i, '');
      antesSiape = antesSiape.replace(/[-–_\|]+$/, '').trim();
      const nomeLimpo2 = limparNomeOcr(antesSiape.replace(/^\d+[\s\.\-]+/, ''));

      const aposSiape2 = linha.substring(indexSiape + siape2.length).trim().toUpperCase();
      const { status_sugerido: statusSugerido, justificativa } = classificarAssinaturaOcr(aposSiape2);

      if (nomeLimpo2.length >= 3) {
        docentesEncontrados.push({
          ordem: null,
          nome_lido: nomeLimpo2,
          siape_lido: siape2,
          status_sugerido: statusSugerido,
          justificativa,
        });
        continue;
      }
    }

    // 3. Fallback para linhas com artefatos de tabela OCR (letras, pipes e colunas fundidas)
    let limpa = linha.replace(/[\[\]\|_—–]/g, ' ').replace(/\s+/g, ' ').trim();
    if (limpa.length < 3) continue;

    const matchSiape = limpa.match(/\b(\d{5,8})\b/);
    let siape3 = matchSiape ? matchSiape[1] : null;
    let tokenSiapeOriginal = siape3;

    if (!siape3) {
      const tokensLimpos = limpa.split(/\s+/);
      for (const t of tokensLimpos) {
        const reparado = repararSiapeOcr(t);
        if (reparado) {
          siape3 = reparado;
          tokenSiapeOriginal = t;
          break;
        }
      }
    }

    let aposSiape3 = '';
    let antesSiape3 = limpa;
    if (tokenSiapeOriginal) {
      const idxS = limpa.indexOf(tokenSiapeOriginal);
      if (idxS >= 0) {
        antesSiape3 = limpa.substring(0, idxS).trim();
        aposSiape3 = limpa.substring(idxS + tokenSiapeOriginal.length).trim();
      }
    }

    let { status_sugerido: statusSugerido, justificativa } = classificarAssinaturaOcr(aposSiape3 || limpa);
    if (!tokenSiapeOriginal && statusSugerido === 'PRESENTE') {
      statusSugerido = 'FALTA';
    }

    let nomeLimpo3 = antesSiape3
      .replace(/^(?:[0-9]{1,2}|o[ra]|os|o[0-9]|=[a-z0-9]+|[a-z]{1,2})\s+/i, '')
      .replace(/^(?:T[EÉ]CNICO\s+(?:EM\s+)?[A-Za-zÀ-ÿ\s]+|REPRESENTANTE\s+DISCENTE)\s*[-–_\|]*\s*/i, '')
      .trim();

    nomeLimpo3 = nomeLimpo3.replace(/^T(?=[a-zA-ZÀ-ÿ]{3,})/i, '');

    // Remove palavras de justificativa ou falta que possam ter ficado no nome
    nomeLimpo3 = nomeLimpo3
      .replace(/\b(?:AFASTAMENTO|LICEN[CÇ]A|ATESTADO|F[EÉ]RIAS|FERIAS|FERIA|VIAGEM|CONGRESSO|JUSTIFICADO|JUSTIFICADA|FALTA|AUSENTE|GREVE)\b/gi, '')
      .trim();
    nomeLimpo3 = limparNomeOcr(nomeLimpo3.replace(/[-–_\|\.,]+$/, '').replace(/\s+[a-z]{1,2}$/i, ''));

    if (nomeLimpo3.length >= 3) {
      docentesEncontrados.push({
        ordem: null,
        nome_lido: nomeLimpo3,
        siape_lido: siape3,
        status_sugerido: statusSugerido,
        justificativa,
      });
    }
  }

  return docentesEncontrados;
}

/**
 * Cruza os dados extraídos pelo OCR com a base de dados SQL
 */
export async function reconciliarComBanco(itensExtraidos, colegiadoId = null) {
  const reconciliados = [];

  const params = colegiadoId ? [colegiadoId] : [];
  const sql = colegiadoId
    ? `SELECT d.id, d.nome, d.siape, d.colegiado_id, c.nome AS colegiado_nome
       FROM docente d
       LEFT JOIN colegiado c ON d.colegiado_id = c.id
       WHERE d.colegiado_id = $1`
    : `SELECT d.id, d.nome, d.siape, d.colegiado_id, c.nome AS colegiado_nome
       FROM docente d
       LEFT JOIN colegiado c ON d.colegiado_id = c.id`;

  const todosDocentes = (await pool.query(sql, params)).rows;

  function normalizar(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 99;
    const m = a.length;
    const n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[m][n];
  }

  function calcularSimilaridade(s1, s2) {
    const n1 = normalizar(s1);
    const n2 = normalizar(s2);
    if (!n1 || !n2) return 0;
    if (n1 === n2) return 1.0;
    if (n1.includes(n2) || n2.includes(n1)) return 0.85;

    const words1 = n1.split(' ').filter((w) => w.length > 2);
    const words2 = n2.split(' ').filter((w) => w.length > 2);
    if (words1.length === 0 || words2.length === 0) return 0;

    let matches = 0;
    for (const w1 of words1) {
      if (words2.some((w2) => w2.includes(w1) || w1.includes(w2) || levenshtein(w1, w2) <= 2)) {
        matches++;
      }
    }
    return matches / Math.min(words1.length, words2.length);
  }

  const docentesJaVinculados = new Set();

  // Um nome lido é considerado ruído se não tiver ao menos 2 palavras com 3+ letras (ex.: "esse", "NO RR")
  // ou se contiver termos de cabeçalho institucional/tabela
  function pareceNome(nome) {
    const norm = normalizar(nome);
    if (/(?:assinatura|asiatura|nowe|siape|administrati|colegiado|frequencia|universidade|paraiba|profissional|tecnologico|escola|tecnica|departamento|registro|promocao|assistencia|discente|representante|reresentante|ufpb|drpas)/i.test(norm)) {
      return false;
    }
    return (norm.match(/[a-z]{3,}/g) || []).length >= 2;
  }

  for (const item of itensExtraidos) {
    let docenteBanco = null;
    const siapeNormalizado = repararSiapeOcr(item.siape_lido) || item.siape_lido;

    // 1. Busca prioritária por SIAPE exato ou reparado
    if (siapeNormalizado) {
      docenteBanco = todosDocentes.find((d) => d.siape === siapeNormalizado && !docentesJaVinculados.has(d.id));
    }

    // 2. SIAPE aproximado (OCR trocou/omitiu 1 dígito), confirmado por similaridade de nome
    if (!docenteBanco && siapeNormalizado) {
      docenteBanco = todosDocentes.find(
        (d) =>
          !docentesJaVinculados.has(d.id) &&
          /^\d+$/.test(d.siape || '') &&
          levenshtein(d.siape, siapeNormalizado) <= 1 &&
          calcularSimilaridade(item.nome_lido, d.nome) >= 0.4
      );
    }

    // 3. Fallback inteligente: busca por similaridade de nome
    if (!docenteBanco) {
      let melhorScore = 0;
      let melhorDocente = null;

      for (const d of todosDocentes) {
        if (docentesJaVinculados.has(d.id)) continue;
        const score = calcularSimilaridade(item.nome_lido, d.nome);
        if (score > melhorScore) {
          melhorScore = score;
          melhorDocente = d;
        }
      }

      if (melhorScore >= 0.55) {
        docenteBanco = melhorDocente;
      }
    }

    if (docenteBanco) {
      docentesJaVinculados.add(docenteBanco.id);
    } else if (!pareceNome(item.nome_lido)) {
      continue; // descarta ruído de OCR
    }

    const nomeSanitizado = limparNomeOcr(item.nome_lido);
    reconciliados.push({
      docente_id: docenteBanco ? docenteBanco.id : null,
      docente_nome: docenteBanco ? docenteBanco.nome : nomeSanitizado,
      nome_lido: nomeSanitizado,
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
 * Prepara a imagem para o OCR: corrige rotação EXIF (fotos de celular),
 * aplica super-resolução (upscale Lanczos3 + nitidez) em fotos de baixa resolução (< 1400px de largura),
 * converte para tons de cinza e normaliza o contraste.
 * Formatos não suportados pelo Tesseract (WEBP, HEIC, TIFF etc.) são convertidos para PNG.
 */
export async function prepararImagem(imagemInput) {
  try {
    const meta = await sharp(imagemInput).metadata();
    let pipeline = sharp(imagemInput).rotate();
    if (meta.width && meta.width < 1200) {
      const fator = meta.width < 750 ? 2.5 : 1.8;
      pipeline = pipeline.resize({
        width: Math.round(meta.width * fator),
        kernel: sharp.kernel.lanczos3,
      });
    }
    return await pipeline.grayscale().normalize().sharpen().png().toBuffer();
  } catch (err) {
    console.warn('Pré-processamento da imagem falhou, usando original:', err.message);
    return imagemInput;
  }
}

// Passadas de OCR complementares:
// - AUTO: analisa o layout de colunas; lê melhor SIAPEs e a coluna de assinatura.
// - SINGLE_BLOCK: lê a tabela como bloco único; recupera linhas que o modo AUTO fragmenta (ex.: TAEs).
const PASSADAS_OCR = [
  { nome: 'layout_automatico', psm: PSM.AUTO },
  { nome: 'bloco_unico', psm: PSM.SINGLE_BLOCK },
];

/**
 * Prioridade de status ao mesclar leituras do mesmo docente.
 */
const PRIORIDADE_STATUS = { JUSTIFICADA: 3, PRESENTE: 2, FALTA: 1 };

/**
 * Mescla os resultados reconciliados de várias passadas de OCR.
 * A primeira passada é a principal; as demais apenas complementam docentes não encontrados
 * ou acrescentam justificativas que a principal não leu.
 */
export function mesclarPassadas(resultadosPorPassada) {
  const porDocente = new Map();
  const naoEncontrados = [];
  const siapesNaoEncontrados = new Set();

  function normNome(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function mesmoDocenteNaoEncontrado(a, b) {
    if (a.siape_lido && b.siape_lido && a.siape_lido === b.siape_lido) return true;
    const na = normNome(a.nome_lido);
    const nb = normNome(b.nome_lido);
    if (!na || !nb) return false;
    if (na === nb || na.includes(nb) || nb.includes(na)) return true;
    const wa = na.split(' ').filter((w) => w.length >= 4);
    const wb = nb.split(' ').filter((w) => w.length >= 4);
    if (wa.length === 0 || wb.length === 0) return false;
    const comuns = wa.filter((w) => wb.includes(w));
    return comuns.length >= 2 || (comuns.length >= 1 && Math.min(wa.length, wb.length) === 1);
  }

  resultadosPorPassada.forEach((presencas, idxPassada) => {
    for (const p of presencas) {
      if (p.cadastrado_no_sistema) {
        const existente = porDocente.get(p.docente_id);
        if (!existente) {
          porDocente.set(p.docente_id, { ...p });
        } else if (p.status === 'JUSTIFICADA' && existente.status !== 'JUSTIFICADA') {
          existente.status = 'JUSTIFICADA';
          existente.justificativa = p.justificativa;
        } else if (
          idxPassada > 0 &&
          PRIORIDADE_STATUS[p.status] > PRIORIDADE_STATUS[existente.status] &&
          p.status !== 'PRESENTE'
        ) {
          // Passadas secundárias não promovem para PRESENTE (evita falso positivo por ruído)
          existente.status = p.status;
        }
        continue;
      }

      const jaExiste = naoEncontrados.find((item) => mesmoDocenteNaoEncontrado(item, p));
      if (jaExiste) {
        if (!jaExiste.siape_lido && p.siape_lido) {
          jaExiste.siape_lido = p.siape_lido;
          jaExiste.siape = p.siape_lido;
          // Se a passada anterior não tinha SIAPE (e por isso caiu em FALTA) e esta passada tem SIAPE + status, aproveita o status
          if (jaExiste.status === 'FALTA' && p.status !== 'FALTA') {
            jaExiste.status = p.status;
            jaExiste.justificativa = p.justificativa;
          }
        }
        if ((p.nome_lido || '').length > (jaExiste.nome_lido || '').length) {
          jaExiste.nome_lido = p.nome_lido;
          jaExiste.docente_nome = p.nome_lido;
        }
        if (p.status === 'JUSTIFICADA' && jaExiste.status !== 'JUSTIFICADA') {
          jaExiste.status = 'JUSTIFICADA';
          jaExiste.justificativa = p.justificativa;
        } else if (idxPassada === 0 && PRIORIDADE_STATUS[p.status] > PRIORIDADE_STATUS[jaExiste.status]) {
          jaExiste.status = p.status;
        }
        continue;
      }

      if (p.siape_lido) siapesNaoEncontrados.add(p.siape_lido);
      naoEncontrados.push({ ...p });
    }
  });

  // Remove não encontrados cujo SIAPE ou nome acabou reconhecido em outra passada
  const reconhecidosList = [...porDocente.values()];
  const siapesReconhecidos = new Set(reconhecidosList.map((p) => p.siape));
  const naoEncontradosFiltrados = naoEncontrados.filter(
    (p) =>
      (!p.siape_lido || !siapesReconhecidos.has(p.siape_lido)) &&
      !reconhecidosList.some((r) => mesmoDocenteNaoEncontrado(r, p))
  );

  return [...reconhecidosList, ...naoEncontradosFiltrados];
}

/**
 * Detecta as linhas e colunas da tabela utilizando filtros de gradiente Sobel (X e Y).
 * - Sobel X localiza as divisórias verticais entre as colunas: Ordem, Nome, SIAPE e Assinatura.
 * - Sobel Y localiza as divisórias horizontais que separam as linhas de cada docente/servidor.
 * - Produz uma versão da imagem com as divisórias verticais suprimidas para eliminar artefatos '|' e '[' no OCR.
 * - Calcula a densidade de tinta de cada célula de assinatura.
 */
export async function detectarGradeSobel(imagemBuffer) {
  try {
    const { data, info } = await sharp(imagemBuffer)
      .grayscale()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { width, height } = info;
    if (width < 200 || height < 200) {
      return {
        gradeDetectada: false,
        colunas: null,
        divisoriasVerticais: [],
        divisoriasHorizontais: [],
        assinaturasPorLinha: [],
        bufferSemLinhas: imagemBuffer,
      };
    }

    // 1. Sobel X para divisórias verticais de colunas
    const vertSum = new Float64Array(width);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const gx =
          -1 * data[(y - 1) * width + (x - 1)] + 1 * data[(y - 1) * width + (x + 1)] +
          -2 * data[y * width + (x - 1)]       + 2 * data[y * width + (x + 1)] +
          -1 * data[(y + 1) * width + (x - 1)] + 1 * data[(y + 1) * width + (x + 1)];
        const absGx = Math.abs(gx);
        if (absGx > 140) vertSum[x] += absGx;
      }
    }

    const picosV = [];
    const limiarV = height * 200;
    for (let x = 5; x < width - 5; x++) {
      if (vertSum[x] > limiarV) {
        if (picosV.length === 0 || x - picosV[picosV.length - 1].x > 12) {
          picosV.push({ x, val: vertSum[x] });
        } else if (vertSum[x] > picosV[picosV.length - 1].val) {
          picosV[picosV.length - 1] = { x, val: vertSum[x] };
        }
      }
    }

    if (picosV.length < 4) {
      return {
        gradeDetectada: false,
        colunas: null,
        divisoriasVerticais: [],
        divisoriasHorizontais: [],
        assinaturasPorLinha: [],
        bufferSemLinhas: imagemBuffer,
      };
    }

    const xLinhas = picosV.map((p) => p.x);
    const xMin = xLinhas[0];
    const xMax = xLinhas[xLinhas.length - 1];
    const tableWidth = xMax - xMin;

    // 2. Sobel Y para divisórias horizontais de linhas
    const horizSum = new Float64Array(height);
    for (let y = 1; y < height - 1; y++) {
      for (let x = xMin; x <= xMax; x++) {
        const gy =
          -1 * data[(y - 1) * width + (x - 1)] - 2 * data[(y - 1) * width + x] - 1 * data[(y - 1) * width + (x + 1)] +
           1 * data[(y + 1) * width + (x - 1)] + 2 * data[(y + 1) * width + x] + 1 * data[(y + 1) * width + (x + 1)];
        const absGy = Math.abs(gy);
        if (absGy > 130) horizSum[y] += absGy;
      }
    }

    const picosH = [];
    const limiarH = tableWidth * 250;
    for (let y = Math.floor(height * 0.15); y < height - 10; y++) {
      if (horizSum[y] > limiarH) {
        if (picosH.length === 0 || y - picosH[picosH.length - 1].y > 8) {
          picosH.push({ y, val: horizSum[y] });
        } else if (horizSum[y] > picosH[picosH.length - 1].val) {
          picosH[picosH.length - 1] = { y, val: horizSum[y] };
        }
      }
    }

    const yLinhas = picosH.map((p) => p.y);

    const colunas = {
      borda_esquerda: xLinhas[0],
      ordem: { x1: xLinhas[0], x2: xLinhas[1] },
      nome: { x1: xLinhas[1], x2: xLinhas[2] },
      siape: { x1: xLinhas[2], x2: xLinhas[3] },
      assinatura: { x1: xLinhas[3], x2: xLinhas[xLinhas.length - 1] },
      borda_direita: xLinhas[xLinhas.length - 1],
    };

    // 3. Mede densidade de tinta das células de assinatura
    const assinaturasPorLinha = [];
    if (yLinhas.length >= 2) {
      const xAssinatura1 = colunas.assinatura.x1 + 3;
      const xAssinatura2 = colunas.assinatura.x2 - 3;
      for (let i = 0; i < yLinhas.length - 1; i++) {
        const y1 = yLinhas[i] + 2;
        const y2 = yLinhas[i + 1] - 2;
        let totalPixels = 0;
        let darkPixels = 0;
        for (let py = y1; py <= y2; py++) {
          for (let px = xAssinatura1; px <= xAssinatura2; px++) {
            totalPixels++;
            if (data[py * width + px] < 140) darkPixels++;
          }
        }
        const densidade = totalPixels > 0 ? darkPixels / totalPixels : 0;
        assinaturasPorLinha.push({
          linha_indice: i + 1,
          y1,
          y2,
          densidade_tinta: Math.round(densidade * 1000) / 10,
          tem_assinatura: densidade >= 0.04,
        });
      }
    }

    // 4. Cria versão limpa sem as linhas divisórias verticais da grade
    const dataLimpa = Buffer.from(data);
    const yInicioTabela = yLinhas.length > 0 ? yLinhas[0] : 0;
    const yFimTabela = yLinhas.length > 0 ? yLinhas[yLinhas.length - 1] : height;

    for (let y = yInicioTabela; y <= yFimTabela; y++) {
      for (const vx of xLinhas) {
        for (let dx = -1; dx <= 1; dx++) {
          const px = vx + dx;
          if (px >= 0 && px < width) {
            dataLimpa[y * width + px] = 255;
          }
        }
      }
    }

    const bufferSemLinhas = await sharp(dataLimpa, { raw: info }).png().toBuffer();

    return {
      gradeDetectada: true,
      colunas,
      divisoriasVerticais: xLinhas,
      divisoriasHorizontais: yLinhas,
      totalLinhasDetectadas: Math.max(0, yLinhas.length - 1),
      assinaturasPorLinha,
      bufferSemLinhas,
    };
  } catch (err) {
    console.warn('Detecção de grade por Sobel falhou:', err.message);
    return {
      gradeDetectada: false,
      colunas: null,
      divisoriasVerticais: [],
      divisoriasHorizontais: [],
      assinaturasPorLinha: [],
      bufferSemLinhas: imagemBuffer,
    };
  }
}

/**
 * Decompõe a folha nas suas partes estruturais e em células individuais por linha
 * - Separa as partes principais da folha: cabecalho, corpo da tabela e as 4 colunas individuais.
 * - Decompõe a tabela linha por linha, delimitando as caixas de cada célula (Ordem, Nome, SIAPE, Assinatura).
 * - Analisa a célula de assinatura com base na densidade de traço de caneta.
 */
export async function decomporTabelaEmPartes(imagemBuffer, grade) {
  if (!grade || !grade.gradeDetectada) {
    return {
      tabelaDetectada: false,
      partes: null,
      celulasPorLinha: [],
      totalLinhas: 0,
      totalCelulas: 0,
    };
  }

  const { colunas, divisoriasHorizontais, assinaturasPorLinha } = grade;
  const { width, height } = await sharp(imagemBuffer).metadata();

  const yMin = divisoriasHorizontais[0] || Math.floor(height * 0.2);
  const yMax = divisoriasHorizontais[divisoriasHorizontais.length - 1] || height;

  const partes = {
    cabecalho: { left: 0, top: 0, width, height: yMin },
    tabela: { left: colunas.borda_esquerda, top: yMin, width: colunas.borda_direita - colunas.borda_esquerda, height: yMax - yMin },
    coluna_ordem: { left: colunas.ordem.x1, top: yMin, width: colunas.ordem.x2 - colunas.ordem.x1, height: yMax - yMin },
    coluna_nome: { left: colunas.nome.x1, top: yMin, width: colunas.nome.x2 - colunas.nome.x1, height: yMax - yMin },
    coluna_siape: { left: colunas.siape.x1, top: yMin, width: colunas.siape.x2 - colunas.siape.x1, height: yMax - yMin },
    coluna_assinatura: { left: colunas.assinatura.x1, top: yMin, width: colunas.assinatura.x2 - colunas.assinatura.x1, height: yMax - yMin },
  };

  const celulasPorLinha = [];
  for (let i = 0; i < divisoriasHorizontais.length - 1; i++) {
    const y1 = divisoriasHorizontais[i];
    const y2 = divisoriasHorizontais[i + 1];
    const h = y2 - y1;
    if (h < 5) continue;

    const assInfo = (assinaturasPorLinha && assinaturasPorLinha[i]) || { densidade_tinta: 0, tem_assinatura: false };

    celulasPorLinha.push({
      linha: i + 1,
      y1,
      y2,
      altura: h,
      celulas: {
        ordem: { left: colunas.ordem.x1, top: y1, width: colunas.ordem.x2 - colunas.ordem.x1, height: h },
        nome: { left: colunas.nome.x1, top: y1, width: colunas.nome.x2 - colunas.nome.x1, height: h },
        siape: { left: colunas.siape.x1, top: y1, width: colunas.siape.x2 - colunas.siape.x1, height: h },
        assinatura: {
          left: colunas.assinatura.x1,
          top: y1,
          width: colunas.assinatura.x2 - colunas.assinatura.x1,
          height: h,
          densidade_tinta: assInfo.densidade_tinta,
          tem_assinatura: assInfo.tem_assinatura,
        },
      },
    });
  }

  return {
    tabelaDetectada: true,
    partes,
    totalLinhas: celulasPorLinha.length,
    totalCelulas: celulasPorLinha.length * 4,
    celulasPorLinha,
  };
}

/**
 * Função principal: Executa o Tesseract.js e o pipeline de extração completo
 */
export async function processarImagemFrequencia(imagemInput, colegiadoId = null) {
  let worker = null;
  const textosPorPassada = [];

  const imagem = await prepararImagem(imagemInput);
  const analiseGrade = await detectarGradeSobel(imagem);
  const decomposicaoTabela = await decomporTabelaEmPartes(imagem, analiseGrade);

  // Se a grade foi detectada por Sobel, utiliza a imagem com linhas atenuadas para eliminar ruído '|'
  const imagemOcr = analiseGrade.gradeDetectada ? analiseGrade.bufferSemLinhas : imagem;

  try {
    worker = await createWorker('por');
    for (const passada of PASSADAS_OCR) {
      await worker.setParameters({
        tessedit_pageseg_mode: passada.psm,
        preserve_interword_spaces: '1',
      });
      const ret = await worker.recognize(imagemOcr);
      textosPorPassada.push(ret.data.text || '');
    }
  } catch (err) {
    console.error('Falha no motor de OCR:', err.message);
    if (textosPorPassada.length === 0) {
      throw new Error(`Não foi possível ler a imagem: ${err.message}`);
    }
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch (_) {}
    }
  }

  // Cabeçalho: usa a primeira passada que extrair cada campo
  const cabecalhos = textosPorPassada.map((t) => extrairCabecalho(t));
  const cabecalho = { ...cabecalhos[0] };
  for (const c of cabecalhos.slice(1)) {
    for (const [campo, valor] of Object.entries(c)) {
      if (cabecalho[campo] === null || cabecalho[campo] === undefined) cabecalho[campo] = valor;
    }
  }

  const resultadosPorPassada = [];
  for (const texto of textosPorPassada) {
    const itens = extrairLinhasDocentes(normalizarTexto(texto));
    resultadosPorPassada.push(await reconciliarComBanco(itens, colegiadoId));
  }

  const presencasReconciliadas = mesclarPassadas(resultadosPorPassada).sort((a, b) =>
    String(a.docente_nome || a.nome_lido || '').localeCompare(
      String(b.docente_nome || b.nome_lido || ''),
      'pt-BR',
      { sensitivity: 'base' }
    )
  );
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
    grade_tabela: {
      detectada: analiseGrade.gradeDetectada,
      colunas: analiseGrade.colunas,
      total_linhas: analiseGrade.totalLinhasDetectadas,
    },
    decomposicao_tabela: {
      detectada: decomposicaoTabela.tabelaDetectada,
      total_celulas: decomposicaoTabela.totalCelulas,
      partes: decomposicaoTabela.partes,
      celulas_por_linha: decomposicaoTabela.celulasPorLinha,
    },
    texto_bruto_ocr: textosPorPassada.join('\n\n'),
  };
}

export default {
  normalizarTexto,
  extrairCabecalho,
  extrairLinhasDocentes,
  classificarAssinaturaOcr,
  limparNomeOcr,
  repararNumeroOrdemOcr,
  repararSiapeOcr,
  reconciliarComBanco,
  prepararImagem,
  detectarGradeSobel,
  decomporTabelaEmPartes,
  mesclarPassadas,
  processarImagemFrequencia,
};
