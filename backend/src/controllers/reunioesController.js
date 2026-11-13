import pool from '../db/index.js';
import { recalcularIndiceDocente } from '../services/indicesService.js';

export const reunioesController = {
  /**
   * POST /api/reunioes
   * Cria/Agenda uma nova reunião de colegiado
   */
  async create(req, res) {
    const { 
      data, horario, numero, tipo, status, pauta, local_link, colegiado_id, 
      folha_frequencia_url, ata_url, ata_conteudo, imagem_url, imagem_ata_url 
    } = req.body;

    if (!data || !horario || numero === undefined || !colegiado_id) {
      return res.status(400).json({
        error: 'Campos obrigatórios ausentes: data, horario, numero e colegiado_id são obrigatórios.',
      });
    }

    try {
      const colCheck = await pool.query('SELECT id FROM colegiado WHERE id = $1', [colegiado_id]);
      if (colCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Colegiado informado não encontrado.' });
      }

      // Normaliza data de DD/MM/AAAA para YYYY-MM-DD se necessário
      let dataFormatada = data.toString().trim();
      const matchBr = dataFormatada.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (matchBr) {
        const [, dia, mes, ano] = matchBr;
        dataFormatada = `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
      }

      const tipoReuniao = tipo || 'ORDINARIA';
      const statusReuniao = status || 'AGENDADA';
      const folhaFrequencia = folha_frequencia_url || imagem_ata_url || imagem_url || null;
      const ataArquivo = ata_url || null;
      const ataTexto = ata_conteudo || null;

      const result = await pool.query(
        `INSERT INTO reuniao (
           data, horario, numero, tipo, status, pauta, local_link, colegiado_id, 
           folha_frequencia_url, ata_url, ata_conteudo, imagem_ata_url
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING *`,
        [
          dataFormatada, horario, numero, tipoReuniao, statusReuniao, pauta || null, local_link || null, colegiado_id, 
          folhaFrequencia, ataArquivo, ataTexto, folhaFrequencia
        ]
      );

      return res.status(201).json(result.rows[0]);
    } catch (err) {
      console.error('Erro ao agendar reunião:', err);
      return res.status(500).json({ error: 'Erro interno ao criar reunião.' });
    }
  },

  /**
   * GET /api/reunioes
   * Lista reuniões com filtros por status e colegiado_id
   */
  async list(req, res) {
    const { status, colegiado_id } = req.query;

    try {
      let query = `
        SELECT 
          r.id, 
          r.data, 
          r.horario, 
          r.numero, 
          r.tipo, 
          r.status, 
          r.pauta, 
          r.local_link, 
          r.colegiado_id, 
          c.nome AS colegiado_nome,
          COALESCE(r.folha_frequencia_url, r.imagem_ata_url) AS folha_frequencia_url,
          r.ata_url,
          r.ata_conteudo,
          COALESCE(r.folha_frequencia_url, r.imagem_ata_url) AS imagem_ata_url,
          (
            SELECT COUNT(*)::int 
            FROM presenca p 
            WHERE p.reuniao_id = r.id AND p.status = 'PRESENTE'
          ) AS total_presentes,
          GREATEST(
            (SELECT COUNT(*)::int FROM presenca p WHERE p.reuniao_id = r.id),
            (SELECT COUNT(*)::int FROM docente d WHERE d.colegiado_id = r.colegiado_id)
          ) AS total_convocados,
          (
            SELECT COUNT(*)::int 
            FROM presenca p 
            WHERE p.reuniao_id = r.id AND p.status = 'FALTA'
          ) AS total_faltas,
          (
            SELECT COUNT(*)::int 
            FROM presenca p 
            WHERE p.reuniao_id = r.id AND p.status = 'JUSTIFICADA'
          ) AS total_justificadas,
          (
            SELECT COUNT(*)::int 
            FROM docente d 
            WHERE d.colegiado_id = r.colegiado_id
          ) AS total_docentes_colegiado,
          r.created_at, 
          r.updated_at
        FROM reuniao r
        JOIN colegiado c ON r.colegiado_id = c.id
        WHERE 1=1
      `;
      const params = [];

      // Se for perfil VISITANTE (Docente), restringe obrigatoriamente a reuniões AGENDADAS
      if (req.usuario?.role === 'VISITANTE') {
        params.push('AGENDADA');
        query += ` AND r.status = $${params.length}`;
      } else if (status) {
        params.push(status);
        query += ` AND r.status = $${params.length}`;
      }

      if (colegiado_id) {
        params.push(colegiado_id);
        query += ` AND r.colegiado_id = $${params.length}`;
      }

      query += ` ORDER BY r.data DESC, r.horario DESC, r.id DESC`;

      const result = await pool.query(query, params);
      return res.status(200).json(result.rows);
    } catch (err) {
      console.error('Erro ao listar reuniões:', err);
      return res.status(500).json({ error: 'Erro interno ao listar reuniões.' });
    }
  },

  /**
   * GET /api/reunioes/:id
   * Retorna os detalhes de uma reunião com resumo de quórum e presenças individuais
   */
  async getById(req, res) {
    const { id } = req.params;
    const reuniaoId = Number(id);

    if (isNaN(reuniaoId)) {
      return res.status(400).json({ error: 'ID da reunião deve ser um número válido.' });
    }

    try {
      const reuniaoRes = await pool.query(
        `SELECT 
           r.id, 
           r.data, 
           r.horario, 
           r.numero, 
           r.tipo, 
           r.status, 
           r.pauta, 
           r.local_link, 
           r.colegiado_id, 
           c.nome AS colegiado_nome,
           COALESCE(r.folha_frequencia_url, r.imagem_ata_url) AS folha_frequencia_url,
           r.ata_url,
           r.ata_conteudo,
           COALESCE(r.folha_frequencia_url, r.imagem_ata_url) AS imagem_ata_url,
           r.created_at, 
           r.updated_at
         FROM reuniao r
         JOIN colegiado c ON r.colegiado_id = c.id
         WHERE r.id = $1`,
        [reuniaoId]
      );

      if (reuniaoRes.rows.length === 0) {
        return res.status(404).json({ error: 'Reunião não encontrada.' });
      }

      const reuniao = reuniaoRes.rows[0];

      // Busca as presenças registradas da reunião
      const presencasRes = await pool.query(
        `SELECT 
           p.id, 
           p.docente_id, 
           d.nome AS docente_nome, 
           d.siape, 
           p.status, 
           p.justificativa, 
           p.created_at
         FROM presenca p
         JOIN docente d ON p.docente_id = d.id
         WHERE p.reuniao_id = $1
         ORDER BY d.nome ASC`,
        [reuniaoId]
      );

      const presencas = presencasRes.rows;

      // Busca a quantidade de docentes membros do colegiado
      const docentesColRes = await pool.query(
        'SELECT COUNT(*)::int AS total FROM docente WHERE colegiado_id = $1',
        [reuniao.colegiado_id]
      );
      const totalDocentesColegiado = docentesColRes.rows[0]?.total || 0;
      const totalConvocados = Math.max(presencas.length, totalDocentesColegiado);
      const presentesCount = presencas.filter((p) => p.status === 'PRESENTE').length;

      // Calcula o quórum
      const quorum = {
        total: totalConvocados,
        total_convocados: totalConvocados,
        total_docentes_colegiado: totalDocentesColegiado,
        presentes: presentesCount,
        faltas: presencas.filter((p) => p.status === 'FALTA').length,
        justificadas: presencas.filter((p) => p.status === 'JUSTIFICADA').length,
      };

      return res.status(200).json({
        ...reuniao,
        total_presentes: presentesCount,
        total_convocados: totalConvocados,
        quorum,
        presencas,
      });
    } catch (err) {
      console.error('Erro ao buscar reunião por ID:', err);
      return res.status(500).json({ error: 'Erro interno ao buscar reunião.' });
    }
  },

  /**
   * POST /api/reunioes/:id/presencas
   * Lança a ata de chamada e atualiza atomicamente os índices de assiduidade
   */
  async registrarPresencas(req, res) {
    const { id } = req.params;
    const reuniaoId = Number(id);

    if (isNaN(reuniaoId)) {
      return res.status(400).json({ error: 'ID da reunião deve ser um número válido.' });
    }

    const { presencas } = req.body;
    if (!Array.isArray(presencas)) {
      return res.status(400).json({ error: 'Lista de presenças deve ser um array.' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const reuniaoCheck = await client.query('SELECT * FROM reuniao WHERE id = $1', [reuniaoId]);
      if (reuniaoCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Reunião não encontrada.' });
      }

      // Passo 1: Atualiza status da reunião para CONCLUIDA e opcionalmente vincula a folha de frequência e a ata
      const folhaFrequencia = req.body.folha_frequencia_url || req.body.imagem_ata_url || req.body.imagem_url || null;
      const ataUrl = req.body.ata_url || null;
      const ataConteudo = req.body.ata_conteudo || null;

      await client.query(
        `UPDATE reuniao 
         SET status = 'CONCLUIDA', 
             folha_frequencia_url = COALESCE($2, reuniao.folha_frequencia_url),
             imagem_ata_url = COALESCE($2, reuniao.imagem_ata_url),
             ata_url = COALESCE($3, reuniao.ata_url),
             ata_conteudo = COALESCE($4, reuniao.ata_conteudo),
             updated_at = CURRENT_TIMESTAMP 
         WHERE id = $1`,
        [reuniaoId, folhaFrequencia, ataUrl, ataConteudo]
      );

      // Passo 2: Inserção em lote/upsert e sincronização das presenças da reunião
      const docentesAfetados = new Set();

      // Identifica docentes que já tinham presença registrada antes
      const docentesAnterioresRes = await client.query(
        'SELECT DISTINCT docente_id FROM presenca WHERE reuniao_id = $1',
        [reuniaoId]
      );
      docentesAnterioresRes.rows.forEach((r) => docentesAfetados.add(r.docente_id));

      const docentesNoPayload = [];
      for (const p of presencas) {
        if (!p.docente_id || !p.status) continue;

        const docId = Number(p.docente_id);
        docentesAfetados.add(docId);
        docentesNoPayload.push(docId);

        await client.query(
          `INSERT INTO presenca (docente_id, reuniao_id, status, justificativa)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (docente_id, reuniao_id)
           DO UPDATE SET 
             status = EXCLUDED.status, 
             justificativa = EXCLUDED.justificativa`,
          [docId, reuniaoId, p.status, p.justificativa || null]
        );
      }

      // Se foi enviada uma lista e houve exclusão de docentes que estavam antes, remove da reunião
      if (docentesNoPayload.length > 0) {
        await client.query(
          `DELETE FROM presenca WHERE reuniao_id = $1 AND docente_id != ALL($2::int[])`,
          [reuniaoId, docentesNoPayload]
        );
      }

      // Passo 3: Recálculo dos índices para cada docente participante (atualizados ou removidos)
      for (const docenteId of docentesAfetados) {
        await recalcularIndiceDocente(client, docenteId);
      }

      // Passo 4: Commit da transação
      await client.query('COMMIT');

      // Retorna a reunião com o novo status
      const reuniaoAtualizada = (
        await pool.query('SELECT * FROM reuniao WHERE id = $1', [reuniaoId])
      ).rows[0];

      return res.status(200).json(reuniaoAtualizada);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Erro ao registrar presenças:', err);
      return res.status(500).json({ error: 'Erro interno ao registrar presenças.' });
    } finally {
      client.release();
    }
  },

  /**
   * PUT /api/reunioes/:id
   * Atualiza dados de agendamento ou ata da reunião
   */
  async update(req, res) {
    const { id } = req.params;
    const reuniaoId = Number(id);

    if (isNaN(reuniaoId)) {
      return res.status(400).json({ error: 'ID da reunião deve ser um número válido.' });
    }

    const { data, horario, numero, tipo, status, pauta, local_link, colegiado_id } = req.body;

    try {
      const checkR = await pool.query('SELECT * FROM reuniao WHERE id = $1', [reuniaoId]);
      if (checkR.rows.length === 0) {
        return res.status(404).json({ error: 'Reunião não encontrada.' });
      }
      const rAtual = checkR.rows[0];

      const result = await pool.query(
        `UPDATE reuniao
         SET data = COALESCE($1, data),
             horario = COALESCE($2, horario),
             numero = COALESCE($3, numero),
             tipo = COALESCE($4, tipo),
             status = COALESCE($5, status),
             pauta = COALESCE($6, pauta),
             local_link = COALESCE($7, local_link),
             colegiado_id = COALESCE($8, colegiado_id),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $9
         RETURNING *`,
        [
          data || rAtual.data,
          horario || rAtual.horario,
          numero !== undefined ? numero : rAtual.numero,
          tipo || rAtual.tipo,
          status || rAtual.status,
          pauta !== undefined ? pauta : rAtual.pauta,
          local_link !== undefined ? local_link : rAtual.local_link,
          colegiado_id || rAtual.colegiado_id,
          reuniaoId,
        ]
      );

      return res.status(200).json(result.rows[0]);
    } catch (err) {
      console.error('Erro ao atualizar reunião:', err);
      return res.status(500).json({ error: 'Erro interno ao atualizar reunião.' });
    }
  },

  /**
   * DELETE /api/reunioes/:id
   * Exclui uma reunião e recalcula o índice dos docentes afetados
   */
  async remove(req, res) {
    const { id } = req.params;
    const reuniaoId = Number(id);

    if (isNaN(reuniaoId)) {
      return res.status(400).json({ error: 'ID da reunião deve ser um número válido.' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const checkR = await client.query('SELECT id FROM reuniao WHERE id = $1', [reuniaoId]);
      if (checkR.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Reunião não encontrada.' });
      }

      // Identifica docentes que tinham presença registrada nesta reunião
      const docentesRes = await client.query(
        'SELECT DISTINCT docente_id FROM presenca WHERE reuniao_id = $1',
        [reuniaoId]
      );
      const docentesAfetados = docentesRes.rows.map((row) => row.docente_id);

      // Deleta presenças e reunião
      await client.query('DELETE FROM presenca WHERE reuniao_id = $1', [reuniaoId]);
      await client.query('DELETE FROM reuniao WHERE id = $1', [reuniaoId]);

      // Recalcula o índice de cada docente afetado
      for (const docenteId of docentesAfetados) {
        await recalcularIndiceDocente(client, docenteId);
      }

      await client.query('COMMIT');
      return res.status(200).json({ message: 'Reunião removida com sucesso.' });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Erro ao remover reunião:', err);
      return res.status(500).json({ error: 'Erro interno ao remover reunião.' });
    } finally {
      client.release();
    }
  },

  /**
   * GET /api/reunioes/justificativas-pendentes
   * Lista solicitações de justificativa pendentes de validação pelo ADMIN.
   */
  async listarJustificativasPendentes(req, res) {
    try {
      const result = await pool.query(
        `SELECT
           p.id AS presenca_id,
           p.docente_id,
           p.reuniao_id,
           p.status,
           p.justificativa_solicitacao,
           p.justificativa_status,
           p.justificativa_solicitada_em,
           d.nome AS docente_nome,
           d.siape AS docente_siape,
           c.nome AS colegiado_nome,
           r.numero AS reuniao_numero,
           r.data AS reuniao_data,
           r.horario AS reuniao_horario,
           r.tipo AS reuniao_tipo,
           r.pauta AS reuniao_pauta
         FROM presenca p
         JOIN docente d ON p.docente_id = d.id
         LEFT JOIN colegiado c ON d.colegiado_id = c.id
         JOIN reuniao r ON p.reuniao_id = r.id
         WHERE p.justificativa_status = 'PENDENTE'
         ORDER BY p.justificativa_solicitada_em DESC NULLS LAST, r.data DESC`
      );

      return res.status(200).json(result.rows);
    } catch (err) {
      console.error('Erro ao listar justificativas pendentes:', err);
      return res.status(500).json({ error: 'Erro interno ao listar justificativas pendentes.' });
    }
  },

  /**
   * PATCH /api/reunioes/presencas/:presencaId/validar-justificativa
   * Permite ao ADMIN aprovar ou rejeitar uma solicitação de justificativa.
   */
  async validarJustificativa(req, res) {
    const presencaId = Number(req.params.presencaId);
    if (isNaN(presencaId)) {
      return res.status(400).json({ error: 'ID da presença inválido.' });
    }

    const decisao = req.body?.decisao ? String(req.body.decisao).trim().toUpperCase() : '';
    if (!['APROVAR', 'REJEITAR'].includes(decisao)) {
      return res.status(400).json({ error: 'Decisão inválida. Informe APROVAR ou REJEITAR.' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const presencaRes = await client.query(
        'SELECT id, docente_id, reuniao_id, status, justificativa, justificativa_solicitacao, justificativa_status FROM presenca WHERE id = $1',
        [presencaId]
      );

      if (presencaRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Registro de presença não encontrado.' });
      }

      const atual = presencaRes.rows[0];
      if (atual.justificativa_status !== 'PENDENTE') {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Esta presença não possui solicitação de justificativa pendente.' });
      }

      let updRes;
      if (decisao === 'APROVAR') {
        updRes = await client.query(
          `UPDATE presenca
           SET status = 'JUSTIFICADA',
               justificativa = COALESCE(NULLIF(TRIM(justificativa_solicitacao), ''), justificativa),
               justificativa_status = 'APROVADA',
               justificativa_validada_em = CURRENT_TIMESTAMP
           WHERE id = $1
           RETURNING *`,
          [presencaId]
        );
        await recalcularIndiceDocente(client, atual.docente_id);
      } else {
        updRes = await client.query(
          `UPDATE presenca
           SET justificativa_status = 'REJEITADA',
               justificativa_validada_em = CURRENT_TIMESTAMP
           WHERE id = $1
           RETURNING *`,
          [presencaId]
        );
      }

      await client.query('COMMIT');
      return res.status(200).json({
        message: decisao === 'APROVAR'
          ? 'Justificativa aprovada e falta convertida para justificada.'
          : 'Solicitação de justificativa rejeitada.',
        presenca: updRes.rows[0],
      });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Erro ao validar justificativa:', err);
      return res.status(500).json({ error: 'Erro interno ao validar justificativa.' });
    } finally {
      client.release();
    }
  },
};

export default reunioesController;
