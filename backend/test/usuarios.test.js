import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import pool, { initDatabase, closeDatabase } from '../src/db/index.js';
import bcrypt from 'bcryptjs';

describe('Gestão de Usuários pelo Administrador', () => {
  let colegiadoId;
  let docenteId;
  let adminToken;
  let visitanteToken;

  beforeAll(async () => {
    await initDatabase();
    const colRes = await pool.query(
      `INSERT INTO colegiado (nome) VALUES ($1) 
       ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome 
       RETURNING id;`,
      ['Colegiado de Usuários Test']
    );
    colegiadoId = colRes.rows[0].id;
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    await pool.query('DELETE FROM usuario;');
    await pool.query('DELETE FROM docente WHERE colegiado_id = $1;', [colegiadoId]);

    const docRes = await pool.query(
      `INSERT INTO docente (nome, siape, colegiado_id) VALUES ($1, $2, $3) RETURNING id;`,
      ['Prof. Maria Silva', '7788990', colegiadoId]
    );
    docenteId = docRes.rows[0].id;

    const hash = await bcrypt.hash('Senha123', 10);

    const adminRes = await pool.query(
      `INSERT INTO usuario (nome, email, senha_hash, role)
       VALUES ($1, $2, $3, 'ADMIN') RETURNING id;`,
      ['Admin Chefe', 'admin.chefe@ufpb.br', hash]
    );

    const visitanteRes = await pool.query(
      `INSERT INTO usuario (nome, email, senha_hash, role, docente_id)
       VALUES ($1, $2, $3, 'VISITANTE', $4) RETURNING id;`,
      ['Docente Maria', 'maria@ufpb.br', hash, docenteId]
    );

    // Obtém tokens para os testes
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin.chefe@ufpb.br', senha: 'Senha123' });
    adminToken = loginAdmin.body.token;

    const loginVisitante = await request(app)
      .post('/api/auth/login')
      .send({ email: 'maria@ufpb.br', senha: 'Senha123' });
    visitanteToken = loginVisitante.body.token;
  });

  describe('POST /api/usuarios - Criação de Login para Docente Visitante', () => {
    it('admin deve criar um login de perfil VISITANTE vinculado a um docente', async () => {
      // Cria outro docente sem usuário
      const doc2 = await pool.query(
        `INSERT INTO docente (nome, siape, colegiado_id) VALUES ($1, $2, $3) RETURNING id;`,
        ['Prof. João Santos', '1122334', colegiadoId]
      );
      const novoDocenteId = doc2.rows[0].id;

      const novoUsuario = {
        nome: 'Prof. João Santos',
        email: 'joao.santos@ufpb.br',
        senha: 'SenhaProvisoria123',
        role: 'VISITANTE',
        docente_id: novoDocenteId
      };

      const res = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(novoUsuario);

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.email).toBe('joao.santos@ufpb.br');
      expect(res.body.role).toBe('VISITANTE');
      expect(res.body.docente_id).toBe(novoDocenteId);
      expect(res.body).not.toHaveProperty('senha_hash');

      // Verifica se o docente consegue logar com a nova senha
      const loginTest = await request(app)
        .post('/api/auth/login')
        .send({ email: 'joao.santos@ufpb.br', senha: 'SenhaProvisoria123' });
      expect(loginTest.status).toBe(200);
    });

    it('deve rejeitar criação de VISITANTE sem docente_id (400)', async () => {
      const usuarioInvalido = {
        nome: 'Visitante Sem Docente',
        email: 'sem.docente@ufpb.br',
        senha: 'Senha123',
        role: 'VISITANTE'
      };

      const res = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(usuarioInvalido);

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/docente_id.*obrigat[oó]rio/i);
    });

    it('deve rejeitar email duplicado (409 ou 400)', async () => {
      const emailDuplicado = {
        nome: 'Outro Admin',
        email: 'admin.chefe@ufpb.br',
        senha: 'OutraSenha123',
        role: 'ADMIN'
      };

      const res = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(emailDuplicado);

      expect([400, 409]).toContain(res.status);
    });

    it('visitante deve receber 403 Forbidden ao tentar cadastrar novos usuários', async () => {
      const res = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${visitanteToken}`)
        .send({
          nome: 'Invasor',
          email: 'invasor@ufpb.br',
          senha: 'Senha123',
          role: 'ADMIN'
        });

      expect(res.status).toBe(403);
    });

    it('requisições não autenticadas devem receber 401 Unauthorized', async () => {
      const res = await request(app)
        .post('/api/usuarios')
        .send({
          nome: 'Sem Token',
          email: 'anonimo@ufpb.br',
          senha: 'Senha123',
          role: 'ADMIN'
        });

      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/usuarios - Listagem de Usuários', () => {
    it('admin pode listar todos os usuários com seus respectivos papéis e vínculos', async () => {
      const res = await request(app)
        .get('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(2);
      expect(res.body[0]).not.toHaveProperty('senha_hash');
    });

    it('visitante recebe 403 Forbidden ao tentar listar usuários', async () => {
      const res = await request(app)
        .get('/api/usuarios')
        .set('Authorization', `Bearer ${visitanteToken}`);

      expect(res.status).toBe(403);
    });
  });
});

