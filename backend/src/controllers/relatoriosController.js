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
};

export default relatoriosController;
