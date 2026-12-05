import pool from '../db/index.js';

function normalizarDataParam(valor) {
  if (!valor) return '';
  const str = String(valor).trim();
  const matchBr = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (matchBr) {
    const [, dia, mes, ano] = matchBr;
    return `${ano}-${mes}-${dia}`;
  }
  return str;
}

export async function consultarRelatorioPorPeriodo({ data_inicio, data_fim, colegiado_id }) {
  const inicioIso = normalizarDataParam(data_inicio);
  const fimIso = normalizarDataParam(data_fim);

  if (!inicioIso || !fimIso) {
    const err = new Error('Parâmetros data_inicio e data_fim são obrigatórios no formato YYYY-MM-DD ou DD/MM/AAAA.');
    err.status = 400;
    throw err;
  }

  const dInicio = new Date(inicioIso);
  const dFim = new Date(fimIso);

  if (isNaN(dInicio.getTime()) || isNaN(dFim.getTime())) {
    const err = new Error('Formato de data inválido. Utilize o padrão YYYY-MM-DD ou DD/MM/AAAA.');
    err.status = 400;
    throw err;
  }

  if (dInicio > dFim) {
    const err = new Error('A data_inicio não pode ser posterior à data_fim.');
    err.status = 400;
    throw err;
  }

  let query = `
    SELECT 
      d.id AS docente_id,
      d.nome,
      d.siape,
      d.colegiado_id,
      COALESCE(c.nome, 'Sem Colegiado') AS colegiado_nome,
      p.status,
      r.data,
      r.horario,
      r.id AS reuniao_id
    FROM docente d
    LEFT JOIN colegiado c ON d.colegiado_id = c.id
    JOIN presenca p ON p.docente_id = d.id
    JOIN reuniao r ON p.reuniao_id = r.id
    WHERE r.status = 'CONCLUIDA'
      AND r.data >= $1 AND r.data <= $2
  `;
  const params = [inicioIso, fimIso];

  if (colegiado_id) {
    params.push(colegiado_id);
    query += ` AND d.colegiado_id = $${params.length}`;
  }

  query += `
    ORDER BY d.nome ASC, d.id ASC, r.data ASC, r.horario ASC, r.id ASC
  `;

  const result = await pool.query(query, params);
  const mapaDocentes = new Map();

  for (const row of result.rows) {
    if (!mapaDocentes.has(row.docente_id)) {
      mapaDocentes.set(row.docente_id, {
        docente_id: row.docente_id,
        nome: row.nome,
        docente_nome: row.nome,
        siape: row.siape,
        docente_siape: row.siape,
        colegiado_id: row.colegiado_id,
        colegiado_nome: row.colegiado_nome,
        total_reunioes_periodo: 0,
        total_reunioes: 0,
        total_reunioes_convocadas: 0,
        total_convocacoes: 0,
        total_presencas_periodo: 0,
        total_presencas: 0,
        total_faltas_periodo: 0,
        total_faltas: 0,
        total_justificadas_periodo: 0,
        total_justificadas: 0,
        faltas_consecutivas_atuais: 0,
        faltas_consecutivas: 0,
        atingiu_tres_faltas_historico: false,
        historico_infracao: false,
      });
    }

    const item = mapaDocentes.get(row.docente_id);
    item.total_reunioes_periodo += 1;
    item.total_reunioes += 1;
    item.total_reunioes_convocadas += 1;
    item.total_convocacoes += 1;

    if (row.status === 'PRESENTE') {
      item.total_presencas_periodo += 1;
      item.total_presencas += 1;
      item.faltas_consecutivas_atuais = 0;
      item.faltas_consecutivas = 0;
    } else if (row.status === 'FALTA') {
      item.total_faltas_periodo += 1;
      item.total_faltas += 1;
      item.faltas_consecutivas_atuais += 1;
      item.faltas_consecutivas += 1;
      if (item.faltas_consecutivas_atuais >= 3) {
        item.atingiu_tres_faltas_historico = true;
        item.historico_infracao = true;
      }
    } else if (row.status === 'JUSTIFICADA') {
      item.total_justificadas_periodo += 1;
      item.total_justificadas += 1;
      item.faltas_consecutivas_atuais = 0;
      item.faltas_consecutivas = 0;
    }
  }

  return Array.from(mapaDocentes.values()).map((item) => {
    const taxa = item.total_reunioes > 0
      ? Number(((item.total_presencas / item.total_reunioes) * 100).toFixed(2))
      : 0.0;
    const emRisco = item.faltas_consecutivas_atuais >= 2;
    const alertaPunicao = emRisco || item.atingiu_tres_faltas_historico;

    return {
      ...item,
      taxa_assiduidade_periodo: taxa,
      taxa_assiduidade_geral: taxa,
      percentual_presenca: taxa,
      taxa_presenca: taxa,
      em_situacao_risco: emRisco,
      em_risco: emRisco,
      'alerta-punicao': alertaPunicao,
      alerta_punicao: alertaPunicao,
    };
  });
}

