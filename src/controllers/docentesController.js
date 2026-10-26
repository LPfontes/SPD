import pool from '../db/index.js';

export const docentesController = {
  /**
   * POST /api/docentes
   * Cadastra um novo docente e inicializa seu índice de faltas
   */
  async create(req, res) {
    const { nome, siape, colegiado_id, novo_colegiado_nome, colegiado_nome } = req.body;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      let finalColegiadoId = colegiado_id;

      // Se o usuário optou por criar um novo colegiado diretamente no seletor
      const nomeColegiadoInformado = (novo_colegiado_nome || colegiado_nome)?.toString().trim();
      if (!finalColegiadoId && nomeColegiadoInformado) {
        // Verifica se já existe para normalizar e reaproveitar (evitando duplicidades sutis)
        const existingCol = await client.query(
          'SELECT id FROM colegiado WHERE LOWER(nome) = LOWER($1)',
          [nomeColegiadoInformado]
        );
        if (existingCol.rows.length > 0) {
          finalColegiadoId = existingCol.rows[0].id;
        } else {
          const insertedCol = await client.query(
            'INSERT INTO colegiado (nome) VALUES ($1) RETURNING id',
            [nomeColegiadoInformado]
          );
          finalColegiadoId = insertedCol.rows[0].id;
        }
      }

      if (!nome || !siape || !finalColegiadoId) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error: 'Campos obrigatórios ausentes: nome, siape e colegiado (selecionado ou novo) são obrigatórios.',
        });
      }

      // Se colegiado_id foi passado numericamente, verifica se existe
      const resCol = await client.query('SELECT id FROM colegiado WHERE id = $1', [finalColegiadoId]);
      if (resCol.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Colegiado informado não encontrado.' });
      }

      // Verifica duplicidade de SIAPE
      const resSiape = await client.query('SELECT id FROM docente WHERE siape = $1', [siape]);
      if (resSiape.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'Já existe um docente cadastrado com este SIAPE.' });
      }

      // Insere o docente
      const resDocente = await client.query(
        `INSERT INTO docente (nome, siape, colegiado_id)
         VALUES ($1, $2, $3)
         RETURNING id, nome, siape, colegiado_id, created_at, updated_at`,
        [nome.trim(), siape.trim(), finalColegiadoId]
      );
      const novoDocente = resDocente.rows[0];

      // Inicializa o índice de faltas zerado
      await client.query(
        `INSERT INTO indice_faltas_docente (
           docente_id, total_reunioes_convocadas, total_presencas,
           total_faltas, total_justificadas, faltas_consecutivas_atuais,
           atingiu_tres_faltas_historico, taxa_assiduidade_geral
         ) VALUES ($1, 0, 0, 0, 0, 0, FALSE, 0.00)`,
        [novoDocente.id]
      );

      await client.query('COMMIT');
      return res.status(201).json(novoDocente);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Erro ao cadastrar docente:', err);
      return res.status(500).json({ error: 'Erro interno ao cadastrar docente.' });
    } finally {
      client.release();
    }
  },

  /**
   * GET /api/docentes
   * Lista docentes com suporte a filtro por colegiado_id e busca por nome/siape
   */
  async list(req, res) {
    try {
      const { colegiado_id, search } = req.query;

      let query = `
        SELECT 
          d.id, 
          d.nome, 
          d.siape, 
          d.colegiado_id, 
          c.nome AS colegiado_nome,
          d.created_at, 
          d.updated_at
        FROM docente d
        JOIN colegiado c ON d.colegiado_id = c.id
        WHERE 1=1
      `;
      const params = [];

      if (colegiado_id) {
        params.push(colegiado_id);
        query += ` AND d.colegiado_id = $${params.length}`;
      }

      if (search) {
        params.push(`%${search.trim()}%`);
        query += ` AND (d.nome ILIKE $${params.length} OR d.siape ILIKE $${params.length})`;
      }

      query += ` ORDER BY d.nome ASC`;

      const result = await pool.query(query, params);
      return res.status(200).json(result.rows);
    } catch (err) {
      console.error('Erro ao listar docentes:', err);
      return res.status(500).json({ error: 'Erro interno ao listar docentes.' });
    }
  },

  /**
   * GET /api/docentes/:id
   * Retorna detalhes de um docente específico
   */
  async getById(req, res) {
    const { id } = req.params;
    const docenteId = Number(id);

    if (isNaN(docenteId)) {
      return res.status(400).json({ error: 'ID do docente deve ser um número válido.' });
    }

    try {
      const result = await pool.query(
        `SELECT 
           d.id, 
           d.nome, 
           d.siape, 
           d.colegiado_id, 
           c.nome AS colegiado_nome,
           d.created_at, 
           d.updated_at
         FROM docente d
         JOIN colegiado c ON d.colegiado_id = c.id
         WHERE d.id = $1`,
        [docenteId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Docente não encontrado.' });
      }

      return res.status(200).json(result.rows[0]);
    } catch (err) {
      console.error('Erro ao buscar docente por ID:', err);
      return res.status(500).json({ error: 'Erro interno ao buscar docente.' });
    }
  },

  /**
   * PUT /api/docentes/:id
   * Atualiza dados de um docente
   */
  async update(req, res) {
    const { id } = req.params;
    const docenteId = Number(id);

    if (isNaN(docenteId)) {
      return res.status(400).json({ error: 'ID do docente deve ser um número válido.' });
    }

    const { nome, siape, colegiado_id, novo_colegiado_nome, colegiado_nome } = req.body;

    try {
      // Verifica se o docente existe
      const checkDoc = await pool.query('SELECT * FROM docente WHERE id = $1', [docenteId]);
      if (checkDoc.rows.length === 0) {
        return res.status(404).json({ error: 'Docente não encontrado.' });
      }
      const docenteAtual = checkDoc.rows[0];

      let finalColegiadoId = colegiado_id;
      const nomeColegiadoInformado = (novo_colegiado_nome || colegiado_nome)?.toString().trim();
      if (!finalColegiadoId && nomeColegiadoInformado) {
        const existingCol = await pool.query(
          'SELECT id FROM colegiado WHERE LOWER(nome) = LOWER($1)',
          [nomeColegiadoInformado]
        );
        if (existingCol.rows.length > 0) {
          finalColegiadoId = existingCol.rows[0].id;
        } else {
          const insertedCol = await pool.query(
            'INSERT INTO colegiado (nome) VALUES ($1) RETURNING id',
            [nomeColegiadoInformado]
          );
          finalColegiadoId = insertedCol.rows[0].id;
        }
      } else if (finalColegiadoId) {
        const checkCol = await pool.query('SELECT id FROM colegiado WHERE id = $1', [finalColegiadoId]);
        if (checkCol.rows.length === 0) {
          return res.status(400).json({ error: 'Colegiado informado não encontrado.' });
        }
      }

      // Se siape foi alterado, verifica se não colide com outro docente
      if (siape && siape !== docenteAtual.siape) {
        const checkSiape = await pool.query(
          'SELECT id FROM docente WHERE siape = $1 AND id <> $2',
          [siape, docenteId]
        );
        if (checkSiape.rows.length > 0) {
          return res.status(409).json({ error: 'SIAPE já em uso por outro docente.' });
        }
      }

      const novoNome = nome ? nome.trim() : docenteAtual.nome;
      const novoSiape = siape ? siape.trim() : docenteAtual.siape;
      const novoColegiadoId = finalColegiadoId || docenteAtual.colegiado_id;

      const result = await pool.query(
        `UPDATE docente
         SET nome = $1, siape = $2, colegiado_id = $3, updated_at = CURRENT_TIMESTAMP
         WHERE id = $4
         RETURNING id, nome, siape, colegiado_id, created_at, updated_at`,
        [novoNome, novoSiape, novoColegiadoId, docenteId]
      );

      return res.status(200).json(result.rows[0]);
    } catch (err) {
      console.error('Erro ao atualizar docente:', err);
      return res.status(500).json({ error: 'Erro interno ao atualizar docente.' });
    }
  },

  /**
   * DELETE /api/docentes/:id
   * Exclui um docente e remove seus índices em cascata
   */
  async remove(req, res) {
    const { id } = req.params;
    const docenteId = Number(id);

    if (isNaN(docenteId)) {
      return res.status(400).json({ error: 'ID do docente deve ser um número válido.' });
    }

    try {
      const checkDoc = await pool.query('SELECT id FROM docente WHERE id = $1', [docenteId]);
      if (checkDoc.rows.length === 0) {
        return res.status(404).json({ error: 'Docente não encontrado.' });
      }

      await pool.query('DELETE FROM docente WHERE id = $1', [docenteId]);
      return res.status(200).json({ message: 'Docente removido com sucesso.' });
    } catch (err) {
      console.error('Erro ao excluir docente:', err);
      return res.status(500).json({ error: 'Erro interno ao excluir docente.' });
    }
  },
};

export default docentesController;
