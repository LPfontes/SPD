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

  /**
   * GET /api/indices/me
   * Consulta exclusiva das faltas e índice do docente logado (perfil VISITANTE)
   */
  async getMe(req, res) {
    try {
      const docenteId = req.usuario?.docente_id;

      if (!docenteId) {
        return res.status(400).json({ error: 'Nenhum docente associado a este usuário.' });
      }

      // Consulta índice do docente
      const indiceResult = await pool.query(
        `SELECT 
          i.docente_id,
          d.nome,
          d.siape,
          d.colegiado_id,
          c.nome AS colegiado_nome,
          i.total_reunioes_convocadas,
          i.total_presencas,
          i.total_faltas,
          i.total_justificadas,
          i.faltas_consecutivas_atuais,
          i.atingiu_tres_faltas_historico,
          i.taxa_assiduidade_geral,
          i.ultima_atualizacao,
          (i.faltas_consecutivas_atuais >= 2) AS em_situacao_risco
        FROM indice_faltas_docente i
        JOIN docente d ON i.docente_id = d.id
        JOIN colegiado c ON d.colegiado_id = c.id
        WHERE i.docente_id = $1`,
        [docenteId]
      );

      if (indiceResult.rows.length === 0) {
        // Se ainda não tiver índice gerado, busca dados básicos do docente
        const docResult = await pool.query(
          `SELECT d.id as docente_id, d.nome, d.siape, d.colegiado_id, c.nome as colegiado_nome
           FROM docente d JOIN colegiado c ON d.colegiado_id = c.id WHERE d.id = $1`,
          [docenteId]
        );
        if (docResult.rows.length === 0) {
          return res.status(404).json({ error: 'Docente não encontrado.' });
        }
        return res.status(200).json({
          ...docResult.rows[0],
          total_reunioes_convocadas: 0,
          total_presencas: 0,
          total_faltas: 0,
          total_justificadas: 0,
          faltas_consecutivas_atuais: 0,
          atingiu_tres_faltas_historico: false,
          taxa_assiduidade_geral: 0,
          em_situacao_risco: false,
          historico_presencas: []
        });
      }

      const indice = indiceResult.rows[0];

      // Consulta histórico de presenças / faltas com reuniões correspondentes
      const presencasResult = await pool.query(
        `SELECT 
          p.id as presenca_id,
          p.status,
          p.justificativa,
          p.justificativa_solicitacao,
          p.justificativa_status,
          p.justificativa_solicitada_em,
          p.justificativa_validada_em,
          r.id as reuniao_id,
          r.numero as reuniao_numero,
          r.data as reuniao_data,
          r.horario as reuniao_horario,
          r.tipo as reuniao_tipo,
          r.pauta as reuniao_pauta,
          r.local_link as reuniao_local_link
         FROM presenca p
         JOIN reuniao r ON p.reuniao_id = r.id
         WHERE p.docente_id = $1
         ORDER BY r.data DESC, r.numero DESC`,
        [docenteId]
      );

      indice.historico_presencas = presencasResult.rows;

      return res.status(200).json(indice);
    } catch (err) {
      console.error('Erro ao consultar faltas do docente autenticado:', err);
      return res.status(500).json({ error: 'Erro interno ao consultar faltas do docente.' });
    }
  },

  /**
   * POST /api/indices/me/presencas/:presencaId/justificar
   * Permite que o docente autenticado envie uma solicitação de justificativa para uma falta.
   */
  async solicitarJustificativa(req, res) {
    try {
      const docenteId = req.usuario?.docente_id;
      if (!docenteId) {
        return res.status(403).json({
          error: 'Seu usuário não está vinculado a nenhum cadastro de docente.',
        });
      }

      const presencaId = Number(req.params.presencaId);
      if (isNaN(presencaId)) {
        return res.status(400).json({ error: 'ID da presença inválido.' });
      }

      const justificativa = req.body?.justificativa ? String(req.body.justificativa).trim() : '';
      if (!justificativa) {
        return res.status(400).json({ error: 'Informe o texto da justificativa.' });
      }

      const presencaRes = await pool.query(
        'SELECT id, docente_id, status FROM presenca WHERE id = $1 AND docente_id = $2',
        [presencaId, docenteId]
      );

      if (presencaRes.rows.length === 0) {
        return res.status(404).json({ error: 'Registro de presença não encontrado para este docente.' });
      }

      if (presencaRes.rows[0].status !== 'FALTA') {
        return res.status(400).json({ error: 'Apenas faltas não justificadas podem receber solicitação de justificativa.' });
      }

      const updRes = await pool.query(
        `UPDATE presenca
         SET justificativa_solicitacao = $1,
             justificativa_status = 'PENDENTE',
             justificativa_solicitada_em = CURRENT_TIMESTAMP,
             justificativa_validada_em = NULL
         WHERE id = $2
         RETURNING id AS presenca_id, docente_id, reuniao_id, status, justificativa,
                   justificativa_solicitacao, justificativa_status, justificativa_solicitada_em`,
        [justificativa, presencaId]
      );

      try {
        await Promise.resolve(
          pool.query(
            `INSERT INTO visitante_atividade (usuario_id, docente_id, tipo, descricao, referencia_id)
             VALUES ($1, $2, 'JUSTIFICATIVA', $3, $4)`,
            [req.usuario?.id || null, docenteId, justificativa, presencaId]
          )
        ).catch(() => {});
      } catch (_) {}

      return res.status(200).json({
        message: 'Justificativa enviada para validação do administrador.',
        presenca: updRes.rows[0],
      });
    } catch (err) {
      console.error('Erro ao solicitar justificativa de falta:', err);
      return res.status(500).json({ error: 'Erro interno ao enviar justificativa.' });
    }
  }
};

export default indicesController;
