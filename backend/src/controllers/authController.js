import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../db/index.js';
import { JWT_SECRET } from '../middlewares/authMiddleware.js';

export const authController = {
  /**
   * Realiza login no sistema (Admin ou Visitante)
   */
  async login(req, res) {
    try {
      const { email, senha } = req.body;

      if (!email || !senha) {
        return res.status(400).json({ error: 'Email e senha são obrigatórios' });
      }

      const result = await pool.query(
        `SELECT id, nome, email, senha_hash, role, docente_id, ativo 
         FROM usuario 
         WHERE email = $1`,
        [email.trim().toLowerCase()]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({ error: 'Credenciais inválidas' });
      }

      const usuario = result.rows[0];

      if (!usuario.ativo) {
        return res.status(401).json({ error: 'Usuário desativado pelo administrador' });
      }

      const senhaValida = await bcrypt.compare(senha, usuario.senha_hash);
      if (!senhaValida) {
        return res.status(401).json({ error: 'Credenciais inválidas' });
      }

      const payload = {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        role: usuario.role,
        docente_id: usuario.docente_id
      };

      const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });

      return res.json({
        token,
        usuario: payload
      });
    } catch (error) {
      console.error('Erro no login:', error);
      return res.status(500).json({ error: 'Erro interno no servidor' });
    }
  },

  /**
   * Retorna os dados do usuário autenticado no momento
   */
  async me(req, res) {
    try {
      const { id } = req.usuario;

      const result = await pool.query(
        `SELECT u.id, u.nome, u.email, u.role, u.docente_id, u.ativo, u.created_at,
                d.nome as docente_nome, d.siape as docente_siape, d.colegiado_id as docente_colegiado_id
         FROM usuario u
         LEFT JOIN docente d ON u.docente_id = d.id
         WHERE u.id = $1`,
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Usuário não encontrado' });
      }

      return res.json(result.rows[0]);
    } catch (error) {
      console.error('Erro ao consultar usuário atual:', error);
      return res.status(500).json({ error: 'Erro interno no servidor' });
    }
  }
};

export default authController;

