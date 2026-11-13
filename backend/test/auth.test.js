import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import pool, { initDatabase, closeDatabase } from '../src/db/index.js';
import bcrypt from 'bcryptjs';

describe('Autenticação de Usuários (Login e Sessão)', () => {
  let colegiadoId;
  let docenteId;
  let senhaPadrao = 'SenhaSegura123';
  let senhaHash;

  beforeAll(async () => {
    await initDatabase();
    senhaHash = await bcrypt.hash(senhaPadrao, 10);

    // Cria colegiado e docente base para testes
    const colRes = await pool.query(
      `INSERT INTO colegiado (nome) VALUES ($1) 
       ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome 
       RETURNING id;`,
      ['Colegiado de Teste Auth']
    );
    colegiadoId = colRes.rows[0].id;
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    // Limpeza de tabelas envolvidas
    await pool.query('DELETE FROM usuario;');
    await pool.query('DELETE FROM docente WHERE colegiado_id = $1;', [colegiadoId]);

    const docRes = await pool.query(
      `INSERT INTO docente (nome, siape, colegiado_id) VALUES ($1, $2, $3) RETURNING id;`,
      ['Prof. Visitante Auth', '9988771', colegiadoId]
    );
    docenteId = docRes.rows[0].id;

    // Cria um Admin de teste
    await pool.query(
      `INSERT INTO usuario (nome, email, senha_hash, role)
       VALUES ($1, $2, $3, 'ADMIN');`,
      ['Admin Teste', 'admin@teste.ufpb.br', senhaHash]
    );

    // Cria um Visitante (Docente) de teste
    await pool.query(
      `INSERT INTO usuario (nome, email, senha_hash, role, docente_id)
       VALUES ($1, $2, $3, 'VISITANTE', $4);`,
      ['Visitante Teste', 'visitante@teste.ufpb.br', senhaHash, docenteId]
    );
  });

  describe('POST /api/auth/login', () => {
    it('deve realizar login de ADMIN com sucesso e retornar token JWT e dados do usuário', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@teste.ufpb.br',
          senha: senhaPadrao
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('token');
      expect(response.body.usuario).toBeDefined();
      expect(response.body.usuario.email).toBe('admin@teste.ufpb.br');
      expect(response.body.usuario.role).toBe('ADMIN');
      expect(response.body.usuario).not.toHaveProperty('senha_hash');
    });

    it('deve realizar login de VISITANTE com sucesso retornando docente_id associado', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'visitante@teste.ufpb.br',
          senha: senhaPadrao
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('token');
      expect(response.body.usuario.role).toBe('VISITANTE');
      expect(response.body.usuario.docente_id).toBe(docenteId);
    });

    it('deve rejeitar login com senha incorreta (401)', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@teste.ufpb.br',
          senha: 'senhaErrada'
        });

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error');
    });

    it('deve rejeitar login de usuário inexistente (401)', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'naoexiste@teste.ufpb.br',
          senha: senhaPadrao
        });

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error');
    });

    it('deve retornar 400 se email ou senha não forem fornecidos', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@teste.ufpb.br' });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/auth/me', () => {
    it('deve retornar os dados do usuário autenticado a partir do token JWT', async () => {
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@teste.ufpb.br',
          senha: senhaPadrao
        });

      const token = loginRes.body.token;

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.email).toBe('admin@teste.ufpb.br');
      expect(meRes.body.role).toBe('ADMIN');
    });

    it('deve retornar 401 para requisição sem token', async () => {
      const response = await request(app).get('/api/auth/me');
      expect(response.status).toBe(401);
    });

    it('deve retornar 401 para token inválido ou corrompido', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer token_invalido_123');

      expect(response.status).toBe(401);
    });
  });
});

