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
  gerarCsvOcorrenciasConsecutivas,
  gerarCsvRelatorio,
  gerarHtmlImpressaoOcorrenciasConsecutivas,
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

    it('deve disponibilizar a sub-aba Ocorrências de Faltas Consecutivas e exportar CSV/PDF de ocorrências', () => {
      expect(htmlContent).toContain('id="btnSubTabOcorrenciasConsecutivas"');
      expect(htmlContent).toContain('id="tbodyOcorrenciasConsecutivas"');
      expect(htmlContent).toContain('/relatorios/faltas-consecutivas');

      const ocorrenciasAmostra = [
        {
          id: '1-10-12',
          docente_id: 1,
          docente_nome: 'Profa. Ana Beatriz',
          docente_siape: '2045102',
          colegiado_nome: 'CC',
          quantidade_faltas: 3,
          data_inicio: '2026-08-10',
          data_fim: '2026-10-15',
          reunioes: [
            { reuniao_id: 10, numero: 10, data: '2026-08-10' },
            { reuniao_id: 11, numero: 11, data: '2026-09-12' },
            { reuniao_id: 12, numero: 12, data: '2026-10-15' },
          ],
          em_andamento: true,
          reuniao_encerramento: null,
          gravidade: 'INFRACAO',
        },
      ];

      const csvOc = gerarCsvOcorrenciasConsecutivas(ocorrenciasAmostra);
      expect(csvOc.startsWith('\uFEFF')).toBe(true);
      expect(csvOc).toContain('Docente;SIAPE;Colegiado;Faltas Consecutivas;Data Início;Data Fim;Reuniões;Status da Ocorrência;Classificação');
      expect(csvOc).toContain('Profa. Ana Beatriz');
      expect(csvOc).toContain('Infração (3+ faltas)');

      const htmlOc = gerarHtmlImpressaoOcorrenciasConsecutivas(ocorrenciasAmostra, {
        dataInicio: '01/08/2026',
        dataFim: '31/12/2026',
        colegiadoNome: 'CC',
        minConsecutivas: 2,
      });
      expect(htmlOc).toContain('Ocorrências de Faltas Consecutivas');
      expect(htmlOc).toContain('Profa. Ana Beatriz');
      expect(htmlOc).toContain('01/08/2026 a 31/12/2026');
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

    it('deve listar ocorrências encerradas e em andamento em GET /api/relatorios/faltas-consecutivas encerrando a sequência em JUSTIFICADA', async () => {
      // No setup:
      // doc1: #1 Fev (PRESENTE), #2 Ago (FALTA), #3 Set (FALTA)
      // doc2: #1 Fev (FALTA), #2 Ago (FALTA), #3 Set (PRESENTE) -> ocorrência ENCERRADA por PRESENTE na #3 (2 faltas)
      // Adicionamos para doc1: #4 Out (JUSTIFICADA) -> encerra a sequência (#2, #3) por JUSTIFICADA
      // E depois #5 Nov (FALTA), #6 Nov (FALTA), #7 Nov (FALTA) -> nova sequência EM ANDAMENTO de 3 faltas (INFRACAO)
      const r4 = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-10-10',
          horario: '09:00',
          numero: 4,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });
      await request(app)
        .post(`/api/reunioes/${r4.body.id}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          presencas: [
            { docente_id: doc1Id, status: 'JUSTIFICADA', justificativa: 'Atestado' },
            { docente_id: doc2Id, status: 'PRESENTE' },
          ],
        });

      for (const [num, data] of [
        [5, '2026-11-10'],
        [6, '2026-11-17'],
        [7, '2026-11-24'],
      ]) {
        const r = await request(app)
          .post('/api/reunioes')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            data,
            horario: '09:00',
            numero: num,
            tipo: 'ORDINARIA',
            colegiado_id: colegiadoId,
          });
        await request(app)
          .post(`/api/reunioes/${r.body.id}/presencas`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            presencas: [
              { docente_id: doc1Id, status: 'FALTA' },
              { docente_id: doc2Id, status: 'PRESENTE' },
            ],
          });
      }

      const resTodos = await request(app)
        .get('/api/relatorios/faltas-consecutivas?data_inicio=01/01/2026&data_fim=31/12/2026')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(resTodos.status).toBe(200);
      // 3 ocorrências no total: 2 do doc1 (#2-#3 encerrada por JUSTIFICADA na #4, e #5-#7 em andamento) + 1 do doc2 (#1-#2 encerrada por PRESENTE na #3)
      expect(resTodos.body.ocorrencias).toHaveLength(3);
      expect(resTodos.body.resumo.total_ocorrencias).toBe(3);
      expect(resTodos.body.resumo.docentes_afetados).toBe(2);
      expect(resTodos.body.resumo.total_infracoes).toBe(1);
      expect(resTodos.body.resumo.em_andamento).toBe(1);

      const ocsDoc1 = resTodos.body.ocorrencias.filter((o) => o.docente_id === doc1Id);
      expect(ocsDoc1).toHaveLength(2);

      const oc1Encerrada = ocsDoc1.find((o) => !o.em_andamento);
      expect(oc1Encerrada.quantidade_faltas).toBe(2);
      expect(oc1Encerrada.reunioes.map((r) => r.numero)).toEqual([2, 3]);
      expect(oc1Encerrada.reuniao_encerramento.numero).toBe(4);
      expect(oc1Encerrada.reuniao_encerramento.motivo).toBe('JUSTIFICADA');
      expect(oc1Encerrada.gravidade).toBe('RISCO');

      const oc1Ativa = ocsDoc1.find((o) => o.em_andamento);
      expect(oc1Ativa.quantidade_faltas).toBe(3);
      expect(oc1Ativa.reunioes.map((r) => r.numero)).toEqual([5, 6, 7]);
      expect(oc1Ativa.gravidade).toBe('INFRACAO');

      const oc2 = resTodos.body.ocorrencias.find((o) => o.docente_id === doc2Id);
      expect(oc2.quantidade_faltas).toBe(2);
      expect(oc2.em_andamento).toBe(false);
      expect(oc2.reuniao_encerramento.numero).toBe(3);
      expect(oc2.reuniao_encerramento.motivo).toBe('PRESENTE');
      expect(oc2.gravidade).toBe('RISCO');

      const resMin3 = await request(app)
        .get('/api/relatorios/faltas-consecutivas?data_inicio=01/01/2026&data_fim=31/12/2026&min_consecutivas=3')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(resMin3.status).toBe(200);
      expect(resMin3.body.ocorrencias).toHaveLength(1);
      expect(resMin3.body.ocorrencias[0].reunioes.map((r) => r.numero)).toEqual([5, 6, 7]);
    });
  });
});

