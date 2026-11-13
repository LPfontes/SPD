import { describe, it, expect, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import { autenticar, autorizar, JWT_SECRET } from '../src/middlewares/authMiddleware.js';

describe('Middleware de Autenticação e Autorização (RBAC)', () => {
  it('deve permitir acesso e anexar req.usuario se o token Bearer for válido', () => {
    const payload = { id: 1, nome: 'Admin Master', role: 'ADMIN', email: 'admin@ufpb.br' };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });

    const req = {
      headers: {
        authorization: `Bearer ${token}`
      }
    };
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn()
    };
    const next = vi.fn();

    autenticar(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.usuario).toBeDefined();
    expect(req.usuario.id).toBe(1);
    expect(req.usuario.role).toBe('ADMIN');
  });

  it('deve retornar 401 se nenhum token for informado no header', () => {
    const req = { headers: {} };
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn()
    };
    const next = vi.fn();

    autenticar(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.any(String) }));
  });

  it('deve retornar 401 se o token for inválido', () => {
    const req = {
      headers: {
        authorization: 'Bearer token_invalido_xyz'
      }
    };
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn()
    };
    const next = vi.fn();

    autenticar(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  describe('autorizar(roles)', () => {
    it('deve permitir a continuação se o papel do usuário constar na lista permitida', () => {
      const middleware = autorizar(['ADMIN']);
      const req = { usuario: { id: 1, role: 'ADMIN' } };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
      const next = vi.fn();

      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
    });

    it('deve retornar 403 Forbidden se o usuário não possuir o papel exigido', () => {
      const middleware = autorizar(['ADMIN']);
      const req = { usuario: { id: 2, role: 'VISITANTE', docente_id: 5 } };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
      const next = vi.fn();

      middleware(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.any(String) }));
    });
  });
});