/**
 * Consulta todas as ocorrências (sequências) de faltas consecutivas em um período.
 * Tanto PRESENTE quanto JUSTIFICADA encerram a sequência corrente de faltas consecutivas.
 */
export async function consultarOcorrenciasFaltasConsecutivas({
  data_inicio,
  data_fim,
  colegiado_id,
  min_consecutivas = 2,
} = {}) {
  const inicioIso = normalizarDataParam(data_inicio);
  const fimIso = normalizarDataParam(data_fim);
  const minimo = Math.max(2, Number(min_consecutivas) || 2);

  if (inicioIso) {
    const dInicio = new Date(inicioIso);
    if (isNaN(dInicio.getTime())) {
      const err = new Error('Formato de data_inicio inválido. Utilize YYYY-MM-DD ou DD/MM/AAAA.');
      err.status = 400;
      throw err;
    }
  }
  if (fimIso) {
    const dFim = new Date(fimIso);
    if (isNaN(dFim.getTime())) {
      const err = new Error('Formato de data_fim inválido. Utilize YYYY-MM-DD ou DD/MM/AAAA.');
      err.status = 400;
      throw err;
    }
  }
  if (inicioIso && fimIso && new Date(inicioIso) > new Date(fimIso)) {
    const err = new Error('A data_inicio não pode ser posterior à data_fim.');
    err.status = 400;
    throw err;
  }

  let query = `
    SELECT
      d.id AS docente_id,
      d.nome AS docente_nome,
      d.siape AS docente_siape,
      d.colegiado_id,
      COALESCE(c.nome, 'Sem Colegiado') AS colegiado_nome,
      p.status,
      r.id AS reuniao_id,
      r.numero AS reuniao_numero,
      r.data AS reuniao_data,
      r.horario AS reuniao_horario,
      r.tipo AS reuniao_tipo
    FROM docente d
    LEFT JOIN colegiado c ON d.colegiado_id = c.id
    JOIN presenca p ON p.docente_id = d.id
    JOIN reuniao r ON p.reuniao_id = r.id
    WHERE r.status = 'CONCLUIDA'
  `;
  const params = [];

  if (inicioIso) {
    params.push(inicioIso);
    query += ` AND r.data >= $${params.length}`;
  }
  if (fimIso) {
    params.push(fimIso);
    query += ` AND r.data <= $${params.length}`;
  }
  if (colegiado_id) {
    params.push(colegiado_id);
    query += ` AND d.colegiado_id = $${params.length}`;
  }

  query += `
    ORDER BY d.nome ASC, d.id ASC, r.data ASC, r.horario ASC, r.id ASC
  `;

  const result = await pool.query(query, params);
  const registrosPorDocente = new Map();

  for (const row of result.rows) {
    if (!registrosPorDocente.has(row.docente_id)) {
      registrosPorDocente.set(row.docente_id, {
        docente: {
          docente_id: row.docente_id,
          docente_nome: row.docente_nome,
          docente_siape: row.docente_siape,
          colegiado_id: row.colegiado_id,
          colegiado_nome: row.colegiado_nome,
        },
        eventos: [],
      });
    }
    registrosPorDocente.get(row.docente_id).eventos.push(row);
  }

  const ocorrencias = [];

  for (const { docente, eventos } of registrosPorDocente.values()) {
    let sequencia = [];

    const registrarSequencia = (emAndamento, encerramento = null) => {
      if (sequencia.length < minimo) return;
      const primeira = sequencia[0];
      const ultima = sequencia[sequencia.length - 1];
      ocorrencias.push({
        id: `${docente.docente_id}-${primeira.reuniao_id}-${ultima.reuniao_id}`,
        ...docente,
        quantidade_faltas: sequencia.length,
        data_inicio: primeira.reuniao_data,
        data_fim: ultima.reuniao_data,
        reunioes: sequencia.map((s) => ({
          reuniao_id: s.reuniao_id,
          numero: s.reuniao_numero,
          data: s.reuniao_data,
          horario: s.reuniao_horario,
          tipo: s.reuniao_tipo,
        })),
        em_andamento: emAndamento,
        reuniao_encerramento: encerramento,
        gravidade: sequencia.length >= 3 ? 'INFRACAO' : 'RISCO',
      });
    };

    for (const ev of eventos) {
      if (ev.status === 'FALTA') {
        sequencia.push(ev);
      } else if (ev.status === 'PRESENTE' || ev.status === 'JUSTIFICADA') {
        registrarSequencia(false, {
          reuniao_id: ev.reuniao_id,
          numero: ev.reuniao_numero,
          data: ev.reuniao_data,
          motivo: ev.status,
        });
        sequencia = [];
      }
    }

    registrarSequencia(true, null);
  }

  // Ordena pelas ocorrências mais recentes, depois maior gravidade/quantidade, depois nome do docente
  ocorrencias.sort((a, b) => {
    const dB = new Date(b.data_fim).getTime();
    const dA = new Date(a.data_fim).getTime();
    if (dB !== dA) return dB - dA;
    if (b.quantidade_faltas !== a.quantidade_faltas) {
      return b.quantidade_faltas - a.quantidade_faltas;
    }
    return String(a.docente_nome || '').localeCompare(String(b.docente_nome || ''), 'pt-BR');
  });

  const docentesAfetados = new Set(ocorrencias.map((o) => o.docente_id)).size;
  const totalInfracoes = ocorrencias.filter((o) => o.gravidade === 'INFRACAO').length;
  const totalRisco = ocorrencias.filter((o) => o.gravidade === 'RISCO').length;
  const totalEmAndamento = ocorrencias.filter((o) => o.em_andamento).length;

  return {
    ocorrencias,
    resumo: {
      total_ocorrencias: ocorrencias.length,
      docentes_afetados: docentesAfetados,
      total_infracoes: totalInfracoes,
      total_risco: totalRisco,
      em_andamento: totalEmAndamento,
    },
  };
}

