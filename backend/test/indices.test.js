import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import pool, { initDatabase, closeDatabase } from '../src/db/index.js';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../src/middlewares/authMiddleware.js';

const adminToken = jwt.sign(
  { id: 1, nome: 'Admin Teste', email: 'admin@spd.local', role: 'ADMIN', docente_id: null },
  JWT_SECRET,
  { expiresIn: '1h' }
);

describe('Endpoints Analíticos e Relatórios (Etapa 2.3 - US3, US4, US5, US6)', () => {
  let colegiadoId;
  let colegiadoOutroId;
  let docAssiduoId;
  let docRiscoId;
  let docInfracaoId;

  beforeAll(async () => {
    await initDatabase();
  });

  it('deve estar conectado exclusivamente ao banco de dados spd_test', async () => {
    const res = await pool.query('SELECT current_database() AS db;');
    expect(res.rows[0].db).toBe('spd_test');
  });

  afterAll(async () => {
    await pool.query('DELETE FROM presenca;');
    await pool.query('DELETE FROM reuniao;');
    await pool.query('DELETE FROM docente;');
    await pool.query('DELETE FROM colegiado;');
    await closeDatabase();
  });

  beforeEach(async () => {
    await pool.query('DELETE FROM presenca;');
    await pool.query('DELETE FROM reuniao;');
    await pool.query('DELETE FROM docente;');
    await pool.query('DELETE FROM colegiado;');

    // Colegiados
    const c1 = await pool.query('INSERT INTO colegiado (nome) VALUES ($1) RETURNING id;', [
      'Colegiado de Engenharia de Software',
    ]);
    colegiadoId = c1.rows[0].id;

    const c2 = await pool.query('INSERT INTO colegiado (nome) VALUES ($1) RETURNING id;', [
      'Colegiado de Ciência da Computação',
    ]);
    colegiadoOutroId = c2.rows[0].id;

    // Docentes
    const d1 = await request(app).post('/api/docentes').send({
      nome: 'Prof. Assíduo Silva',
      siape: '1001',
      colegiado_id: colegiadoId,
    });
    docAssiduoId = d1.body.id;

    const d2 = await request(app).post('/api/docentes').send({
      nome: 'Prof. Risco Santos',
      siape: '1002',
      colegiado_id: colegiadoId,
    });
    docRiscoId = d2.body.id;

    const d3 = await request(app).post('/api/docentes').send({
      nome: 'Prof. Infrator Oliveira',
      siape: '1003',
      colegiado_id: colegiadoOutroId,
    });
    docInfracaoId = d3.body.id;

    // Criação de 3 reuniões em datas distintas
    // R1: 2026-03-10
    const r1 = await request(app)
      .post('/api/reunioes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        data: '2026-03-10',
        horario: '10:00',
        numero: 1,
        tipo: 'ORDINARIA',
        colegiado_id: colegiadoId,
      });
    await request(app)
      .post(`/api/reunioes/${r1.body.id}/presencas`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        presencas: [
          { docente_id: docAssiduoId, status: 'PRESENTE' },
          { docente_id: docRiscoId, status: 'FALTA' },
        ],
      });

    // R2: 2026-04-10
    const r2 = await request(app)
      .post('/api/reunioes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        data: '2026-04-10',
        horario: '10:00',
        numero: 2,
        tipo: 'ORDINARIA',
        colegiado_id: colegiadoId,
      });
    await request(app)
      .post(`/api/reunioes/${r2.body.id}/presencas`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        presencas: [
          { docente_id: docAssiduoId, status: 'PRESENTE' },
          { docente_id: docRiscoId, status: 'FALTA' }, // docRiscoId atinge 2 faltas consecutivas (Risco US4)
        ],
      });

    // R3 (No outro colegiado): 3 reuniões para o docInfracaoId faltar consecutivamente
    for (let i = 1; i <= 3; i++) {
      const r = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: `2026-05-0${i}`,
          horario: '14:00',
          numero: i,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoOutroId,
        });
      await request(app)
        .post(`/api/reunioes/${r.body.id}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          presencas: [{ docente_id: docInfracaoId, status: 'FALTA' }],
        });
    }
  });

  describe('GET /api/indices - Consulta Consolidada dos Índices', () => {
    it('deve listar os índices consolidados de todos os docentes', async () => {
      const response = await request(app)
        .get('/api/indices')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(3);

      const assiduo = response.body.find((d) => d.docente_id === docAssiduoId);
      expect(assiduo).toBeDefined();
      expect(assiduo.nome).toBe('Prof. Assíduo Silva');
      expect(assiduo.colegiado_nome).toBe('Colegiado de Engenharia de Software');
      expect(assiduo.total_reunioes_convocadas).toBe(2);
      expect(assiduo.total_presencas).toBe(2);
      expect(Number(assiduo.taxa_assiduidade_geral)).toBe(100.0);
      expect(assiduo.em_situacao_risco).toBe(false);
    });

    it('deve permitir filtrar índices consolidados por colegiado_id', async () => {
      const response = await request(app)
        .get(`/api/indices?colegiado_id=${colegiadoOutroId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.length).toBe(1);
      expect(response.body[0].docente_id).toBe(docInfracaoId);
      expect(response.body[0].atingiu_tres_faltas_historico).toBe(true);
    });

    it('deve permitir filtrar índices por período (data_inicio e data_fim em ISO ou DD/MM/AAAA)', async () => {
      const response = await request(app)
        .get('/api/indices?data_inicio=01/03/2026&data_fim=31/03/2026')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.length).toBe(2);

      const risco = response.body.find((d) => d.docente_id === docRiscoId);
      expect(risco).toBeDefined();
      expect(risco.total_convocacoes).toBe(1);
      expect(risco.total_faltas).toBe(1);
      expect(risco.faltas_consecutivas).toBe(1);
      expect(risco.em_situacao_risco).toBe(false);
    });
  });

  describe('GET /api/indices/risco - Filtro de Docentes em Risco (US4)', () => {
    it('deve retornar apenas docentes com 2 ou mais faltas consecutivas', async () => {
      const response = await request(app)
        .get('/api/indices/risco')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);

      // Deve incluir docRiscoId (2 faltas consecutivas) e docInfracaoId (3 faltas consecutivas)
      const ids = response.body.map((d) => d.docente_id);
      expect(ids).toContain(docRiscoId);
      expect(ids).toContain(docInfracaoId);
      expect(ids).not.toContain(docAssiduoId);

      const riscoDoc = response.body.find((d) => d.docente_id === docRiscoId);
      expect(riscoDoc.faltas_consecutivas_atuais).toBe(2);
      expect(riscoDoc.alerta).toMatch(/risco/i);
    });

    it('deve permitir filtrar docentes em risco por colegiado_id', async () => {
      const response = await request(app)
        .get(`/api/indices/risco?colegiado_id=${colegiadoId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.length).toBe(1);
      expect(response.body[0].docente_id).toBe(docRiscoId);
    });
  });

  describe('GET /api/relatorios/periodo - Consulta Analítica por Período (US3, US6)', () => {
    it('deve retornar relatório com total de faltas e taxa de assiduidade no período especificado', async () => {
      // Período que engloba março e abril de 2026
      const response = await request(app)
        .get('/api/relatorios/periodo?data_inicio=2026-03-01&data_fim=2026-04-30')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);

      const assiduoPeriodo = response.body.find((d) => d.docente_id === docAssiduoId);
      expect(assiduoPeriodo).toBeDefined();
      expect(assiduoPeriodo.total_reunioes_periodo).toBe(2);
      expect(assiduoPeriodo.total_presencas_periodo).toBe(2);
      expect(assiduoPeriodo.total_faltas_periodo).toBe(0);
      expect(Number(assiduoPeriodo.taxa_assiduidade_periodo)).toBe(100.0);

      const riscoPeriodo = response.body.find((d) => d.docente_id === docRiscoId);
      expect(riscoPeriodo).toBeDefined();
      expect(riscoPeriodo.total_reunioes_periodo).toBe(2);
      expect(riscoPeriodo.total_presencas_periodo).toBe(0);
      expect(riscoPeriodo.total_faltas_periodo).toBe(2);
      expect(Number(riscoPeriodo.taxa_assiduidade_periodo)).toBe(0.0);
    });

    it('deve filtrar corretamente período estrito (ex: apenas março)', async () => {
      const response = await request(app)
        .get('/api/relatorios/periodo?data_inicio=2026-03-01&data_fim=2026-03-31')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      const riscoPeriodo = response.body.find((d) => d.docente_id === docRiscoId);
      expect(riscoPeriodo.total_reunioes_periodo).toBe(1);
      expect(riscoPeriodo.total_faltas_periodo).toBe(1);
    });

    it('deve falhar com 400 se data_inicio ou data_fim não forem informadas', async () => {
      const semFim = await request(app)
        .get('/api/relatorios/periodo?data_inicio=2026-01-01')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(semFim.status).toBe(400);
      expect(semFim.body).toHaveProperty('error');

      const semInicio = await request(app)
        .get('/api/relatorios/periodo?data_fim=2026-12-31')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(semInicio.status).toBe(400);
    });

    it('deve falhar com 400 se data_inicio for maior que data_fim', async () => {
      const invertido = await request(app)
        .get('/api/relatorios/periodo?data_inicio=2026-12-31&data_fim=2026-01-01')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(invertido.status).toBe(400);
      expect(invertido.body.error).toMatch(/data/i);
    });
  });
});
