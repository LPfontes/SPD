import pool from '../db/index.js';

export const colegiadosController = {
  /**
   * GET /api/colegiados
   * Lista todos os colegiados em ordem alfabética para alimentar o campo seletor (<select>)
   */
  async list(req, res) {
    try {
      const result = await pool.query(
        'SELECT id, nome, created_at FROM colegiado ORDER BY nome ASC'
      );
      return res.status(200).json(result.rows);
    } catch (err) {
      console.error('Erro ao listar colegiados:', err);
      return res.status(500).json({ error: 'Erro interno ao listar colegiados.' });
    }
  },

  /**
   * POST /api/colegiados
   * Cadastra um novo colegiado garantindo a normalização e unicidade
   */
  async create(req, res) {
    const { nome } = req.body;

    if (!nome || typeof nome !== 'string' || !nome.trim()) {
      return res.status(400).json({ error: 'O nome do colegiado é obrigatório.' });
    }

    const nomeNormalizado = nome.trim();

    try {
      // Verifica unicidade case-insensitive para evitar duplicações sutis
      const checkDuplicado = await pool.query(
        'SELECT id, nome FROM colegiado WHERE LOWER(nome) = LOWER($1)',
        [nomeNormalizado]
      );

      if (checkDuplicado.rows.length > 0) {
        return res.status(409).json({
          error: 'Já existe um colegiado cadastrado com este nome.',
          colegiado: checkDuplicado.rows[0],
        });
      }

      const result = await pool.query(
        'INSERT INTO colegiado (nome) VALUES ($1) RETURNING id, nome, created_at',
        [nomeNormalizado]
      );

      return res.status(201).json(result.rows[0]);
    } catch (err) {
      console.error('Erro ao criar colegiado:', err);
      return res.status(500).json({ error: 'Erro interno ao cadastrar colegiado.' });
    }
  },

  /**
   * PUT /api/colegiados/:id
   * Atualiza o nome de um colegiado existente
   */
  async update(req, res) {
    const { id } = req.params;
    const { nome } = req.body;
    const colegiadoId = Number(id);

    if (isNaN(colegiadoId)) {
      return res.status(400).json({ error: 'ID do colegiado inválido.' });
    }
    if (!nome || typeof nome !== 'string' || !nome.trim()) {
      return res.status(400).json({ error: 'O nome do colegiado é obrigatório.' });
    }

    const nomeNormalizado = nome.trim();

    try {
      const checkDuplicado = await pool.query(
        'SELECT id FROM colegiado WHERE LOWER(nome) = LOWER($1) AND id <> $2',
        [nomeNormalizado, colegiadoId]
      );
      if (checkDuplicado.rows.length > 0) {
        return res.status(409).json({ error: 'Já existe outro colegiado com este nome.' });
      }

      const result = await pool.query(
        'UPDATE colegiado SET nome = $1 WHERE id = $2 RETURNING id, nome, created_at',
        [nomeNormalizado, colegiadoId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Colegiado não encontrado.' });
      }

      return res.status(200).json(result.rows[0]);
    } catch (err) {
      console.error('Erro ao atualizar colegiado:', err);
      return res.status(500).json({ error: 'Erro interno ao atualizar colegiado.' });
    }
  },

  /**
   * DELETE /api/colegiados/:id
   * Remove um colegiado (se não houver reuniões vinculadas)
   */
  async remove(req, res) {
    const { id } = req.params;
    const colegiadoId = Number(id);

    if (isNaN(colegiadoId)) {
      return res.status(400).json({ error: 'ID do colegiado inválido.' });
    }

    try {
      const checkReunioes = await pool.query(
        'SELECT id FROM reuniao WHERE colegiado_id = $1 LIMIT 1',
        [colegiadoId]
      );
      if (checkReunioes.rows.length > 0) {
        return res.status(400).json({
          error: 'Não é possível excluir o colegiado pois existem reuniões cadastradas para ele.',
        });
      }

      await pool.query('UPDATE docente SET colegiado_id = NULL WHERE colegiado_id = $1', [colegiadoId]);

      const result = await pool.query('DELETE FROM colegiado WHERE id = $1 RETURNING id, nome', [colegiadoId]);
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Colegiado não encontrado.' });
      }

      return res.status(200).json({ message: 'Colegiado removido com sucesso.', colegiado: result.rows[0] });
    } catch (err) {
      console.error('Erro ao remover colegiado:', err);
      return res.status(500).json({ error: 'Erro interno ao remover colegiado.' });
    }
  },
};

export default colegiadosController;
