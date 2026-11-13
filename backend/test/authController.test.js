import { describe, it, expect, vi, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import authController from '../src/controllers/authController.js';
import pool from '../src/db/index.js';
import { JWT_SECRET } from '../src/middlewares/authMiddleware.js';

vi.mock('../src/db/index.js', () => ({
  default: {
    query: vi.fn(),
  },
}));

describe('authController (Testes Unitários)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('login', () => {
    it('deve retornar 400 se email ou senha não forem fornecidos', async () => {
      const req = { body: { email: 'teste@ufpb.br' } };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await authController.login(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.any(String) }));
    });

    it('deve autenticar um usuário com sucesso e retornar token JWT', async () => {
      const senhaPlana = 'MinhaSenha123';
      const hash = await bcrypt.hash(senhaPlana, 10);

      pool.query.mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            nome: 'Prof. Carlos',
            email: 'carlos@ufpb.br',
            senha_hash: hash,
            role: 'VISITANTE',
            docente_id: 3,
            ativo: true,
          },
        ],
      });

      const req = {
        body: {
          email: 'carlos@ufpb.br',
          senha: senhaPlana,
        },
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      };

      await authController.login(req, res);

      expect(res.json).toHaveBeenCalled();
      const responseData = res.json.mock.calls[0][0];
      expect(responseData).toHaveProperty('token');
      expect(responseData.usuario).toEqual({
        id: 10,
        nome: 'Prof. Carlos',
        email: 'carlos@ufpb.br',
        siape: null,
        role: 'VISITANTE',
        docente_id: 3,
      });

      // Valida se o token foi assinado corretamente
      const decoded = jwt.verify(responseData.token, JWT_SECRET);
      expect(decoded.id).toBe(10);
      expect(decoded.role).toBe('VISITANTE');
      expect(decoded.docente_id).toBe(3);
    });

    it('deve retornar 401 se a senha for incorreta', async () => {
      const hash = await bcrypt.hash('SenhaCorreta', 10);

      pool.query.mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            nome: 'Prof. Carlos',
            email: 'carlos@ufpb.br',
            senha_hash: hash,
            role: 'VISITANTE',
            docente_id: 3,
            ativo: true,
          },
        ],
      });

      const req = {
        body: {
          email: 'carlos@ufpb.br',
          senha: 'SenhaIncorretaErrada',
        },
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      };

      await authController.login(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Credenciais inválidas' }));
    });
  });

  describe('me', () => {
    it('deve retornar os dados do usuário autenticado no momento', async () => {
      pool.query.mockResolvedValueOnce({
        rows: [
          {
            id: 5,
            nome: 'Admin Master',
            email: 'admin@spd.local',
            role: 'ADMIN',
            docente_id: null,
            ativo: true,
          },
        ],
      });

      const req = { usuario: { id: 5 } };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      };

      await authController.me(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 5,
          email: 'admin@spd.local',
          role: 'ADMIN',
        })
      );
    });
  });
});

