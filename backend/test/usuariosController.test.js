import { describe, it, expect, vi, beforeEach } from 'vitest';
import usuariosController from '../src/controllers/usuariosController.js';
import pool from '../src/db/index.js';

vi.mock('../src/db/index.js', () => ({
  default: {
    query: vi.fn(),
  },
}));

describe('usuariosController (Testes Unitários)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('create', () => {
    it('deve exigir docente_id quando o papel for VISITANTE', async () => {
      const req = {
        body: {
          nome: 'Prof. Teste',
          email: 'teste@ufpb.br',
          senha: '123',
          role: 'VISITANTE',
        },
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      };

      await usuariosController.create(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringMatching(/docente_id/i) }));
    });

    it('deve cadastrar um novo usuário visitante vinculado ao docente', async () => {
      // 1ª query: docenteExiste
      pool.query.mockResolvedValueOnce({ rows: [{ id: 4, nome: 'Prof. Ana' }] });
      // 2ª query: emailExiste
      pool.query.mockResolvedValueOnce({ rows: [] });
      // 3ª query: INSERT INTO usuario
      pool.query.mockResolvedValueOnce({
        rows: [
          {
            id: 20,
            nome: 'Prof. Ana',
            email: 'ana@ufpb.br',
            role: 'VISITANTE',
            docente_id: 4,
            ativo: true,
          },
        ],
      });

      const req = {
        body: {
          nome: 'Prof. Ana',
          email: 'ana@ufpb.br',
          senha: 'SenhaSegura123',
          role: 'VISITANTE',
          docente_id: 4,
        },
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      };

      await usuariosController.create(req, res);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 20,
          email: 'ana@ufpb.br',
          role: 'VISITANTE',
          docente_id: 4,
        })
      );
    });

    it('deve retornar 409 se o email já estiver cadastrado', async () => {
      // 1ª query: docenteExiste
      pool.query.mockResolvedValueOnce({ rows: [{ id: 4 }] });
      // 2ª query: emailExiste (retorna um usuário)
      pool.query.mockResolvedValueOnce({ rows: [{ id: 1, email: 'duplicado@ufpb.br' }] });

      const req = {
        body: {
          nome: 'Docente X',
          email: 'duplicado@ufpb.br',
          senha: '123',
          role: 'VISITANTE',
          docente_id: 4,
        },
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      };

      await usuariosController.create(req, res);

      expect(res.status).toHaveBeenCalledWith(409);
    });
  });

  describe('list', () => {
    it('deve listar usuários com sucesso', async () => {
      pool.query.mockResolvedValueOnce({
        rows: [
          { id: 1, nome: 'Admin', role: 'ADMIN' },
          { id: 2, nome: 'Docente Ana', role: 'VISITANTE', docente_id: 4 },
        ],
      });

      const req = {};
      const res = { json: vi.fn() };

      await usuariosController.list(req, res);

      expect(res.json).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ role: 'ADMIN' })]));
    });
  });
});

