import pool from '../db/index.js';

export const relatoriosController = {
  /**
   * GET /api/relatorios/periodo
   * Consulta analítica por intervalo de tempo parametrizado (US3 e US6)
   */
  async relatorioPeriodo(req, res) {
    const { data_inicio, data_fim, colegiado_id } = req.query;

    if (!data_inicio || !data_fim) {
      return res.status(400).json({
        error: 'Parâmetros data_inicio e data_fim são obrigatórios no formato YYYY-MM-DD.',
      });
    }

    const dInicio = new Date(data_inicio);
    const dFim = new Date(data_fim);

    if (isNaN(dInicio.getTime()) || isNaN(dFim.getTime())) {
      return res.status(400).json({
        error: 'Formato de data inválido. Utilize o padrão YYYY-MM-DD.',
      });
    }

    if (dInicio > dFim) {
      return res.status(400).json({
        error: 'A data_inicio não pode ser posterior à data_fim.',
      });
    }

    try {
      let query = `
        SELECT 
          d.id AS docente_id,
          d.nome,
          d.nome AS docente_nome,
          d.siape,
          d.siape AS docente_siape,
          d.colegiado_id,
          COALESCE(c.nome, 'Sem Colegiado') AS colegiado_nome,
          COUNT(p.id)::int AS total_reunioes_periodo,
          COUNT(p.id)::int AS total_reunioes,
          COUNT(CASE WHEN p.status = 'PRESENTE' THEN 1 END)::int AS total_presencas_periodo,
          COUNT(CASE WHEN p.status = 'PRESENTE' THEN 1 END)::int AS total_presencas,
          COUNT(CASE WHEN p.status = 'FALTA' THEN 1 END)::int AS total_faltas_periodo,
          COUNT(CASE WHEN p.status = 'FALTA' THEN 1 END)::int AS total_faltas,
          COUNT(CASE WHEN p.status = 'JUSTIFICADA' THEN 1 END)::int AS total_justificadas_periodo,
          COUNT(CASE WHEN p.status = 'JUSTIFICADA' THEN 1 END)::int AS total_justificadas,
          CASE 
            WHEN COUNT(p.id) > 0 
            THEN ROUND((COUNT(CASE WHEN p.status = 'PRESENTE' THEN 1 END)::numeric / COUNT(p.id)::numeric) * 100, 2)
            ELSE 0.00 
          END AS taxa_assiduidade_periodo,
          CASE 
            WHEN COUNT(p.id) > 0 
            THEN ROUND((COUNT(CASE WHEN p.status = 'PRESENTE' THEN 1 END)::numeric / COUNT(p.id)::numeric) * 100, 2)
            ELSE 0.00 
          END AS taxa_assiduidade_geral
        FROM docente d
        LEFT JOIN colegiado c ON d.colegiado_id = c.id
        JOIN presenca p ON p.docente_id = d.id
        JOIN reuniao r ON p.reuniao_id = r.id
        WHERE r.status = 'CONCLUIDA'
          AND r.data >= $1 AND r.data <= $2
      `;
      const params = [data_inicio, data_fim];

      if (colegiado_id) {
        params.push(colegiado_id);
        query += ` AND d.colegiado_id = $${params.length}`;
      }

      query += `
        GROUP BY d.id, d.nome, d.siape, d.colegiado_id, c.nome
        ORDER BY d.nome ASC
      `;

      const result = await pool.query(query, params);
      return res.status(200).json(result.rows);
    } catch (err) {
      console.error('Erro ao gerar relatório por período:', err);
      return res.status(500).json({ error: 'Erro interno ao gerar relatório por período.' });
    }
  },
};

export default relatoriosController;
