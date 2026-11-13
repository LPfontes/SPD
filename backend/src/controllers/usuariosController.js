import bcrypt from 'bcryptjs';
import pool from '../db/index.js';

export const usuariosController = {
  /**
   * Cria um novo usuário (Admin criando outro Admin ou Visitante vinculado a Docente)
   */
  async create(req, res) {
    try {
      const { nome, email, senha, role = 'VISITANTE', docente_id } = req.body;

      if (!nome || !email || !senha) {
        return res.status(400).json({ error: 'Campos nome, email e senha são obrigatórios' });
      }

      if (!['ADMIN', 'VISITANTE'].includes(role)) {
        return res.status(400).json({ error: 'Papel (role) inválido. Permitidos: ADMIN, VISITANTE' });
      }

      if (role === 'VISITANTE' && !docente_id) {
        return res.status(400).json({ error: 'O campo docente_id é obrigatório para perfil VISITANTE' });
      }

      // Se for visitante, valida se o docente existe
      if (docente_id) {
        const docenteExiste = await pool.query('SELECT id, nome FROM docente WHERE id = $1', [docente_id]);
        if (docenteExiste.rows.length === 0) {
          return res.status(404).json({ error: 'Docente informado não foi encontrado' });
        }
      }

      // Valida se o email já existe
      const emailExiste = await pool.query('SELECT id FROM usuario WHERE email = $1', [email.trim().toLowerCase()]);
      if (emailExiste.rows.length > 0) {
        return res.status(409).json({ error: 'Este endereço de email já está cadastrado' });
      }

      const senha_hash = await bcrypt.hash(senha, 10);

      const result = await pool.query(
        `INSERT INTO usuario (nome, email, senha_hash, role, docente_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, nome, email, role, docente_id, ativo, created_at`,
        [nome.trim(), email.trim().toLowerCase(), senha_hash, role, role === 'VISITANTE' ? docente_id : null]
      );

      return res.status(201).json(result.rows[0]);
    } catch (error) {
      console.error('Erro ao criar usuário:', error);
      return res.status(500).json({ error: 'Erro interno ao criar usuário' });
    }
  },

  /**
   * Lista todos os usuários cadastrados
   */
  async list(req, res) {
    try {
      const query = `
        SELECT u.id, u.nome, u.email, u.role, u.docente_id, u.ativo, u.created_at,
               d.nome as docente_nome, d.siape as docente_siape
        FROM usuario u
        LEFT JOIN docente d ON u.docente_id = d.id
        ORDER BY u.created_at DESC;
      `;
      const result = await pool.query(query);
      return res.json(result.rows);
    } catch (error) {
      console.error('Erro ao listar usuários:', error);
      return res.status(500).json({ error: 'Erro interno ao listar usuários' });
    }
  },

  /**
   * Atualiza dados de um usuário (ex: redefinir senha ou ativar/desativar)
   */
  async update(req, res) {
    try {
      const { id } = req.params;
      const { nome, ativo, senha } = req.body;

      const usuarioExiste = await pool.query('SELECT id FROM usuario WHERE id = $1', [id]);
      if (usuarioExiste.rows.length === 0) {
        return res.status(404).json({ error: 'Usuário não encontrado' });
      }

      const fields = [];
      const values = [];
      let idx = 1;

      if (nome !== undefined) {
        fields.push(`nome = $${idx++}`);
        values.push(nome);
      }

      if (ativo !== undefined) {
        fields.push(`ativo = $${idx++}`);
        values.push(Boolean(ativo));
      }

      if (senha) {
        const hash = await bcrypt.hash(senha, 10);
        fields.push(`senha_hash = $${idx++}`);
        values.push(hash);
      }

      fields.push(`updated_at = CURRENT_TIMESTAMP`);

      values.push(id);
      const query = `
        UPDATE usuario 
        SET ${fields.join(', ')} 
        WHERE id = $${idx}
        RETURNING id, nome, email, role, docente_id, ativo, updated_at
      `;

      const result = await pool.query(query, values);
      return res.json(result.rows[0]);
    } catch (error) {
      console.error('Erro ao atualizar usuário:', error);
      return res.status(500).json({ error: 'Erro interno ao atualizar usuário' });
    }
  },

  /**
   * Remove um usuário
   */
  async remove(req, res) {
    try {
      const { id } = req.params;
      const result = await pool.query('DELETE FROM usuario WHERE id = $1 RETURNING id', [id]);
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Usuário não encontrado' });
      }
      return res.status(204).send();
    } catch (error) {
      console.error('Erro ao remover usuário:', error);
      return res.status(500).json({ error: 'Erro interno ao remover usuário' });
    }
  }
};

export default usuariosController;

