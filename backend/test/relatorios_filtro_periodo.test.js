import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app from '../src/app.js';
import pool, { initDatabase, closeDatabase } from '../src/db/index.js';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../src/middlewares/authMiddleware.js';
import { normalizarDataParaIso, aplicarMascaraDataValor } from '../../frontend/src/services/api.js';
import {
  gerarCsvRelatorio,
  gerarHtmlImpressaoRelatorio,
  montarNomeArquivoRelatorio,
} from '../../frontend/src/services/relatorioExport.js';

const adminToken = jwt.sign(
  { id: 1, nome: 'Admin Teste', email: 'admin@spd.local', role: 'ADMIN', docente_id: null },
  JWT_SECRET,
  { expiresIn: '1h' }
);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const htmlPath = path.resolve(__dirname, '../../frontend/src/pages/RelatoriosPage.jsx');

describe('Filtro de Período de Relatórios (Modelo DD/MM/AAAA e Aplicação na Tabela)', () => {
  describe('1. Estrutura HTML e Formatação DD/MM/AAAA no Frontend', () => {
    const htmlContent = fs.readFileSync(htmlPath, 'utf-8');

    it('deve definir filtroDataInicio e filtroDataFim com formato DD/MM/AAAA no componente React', () => {
      expect(htmlContent).toContain('id="filtroDataInicio"');
      expect(htmlContent).toContain('id="filtroDataFim"');
      expect(htmlContent).toContain('placeholder="DD/MM/AAAA"');
    });

    it('deve aplicar máscara DD/MM/AAAA ao digitar números nos campos de data', () => {
      expect(aplicarMascaraDataValor('15042026')).toBe('15/04/2026');
      expect(aplicarMascaraDataValor('1504')).toBe('15/04');
    });

    it('deve normalizar datas DD/MM/AAAA para YYYY-MM-DD em RelatoriosPage.jsx', () => {
      expect(normalizarDataParaIso('01/01/2026')).toBe('2026-01-01');
      expect(normalizarDataParaIso('31/12/2026')).toBe('2026-12-31');
      expect(htmlContent).toContain('normalizarDataParaIso(dataInicio)');
      expect(htmlContent).toContain('normalizarDataParaIso(dataFim)');
      expect(htmlContent).toContain('aplicarMascaraDataValor');
    });

    it('deve disponibilizar os botões de exportação CSV e PDF em RelatoriosPage.jsx', () => {
      expect(htmlContent).toContain('id="btnBaixarRelatorioCsv"');
      expect(htmlContent).toContain('id="btnBaixarRelatorioPdf"');
      expect(htmlContent).toContain('baixarCsvRelatorio');
      expect(htmlContent).toContain('baixarPdfRelatorio');
    });

    it('deve gerar CSV com BOM UTF-8, separador ponto-e-vírgula e HTML de impressão válido', () => {
      const amostra = [
        {
          docente_nome: 'Andréa Mendes Araújo',
          docente_siape: '17467132',
          colegiado_nome: 'DRPAS',
          total_convocacoes: 4,
          total_presencas: 4,
          total_faltas: 0,
          total_justificadas: 0,
          faltas_consecutivas_atuais: 0,
          taxa_assiduidade_geral: 100,
          alerta_punicao: false,
        },
        {
          docente_nome: 'Betânia Maria',
          docente_siape: '23007873',
          colegiado_nome: 'DRPAS',
          total_convocacoes: 4,
          total_presencas: 2,
          total_faltas: 2,
          total_justificadas: 0,
          faltas_consecutivas_atuais: 2,
          taxa_assiduidade_geral: 50,
          alerta_punicao: true,
        },
      ];

      const csv = gerarCsvRelatorio(amostra);
      expect(csv.startsWith('\uFEFF')).toBe(true);
      expect(csv).toContain('Docente;SIAPE;Colegiado;Convocações;Presenças;Faltas;Justificadas;Faltas Consecutivas;Assiduidade (%);Situação');
      expect(csv).toContain('Andréa Mendes Araújo;17467132;DRPAS;4;4;0;0;0;100.0%;Regular');
      expect(csv).toContain('Betânia Maria;23007873;DRPAS;4;2;2;0;2;50.0%;Alerta Punição');

      const html = gerarHtmlImpressaoRelatorio(amostra, {
        dataInicio: '01/01/2026',
        dataFim: '30/06/2026',
        colegiadoNome: 'DRPAS',
      });
      expect(html).toContain('01/01/2026 a 30/06/2026');
      expect(html).toContain('Andréa Mendes Araújo');
      expect(html).toContain('Alerta Punição');

      expect(
        montarNomeArquivoRelatorio('relatorio_assiduidade_spd', 'csv', {
          dataInicio: '01/01/2026',
          dataFim: '30/06/2026',
        })
      ).toBe('relatorio_assiduidade_spd_01-01-2026_a_30-06-2026.csv');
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