export const relatoriosController = {
  /**
   * GET /api/relatorios/periodo
   * Consulta analítica por intervalo de tempo parametrizado (US3 e US6)
   */
  async relatorioPeriodo(req, res) {
    const { data_inicio, data_fim, colegiado_id } = req.query;

    try {
      const rows = await consultarRelatorioPorPeriodo({ data_inicio, data_fim, colegiado_id });
      return res.status(200).json(rows);
    } catch (err) {
      if (err.status === 400) {
        return res.status(400).json({ error: err.message });
      }
      console.error('Erro ao gerar relatório por período:', err);
      return res.status(500).json({ error: 'Erro interno ao gerar relatório por período.' });
    }
  },

  /**
   * GET /api/relatorios/faltas-consecutivas
   * Lista todas as ocorrências (sequências) de faltas consecutivas no período informado
   */
  async ocorrenciasFaltasConsecutivas(req, res) {
    const { data_inicio, data_fim, colegiado_id, min_consecutivas } = req.query;

    try {
      const resultado = await consultarOcorrenciasFaltasConsecutivas({
        data_inicio,
        data_fim,
        colegiado_id,
        min_consecutivas,
      });
      return res.status(200).json(resultado);
    } catch (err) {
      if (err.status === 400) {
        return res.status(400).json({ error: err.message });
      }
      console.error('Erro ao consultar ocorrências de faltas consecutivas:', err);
      return res.status(500).json({ error: 'Erro interno ao consultar ocorrências de faltas consecutivas.' });
    }
  },
};

export default relatoriosController;
