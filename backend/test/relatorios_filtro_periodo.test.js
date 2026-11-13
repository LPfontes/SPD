import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app from '../src/app.js';
import pool, { initDatabase, closeDatabase } from '../src/db/index.js';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../src/middlewares/authMiddleware.js';
import { normalizarDataParaIso, aplicarMascaraData } from '../../frontend/js/config.js';
import { initRelatorios, carregarRelatorios } from '../../frontend/js/relatorios.js';

const adminToken = jwt.sign(
  { id: 1, nome: 'Admin Teste', email: 'admin@spd.local', role: 'ADMIN', docente_id: null },
  JWT_SECRET,
  { expiresIn: '1h' }
);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const htmlPath = path.resolve(__dirname, '../../frontend/index.html');
const relatoriosJsPath = path.resolve(__dirname, '../../frontend/js/relatorios.js');

describe('Filtro de Período de Relatórios (Modelo DD/MM/AAAA e Aplicação na Tabela)', () => {
  describe('1. Estrutura HTML e Formatação DD/MM/AAAA no Frontend', () => {
    const htmlContent = fs.readFileSync(htmlPath, 'utf-8');
    const relatoriosJsContent = fs.readFileSync(relatoriosJsPath, 'utf-8');

    it('deve definir filtroDataInicio e filtroDataFim com formato DD/MM/AAAA no index.html', () => {
      expect(htmlContent).toMatch(/<input[^>]*id="filtroDataInicio"[^>]*value="01\/01\/2026"[^>]*>/);
      expect(htmlContent).toMatch(/<input[^>]*id="filtroDataFim"[^>]*value="31\/12\/2026"[^>]*>/);
      expect(htmlContent).toMatch(/<input[^>]*id="filtroDataInicio"[^>]*placeholder="DD\/MM\/AAAA"[^>]*>/);
      expect(htmlContent).toMatch(/<input[^>]*id="filtroDataFim"[^>]*placeholder="DD\/MM\/AAAA"[^>]*>/);
    });

    it('deve aplicar máscara DD/MM/AAAA ao digitar números nos campos de data', () => {
      let listener = null;
      const fakeInput = {
        value: '',
        addEventListener: (evt, fn) => {
          if (evt === 'input') listener = fn;
        },
      };

      aplicarMascaraData(fakeInput);
      expect(listener).toBeTypeOf('function');

      const event = { target: { value: '15042026' } };
      listener(event);
      expect(event.target.value).toBe('15/04/2026');

      const eventParcial = { target: { value: '1504' } };
      listener(eventParcial);
      expect(eventParcial.target.value).toBe('15/04');
    });

    it('deve normalizar datas DD/MM/AAAA para YYYY-MM-DD em relatorios.js', () => {
      expect(normalizarDataParaIso('01/01/2026')).toBe('2026-01-01');
      expect(normalizarDataParaIso('31/12/2026')).toBe('2026-12-31');
      expect(relatoriosJsContent).toContain('normalizarDataParaIso(inputInicio.value)');
      expect(relatoriosJsContent).toContain('normalizarDataParaIso(inputFim.value)');
      expect(relatoriosJsContent).toContain('aplicarMascaraData(inputInicio)');
      expect(relatoriosJsContent).toContain('aplicarMascaraData(inputFim)');
    });

    it('deve buscar na API com data_inicio e data_fim normalizados e atualizar a tabela DOM quando carregarRelatorios(true) for chamado', async () => {
      const elements = {
        tbodyRelatorioIndices: { innerHTML: '' },
        filtroDataInicio: { value: '01/03/2026', addEventListener: vi.fn() },
        filtroDataFim: { value: '31/03/2026', addEventListener: vi.fn() },
        btnFiltrarRelatorio: { addEventListener: vi.fn() },
      };

      vi.stubGlobal('document', {
        getElementById: (id) => elements[id] || null,
      });

      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            docente_id: 10,
            docente_nome: 'Prof. Teste Filtro',
            docente_siape: '987654',
            colegiado_nome: 'Colegiado Teste',
            total_convocacoes: 2,
            total_presencas: 1,
            total_faltas: 1,
            faltas_consecutivas: 1,
            taxa_presenca: 50.0,
            em_situacao_risco: false,
          },
        ],
      });
      vi.stubGlobal('fetch', fetchMock);

      initRelatorios();
      expect(elements.filtroDataInicio.addEventListener).toHaveBeenCalledWith('input', expect.any(Function));
      expect(elements.filtroDataFim.addEventListener).toHaveBeenCalledWith('input', expect.any(Function));

      await carregarRelatorios(true);

      expect(fetchMock).toHaveBeenCalledWith(
        '/api/indices?data_inicio=2026-03-01&data_fim=2026-03-31',
        expect.any(Object)
      );
      expect(elements.tbodyRelatorioIndices.innerHTML).toContain('Prof. Teste Filtro');
      expect(elements.tbodyRelatorioIndices.innerHTML).toContain('987654');
      expect(elements.tbodyRelatorioIndices.innerHTML).toContain('50.0%');
      expect(elements.tbodyRelatorioIndices.innerHTML).toContain('Atenção');

      vi.unstubAllGlobals();
    });
  });

  describe('2. Integração Backend: Aplicação do Filtro de Tempo em GET /api/indices', () => {
    let colegiadoId;
    let doc1Id;
    let doc2Id;

    beforeAll(async () => {
      await initDatabase();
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

      const col = await pool.query(
        `INSERT INTO colegiado (nome) VALUES ('Colegiado Filtro Tempo') RETURNING id`
      );
      colegiadoId = col.rows[0].id;

      const d1 = await request(app).post('/api/docentes').send({
        nome: 'Docente Semestre 1',
        siape: '2001',
        colegiado_id: colegiadoId,
      });
      doc1Id = d1.body.id;

      const d2 = await request(app).post('/api/docentes').send({
        nome: 'Docente Semestre 2',
        siape: '2002',
        colegiado_id: colegiadoId,
      });
      doc2Id = d2.body.id;

      // Reunião 1 em Fevereiro (05/02/2026) -> doc1 PRESENTE, doc2 FALTA
      const r1 = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-02-05',
          horario: '09:00',
          numero: 1,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });
      await request(app)
        .post(`/api/reunioes/${r1.body.id}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          presencas: [
            { docente_id: doc1Id, status: 'PRESENTE' },
            { docente_id: doc2Id, status: 'FALTA' },
          ],
        });

      // Reunião 2 em Agosto (10/08/2026) -> doc1 FALTA, doc2 FALTA
      const r2 = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-08-10',
          horario: '09:00',
          numero: 2,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });
      await request(app)
        .post(`/api/reunioes/${r2.body.id}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          presencas: [
            { docente_id: doc1Id, status: 'FALTA' },
            { docente_id: doc2Id, status: 'FALTA' },
          ],
        });

      // Reunião 3 em Setembro (15/09/2026) -> doc1 FALTA, doc2 PRESENTE
      const r3 = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-09-15',
          horario: '09:00',
          numero: 3,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });
      await request(app)
        .post(`/api/reunioes/${r3.body.id}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          presencas: [
            { docente_id: doc1Id, status: 'FALTA' },
            { docente_id: doc2Id, status: 'PRESENTE' },
          ],
        });
    });

    it('deve calcular métricas apenas do 1º semestre quando filtrado por 01/01/2026 a 30/06/2026', async () => {
      const res = await request(app)
        .get('/api/indices?data_inicio=01/01/2026&data_fim=30/06/2026')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);

      const d1 = res.body.find((d) => d.docente_id === doc1Id);
      expect(d1.total_convocacoes).toBe(1);
      expect(d1.total_presencas).toBe(1);
      expect(d1.total_faltas).toBe(0);
      expect(d1.faltas_consecutivas).toBe(0);
      expect(Number(d1.taxa_presenca)).toBe(100);
      expect(d1.em_situacao_risco).toBe(false);

      const d2 = res.body.find((d) => d.docente_id === doc2Id);
      expect(d2.total_convocacoes).toBe(1);
      expect(d2.total_presencas).toBe(0);
      expect(d2.total_faltas).toBe(1);
      expect(d2.faltas_consecutivas).toBe(1);
      expect(Number(d2.taxa_presenca)).toBe(0);
      expect(d2.em_situacao_risco).toBe(false);
    });

    it('deve calcular métricas e risco apenas do 2º semestre quando filtrado por 01/07/2026 a 31/12/2026', async () => {
      const res = await request(app)
        .get('/api/indices?data_inicio=2026-07-01&data_fim=2026-12-31')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);

      // No 2º semestre, doc1 faltou nas 2 reuniões (Agosto e Setembro) -> 2 faltas consecutivas (em risco)
      const d1 = res.body.find((d) => d.docente_id === doc1Id);
      expect(d1.total_convocacoes).toBe(2);
      expect(d1.total_presencas).toBe(0);
      expect(d1.total_faltas).toBe(2);
      expect(d1.faltas_consecutivas).toBe(2);
      expect(Number(d1.taxa_presenca)).toBe(0);
      expect(d1.em_situacao_risco).toBe(true);
      expect(d1.alerta_punicao).toBe(true);

      // No 2º semestre, doc2 faltou em Agosto e foi presente em Setembro -> 0 faltas consecutivas atuais, 50% presença
      const d2 = res.body.find((d) => d.docente_id === doc2Id);
      expect(d2.total_convocacoes).toBe(2);
      expect(d2.total_presencas).toBe(1);
      expect(d2.total_faltas).toBe(1);
      expect(d2.faltas_consecutivas).toBe(0);
      expect(Number(d2.taxa_presenca)).toBe(50);
      expect(d2.em_situacao_risco).toBe(false);
    });

    it('deve retornar lista vazia quando não houver reuniões concluídas no período filtrado', async () => {
      const res = await request(app)
        .get('/api/indices?data_inicio=01/01/2025&data_fim=31/12/2025')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    it('deve retornar erro 400 quando data_inicio for maior que data_fim em /api/indices', async () => {
      const res = await request(app)
        .get('/api/indices?data_inicio=31/12/2026&data_fim=01/01/2026')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });
  });
});

