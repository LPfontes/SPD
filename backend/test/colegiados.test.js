import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import pool, { initDatabase, closeDatabase } from '../src/db/index.js';

describe('Gestão de Colegiados (/api/colegiados) - Controle de Normalização e CRUD', () => {
  beforeAll(async () => {
    await initDatabase();
  });

  const limparBanco = async () => {
    await pool.query('DELETE FROM presenca;');
    await pool.query('DELETE FROM reuniao;');
    await pool.query('DELETE FROM docente;');
    await pool.query('DELETE FROM colegiado;');
  };

  beforeEach(async () => {
    await limparBanco();
  });

  afterEach(async () => {
    await limparBanco();
  });

  afterAll(async () => {
    await limparBanco();
    await closeDatabase();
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
    it('deve listar todos os colegiados para alimentar o campo seletor e exclui-los ao final', async () => {
      const colB = await request(app).post('/api/colegiados').send({ nome: 'Colegiado B' });
      const colA = await request(app).post('/api/colegiados').send({ nome: 'Colegiado A' });

      const response = await request(app).get('/api/colegiados');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(2);

      // Deve estar ordenado alfabeticamente para o dropdown/seletor
      expect(response.body[0].nome).toBe('Colegiado A');
      expect(response.body[1].nome).toBe('Colegiado B');

      // Exclui os colegiados criados garantindo que não permaneçam no banco
      const delA = await request(app).delete(`/api/colegiados/${colA.body.id}`);
      expect(delA.status).toBe(200);

      const delB = await request(app).delete(`/api/colegiados/${colB.body.id}`);
      expect(delB.status).toBe(200);

      const posDelete = await request(app).get('/api/colegiados');
      expect(posDelete.body.length).toBe(0);
    });
  });

  describe('PUT /api/colegiados/:id', () => {
    it('deve atualizar o nome de um colegiado com sucesso', async () => {
      const col = await request(app).post('/api/colegiados').send({ nome: 'Colegiado Original' });

      const updateRes = await request(app)
        .put(`/api/colegiados/${col.body.id}`)
        .send({ nome: 'Colegiado Atualizado' });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.nome).toBe('Colegiado Atualizado');
    });

    it('deve retornar 404 ao atualizar colegiado inexistente', async () => {
      const response = await request(app)
        .put('/api/colegiados/999999')
        .send({ nome: 'Colegiado Fantasma' });

      expect(response.status).toBe(404);
    });
  });

  describe('DELETE /api/colegiados/:id', () => {
    it('deve excluir Colegiado A e Colegiado B do banco de dados', async () => {
      const colA = await request(app).post('/api/colegiados').send({ nome: 'Colegiado A' });
      const colB = await request(app).post('/api/colegiados').send({ nome: 'Colegiado B' });

      // Exclui Colegiado A
      const delA = await request(app).delete(`/api/colegiados/${colA.body.id}`);
      expect(delA.status).toBe(200);
      expect(delA.body).toHaveProperty('message');

      // Exclui Colegiado B
      const delB = await request(app).delete(`/api/colegiados/${colB.body.id}`);
      expect(delB.status).toBe(200);
      expect(delB.body).toHaveProperty('message');

      // Valida que foram removidos do banco
      const check = await pool.query('SELECT * FROM colegiado WHERE id IN ($1, $2)', [colA.body.id, colB.body.id]);
      expect(check.rows.length).toBe(0);
    });

    it('deve retornar 404 ao tentar excluir colegiado inexistente', async () => {
      const response = await request(app).delete('/api/colegiados/999999');
      expect(response.status).toBe(404);
    });

    it('deve retornar 400 ao tentar excluir com ID inválido', async () => {
      const response = await request(app).delete('/api/colegiados/nao-numerico');
      expect(response.status).toBe(400);
    });
  });
});
