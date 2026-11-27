import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../db/index.js';
import { JWT_SECRET } from '../middlewares/authMiddleware.js';

export const authController = {
  /**
   * Realiza login no sistema (Admin ou Visitante) via E-mail ou SIAPE
   */
  async login(req, res) {
    try {
      const { email, login, siape, senha } = req.body;
      const identificador = (email || login || siape || '').toString().trim().toLowerCase();

      if (!identificador || !senha) {
        return res.status(400).json({ error: 'E-mail/SIAPE e senha são obrigatórios' });
      }

      const adminEmailConfig = (process.env.ADMIN_EMAIL || 'admin@spd.local').trim().toLowerCase();
      const adminUserConfig = (process.env.ADMIN_USER || 'admin').trim().toLowerCase();
      const identBusca =
        identificador === adminUserConfig || identificador === 'admin'
          ? adminEmailConfig
          : identificador;

      const result = await pool.query(
        `SELECT u.id, u.nome, u.email, u.senha_hash, u.role, u.docente_id, u.ativo,
                d.siape AS docente_siape
         FROM usuario u
         LEFT JOIN docente d ON u.docente_id = d.id
         WHERE LOWER(u.email) = $1 OR LOWER(d.siape) = $1 OR LOWER(SPLIT_PART(u.email, '@', 1)) = $2
         LIMIT 1`,
        [identBusca, identificador]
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
        docente_id: usuario.docente_id,
        siape: usuario.docente_siape || null
      };

      const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });

      if (usuario.role === 'VISITANTE') {
        try {
          await Promise.resolve(
            pool.query(
              `INSERT INTO visitante_atividade (usuario_id, docente_id, tipo, descricao)
               VALUES ($1, $2, 'LOGIN', 'Acesso ao sistema (Login)')`,
              [usuario.id, usuario.docente_id]
            )
          ).catch(() => {});
        } catch (_) {
          // Ignora falha de log de acesso para não bloquear o login
        }
      }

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
        // Caso o token venha do Gateway SSO e o ID não coincida exatamente, busca por email ou SIAPE ou retorna o payload SSO
        const emailSso = (req.usuario.email || '').toLowerCase();
        const siapeSso = (req.usuario.siape || req.usuario.usuario || '').toLowerCase();
        if (emailSso || siapeSso) {
          const byIdent = await pool.query(
            `SELECT u.id, u.nome, u.email, u.role, u.docente_id, u.ativo, u.created_at,
                    d.nome as docente_nome, d.siape as docente_siape, d.colegiado_id as docente_colegiado_id
             FROM usuario u
             LEFT JOIN docente d ON u.docente_id = d.id
             WHERE LOWER(u.email) = $1 OR LOWER(d.siape) = $2
             LIMIT 1`,
            [emailSso, siapeSso]
          );
          if (byIdent.rows.length > 0) {
            return res.json(byIdent.rows[0]);
          }
        }

        if (req.usuario.iss === 'ufpb-gateway-sso') {
          return res.json({
            id: req.usuario.id || 1,
            nome: req.usuario.nome || 'Usuário SSO',
            email: req.usuario.email || 'sso@ufpb.br',
            role: req.usuario.role === 'ADMIN' || req.usuario.perfil === 'admin' ? 'ADMIN' : 'VISITANTE',
            docente_id: req.usuario.docente_id || null,
            ativo: true
          });
        }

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

