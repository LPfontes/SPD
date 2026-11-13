import pool from '../db/index.js';
import { recalcularIndiceDocente } from '../services/indicesService.js';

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

      if (!nome || !nome.trim()) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error: 'O campo nome é obrigatório.',
        });
      }

      // Se colegiado_id foi passado numericamente, verifica se existe
      if (finalColegiadoId) {
        const resCol = await client.query('SELECT id FROM colegiado WHERE id = $1', [finalColegiadoId]);
        if (resCol.rows.length === 0) {
          await client.query('ROLLBACK');
          return res.status(400).json({ error: 'Colegiado informado não encontrado.' });
        }
      }

      // Verifica duplicidade de SIAPE caso tenha sido informado
      const siapeFinal = siape && siape.toString().trim() && siape.toString().trim() !== '-'
        ? siape.toString().trim()
        : null;

      if (siapeFinal) {
        const resSiape = await client.query('SELECT id FROM docente WHERE siape = $1', [siapeFinal]);
        if (resSiape.rows.length > 0) {
          await client.query('ROLLBACK');
          return res.status(409).json({ error: 'Já existe um docente cadastrado com este SIAPE.' });
        }
      }

      // Insere o docente (siape e colegiado_id sem valor caso não informados)
      const resDocente = await client.query(
        `INSERT INTO docente (nome, siape, colegiado_id)
         VALUES ($1, $2, $3)
         RETURNING id, nome, siape, colegiado_id, created_at, updated_at`,
        [nome.trim(), siapeFinal, finalColegiadoId || null]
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
        LEFT JOIN colegiado c ON d.colegiado_id = c.id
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
         LEFT JOIN colegiado c ON d.colegiado_id = c.id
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

  /**
   * POST /api/docentes/confirmar-ocr
   * Cadastra rapidamente um docente lido pelo OCR que não estava no banco,
   * evitando falsos positivos e permitindo já lançar sua presença na reunião.
   */
  async confirmarDocenteOcr(req, res) {
    const { nome, siape, colegiado_id, reuniao_id, status_presenca, justificativa } = req.body;

    if (!nome || !nome.trim()) {
      return res.status(400).json({ error: 'O campo nome é obrigatório.' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Verifica se o colegiado existe (se informado)
      let finalColegiadoId = colegiado_id ? Number(colegiado_id) : null;
      if (finalColegiadoId) {
        const checkCol = await client.query('SELECT id, nome FROM colegiado WHERE id = $1', [finalColegiadoId]);
        if (checkCol.rows.length === 0) {
          await client.query('ROLLBACK');
          return res.status(400).json({ error: 'Colegiado informado não encontrado.' });
        }
      }

      // SIAPE opcional: se vazio ou traço, armazena como null
      let siapeFinal = siape ? siape.toString().trim() : null;
      if (!siapeFinal || siapeFinal === '-') {
        siapeFinal = null;
      }

      // Se o docente já existir com esse SIAPE, reutiliza-o para evitar falso positivo duplicado
      let docenteId;
      let checkSiape = { rows: [] };
      if (siapeFinal) {
        checkSiape = await client.query('SELECT id, nome, siape FROM docente WHERE siape = $1', [siapeFinal]);
      }
      if (checkSiape.rows.length > 0) {
        docenteId = checkSiape.rows[0].id;
      } else {
        const resDoc = await client.query(
          `INSERT INTO docente (nome, siape, colegiado_id)
           VALUES ($1, $2, $3)
           RETURNING id, nome, siape, colegiado_id, created_at`,
          [nome.trim(), siapeFinal, finalColegiadoId]
        );
        docenteId = resDoc.rows[0].id;

        // Inicializa o índice de faltas zerado
        await client.query(
          `INSERT INTO indice_faltas_docente (
             docente_id, total_reunioes_convocadas, total_presencas,
             total_faltas, total_justificadas, faltas_consecutivas_atuais,
             atingiu_tres_faltas_historico, taxa_assiduidade_geral
           ) VALUES ($1, 0, 0, 0, 0, 0, FALSE, 0.00)
           ON CONFLICT (docente_id) DO NOTHING`,
          [docenteId]
        );
      }

      // Se informado reuniao_id e status_presenca, já registra a presença na ata
      if (reuniao_id && status_presenca) {
        await client.query(
          `INSERT INTO presenca (docente_id, reuniao_id, status, justificativa)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (docente_id, reuniao_id)
           DO UPDATE SET status = EXCLUDED.status, justificativa = EXCLUDED.justificativa`,
          [docenteId, reuniao_id, status_presenca, justificativa || null]
        );

        await recalcularIndiceDocente(client, docenteId);
      }

      await client.query('COMMIT');

      const docFinal = await pool.query(
        `SELECT d.*, c.nome AS colegiado_nome
         FROM docente d
         LEFT JOIN colegiado c ON d.colegiado_id = c.id
         WHERE d.id = $1`,
        [docenteId]
      );

      const docente = docFinal.rows[0] || {
        id: docenteId,
        nome: nome.trim(),
        siape: siapeFinal,
        colegiado_id: finalColegiadoId,
        colegiado_nome: null,
      };

      return res.status(201).json({
        mensagem: 'Docente confirmado e cadastrado com sucesso a partir do OCR.',
        docente: docente,
        id: docente.id,
        nome: docente.nome,
        siape: docente.siape,
        colegiado_id: docente.colegiado_id,
        colegiado_nome: docente.colegiado_nome,
      });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Erro ao confirmar docente do OCR:', err);
      return res.status(500).json({ error: 'Erro interno ao confirmar docente do OCR.' });
    } finally {
      client.release();
    }
  },

  /**
   * PATCH /api/docentes/em-massa/colegiado
   * Atualiza o colegiado vinculado de múltiplos docentes de uma única vez
   */
  async atualizarColegiadoEmMassa(req, res) {
    const { ids, colegiado_id } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'A lista de IDs de docentes é obrigatória e deve ser um array não vazio.' });
    }

    const idsValidos = ids.map(Number).filter((n) => !isNaN(n) && n > 0);
    if (idsValidos.length === 0) {
      return res.status(400).json({ error: 'Nenhum ID de docente válido foi fornecido.' });
    }

    let finalColegiadoId = colegiado_id !== undefined && colegiado_id !== null && colegiado_id !== '' 
      ? Number(colegiado_id) 
      : null;

    if (finalColegiadoId !== null) {
      if (isNaN(finalColegiadoId)) {
        return res.status(400).json({ error: 'ID do colegiado inválido.' });
      }
      const checkCol = await pool.query('SELECT id, nome FROM colegiado WHERE id = $1', [finalColegiadoId]);
      if (checkCol.rows.length === 0) {
        return res.status(404).json({ error: 'Colegiado informado não encontrado.' });
      }
    }

    try {
      const result = await pool.query(
        `UPDATE docente
         SET colegiado_id = $1, updated_at = CURRENT_TIMESTAMP
         WHERE id = ANY($2::int[])
         RETURNING id, nome, colegiado_id`,
        [finalColegiadoId, idsValidos]
      );

      return res.status(200).json({
        message: `${result.rowCount} docente(s) atualizado(s) com sucesso.`,
        total: result.rowCount,
        docentes: result.rows,
      });
    } catch (err) {
      console.error('Erro ao atualizar colegiado de docentes em massa:', err);
      return res.status(500).json({ error: 'Erro interno ao atualizar docentes em massa.' });
    }
  },

  /**
   * POST /api/docentes/em-massa/excluir ou DELETE /api/docentes/em-massa
   * Exclui múltiplos docentes de uma única vez (cascateando índices e presenças)
   */
  async excluirEmMassa(req, res) {
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'A lista de IDs de docentes é obrigatória e deve ser um array não vazio.' });
    }

    const idsValidos = ids.map(Number).filter((n) => !isNaN(n) && n > 0);
    if (idsValidos.length === 0) {
      return res.status(400).json({ error: 'Nenhum ID de docente válido foi fornecido.' });
    }

    try {
      const result = await pool.query(
        `DELETE FROM docente
         WHERE id = ANY($1::int[])
         RETURNING id`,
        [idsValidos]
      );

      return res.status(200).json({
        message: `${result.rowCount} docente(s) excluído(s) com sucesso.`,
        total: result.rowCount,
        removidos: result.rows.map((r) => r.id),
      });
    } catch (err) {
      console.error('Erro ao excluir docentes em massa:', err);
      return res.status(500).json({ error: 'Erro interno ao excluir docentes em massa.' });
    }
  },
};

export default docentesController;

