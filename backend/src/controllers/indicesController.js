import pool from '../db/index.js';
import { consultarRelatorioPorPeriodo } from './relatoriosController.js';

export const indicesController = {
  /**
   * GET /api/indices
   * Consulta consolidada dos índices de assiduidade de todos os docentes (ou filtrada por período)
   */
  async list(req, res) {
    const { colegiado_id, data_inicio, data_fim } = req.query;

    try {
      if (data_inicio || data_fim) {
        const rows = await consultarRelatorioPorPeriodo({ data_inicio, data_fim, colegiado_id });
        return res.status(200).json(rows);
      }

      let query = `
        SELECT 
          i.docente_id,
          d.nome,
          d.nome AS docente_nome,
          d.siape,
          d.siape AS docente_siape,
          d.colegiado_id,
          COALESCE(c.nome, 'Sem Colegiado') AS colegiado_nome,
          i.total_reunioes_convocadas,
          i.total_reunioes_convocadas AS total_reunioes,
          i.total_reunioes_convocadas AS total_convocacoes,
          i.total_presencas,
          i.total_faltas,
          i.total_justificadas,
          i.faltas_consecutivas_atuais,
          i.faltas_consecutivas_atuais AS faltas_consecutivas,
          i.atingiu_tres_faltas_historico,
          i.atingiu_tres_faltas_historico AS historico_infracao,
          i.taxa_assiduidade_geral,
          i.taxa_assiduidade_geral AS percentual_presenca,
          i.taxa_assiduidade_geral AS taxa_presenca,
          i.ultima_atualizacao,
          (i.faltas_consecutivas_atuais >= 2) AS em_situacao_risco,
          (i.faltas_consecutivas_atuais >= 2) AS em_risco,
          (i.faltas_consecutivas_atuais >= 2 OR i.atingiu_tres_faltas_historico = true) AS "alerta-punicao",
          (i.faltas_consecutivas_atuais >= 2 OR i.atingiu_tres_faltas_historico = true) AS alerta_punicao
        FROM indice_faltas_docente i
        JOIN docente d ON i.docente_id = d.id
        LEFT JOIN colegiado c ON d.colegiado_id = c.id
        WHERE 1=1
      `;
      const params = [];

      if (colegiado_id) {
        params.push(colegiado_id);
        query += ` AND d.colegiado_id = $${params.length}`;
      }

      query += ` ORDER BY d.nome ASC`;

      const result = await pool.query(query, params);
      return res.status(200).json(result.rows);
    } catch (err) {
      if (err.status === 400) {
        return res.status(400).json({ error: err.message });
      }
      console.error('Erro ao consultar índices:', err);
      return res.status(500).json({ error: 'Erro interno ao consultar índices.' });
    }
  },

  /**
   * GET /api/indices/risco
   * Filtro direto dos docentes em situação de risco (2 ou mais faltas consecutivas - US4)
   */
  async listRisco(req, res) {
    const { colegiado_id } = req.query;

    try {
      let query = `
        SELECT 
          i.docente_id,
          d.nome,
          d.nome AS docente_nome,
          d.siape,
          d.siape AS docente_siape,
          d.colegiado_id,
          COALESCE(c.nome, 'Sem Colegiado') AS colegiado_nome,
          i.total_reunioes_convocadas,
          i.total_reunioes_convocadas AS total_reunioes,
          i.total_reunioes_convocadas AS total_convocacoes,
          i.total_presencas,
          i.total_faltas,
          i.total_justificadas,
          i.faltas_consecutivas_atuais,
          i.faltas_consecutivas_atuais AS faltas_consecutivas,
          i.atingiu_tres_faltas_historico,
          i.atingiu_tres_faltas_historico AS historico_infracao,
          i.taxa_assiduidade_geral,
          i.taxa_assiduidade_geral AS percentual_presenca,
          i.taxa_assiduidade_geral AS taxa_presenca,
          i.ultima_atualizacao,
          TRUE AS em_situacao_risco,
          TRUE AS em_risco,
          TRUE AS "alerta-punicao",
          TRUE AS alerta_punicao,
          'Alerta de Risco: Docente com faltas consecutivas. Risco iminente de infração regimental na próxima reunião.' AS alerta
        FROM indice_faltas_docente i
        JOIN docente d ON i.docente_id = d.id
        LEFT JOIN colegiado c ON d.colegiado_id = c.id
        WHERE i.faltas_consecutivas_atuais >= 2
      `;
      const params = [];

      if (colegiado_id) {
        params.push(colegiado_id);
        query += ` AND d.colegiado_id = $${params.length}`;
      }

      query += ` ORDER BY i.faltas_consecutivas_atuais DESC, d.nome ASC`;

      const result = await pool.query(query, params);
      return res.status(200).json(result.rows);
    } catch (err) {
      console.error('Erro ao consultar docentes em risco:', err);
      return res.status(500).json({ error: 'Erro interno ao consultar docentes em risco.' });
    }
  },
};

export default indicesController;
