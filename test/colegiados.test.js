import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import pool, { initDatabase, closeDatabase } from '../src/db/index.js';

describe('Gestão de Colegiados (/api/colegiados) - Controle de Normalização', () => {
  beforeAll(async () => {
    await initDatabase();
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    await pool.query('DELETE FROM presenca;');
    await pool.query('DELETE FROM reuniao;');
    await pool.query('DELETE FROM docente;');
    await pool.query('DELETE FROM colegiado;');
  });

  describe('POST /api/colegiados', () => {
    it('deve criar um novo colegiado normalizado com sucesso (status 201)', async () => {
      const response = await request(app)
        .post('/api/colegiados')
        .send({ nome: 'Colegiado de Sistemas de Informação' });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.nome).toBe('Colegiado de Sistemas de Informação');

      const dbRes = await pool.query('SELECT * FROM colegiado WHERE id = $1', [response.body.id]);
      expect(dbRes.rows.length).toBe(1);
    });

    it('deve remover espaços extras (trim) ao cadastrar o colegiado', async () => {
      const response = await request(app)
        .post('/api/colegiados')
        .send({ nome: '   Colegiado de Redes de Computadores   ' });

      expect(response.status).toBe(201);
      expect(response.body.nome).toBe('Colegiado de Redes de Computadores');
    });

    it('deve rejeitar cadastro sem nome com status 400', async () => {
      const response = await request(app)
        .post('/api/colegiados')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    it('deve rejeitar cadastro com nome vazio com status 400', async () => {
      const response = await request(app)
        .post('/api/colegiados')
        .send({ nome: '    ' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    it('deve retornar 409 ao tentar cadastrar colegiado com nome já existente (case insensitive)', async () => {
      await request(app)
        .post('/api/colegiados')
        .send({ nome: 'Colegiado de Engenharia Elétrica' });

      const duplicado = await request(app)
        .post('/api/colegiados')
        .send({ nome: 'colegiado de engenharia elétrica' });

      expect(duplicado.status).toBe(409);
      expect(duplicado.body.error).toMatch(/colegiado/i);
    });
  });

  describe('GET /api/colegiados', () => {
    it('deve listar todos os colegiados para alimentar o campo seletor', async () => {
      await request(app).post('/api/colegiados').send({ nome: 'Colegiado B' });
      await request(app).post('/api/colegiados').send({ nome: 'Colegiado A' });

      const response = await request(app).get('/api/colegiados');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(2);

      // Deve estar ordenado alfabeticamente para o dropdown/seletor
      expect(response.body[0].nome).toBe('Colegiado A');
      expect(response.body[1].nome).toBe('Colegiado B');
    });
  });
});
