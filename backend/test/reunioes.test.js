import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('CRUD de Reuniões e Mecanismo de Presenças (US2, US4, US5, US6)', () => {
  let colegiadoId;
  let docenteAId;
  let docenteBId;
  let docenteCId;

  beforeAll(async () => {
    await initDatabase();
  });

  afterAll(async () => {
    await pool.query('DELETE FROM presenca;');
    await pool.query('DELETE FROM reuniao;');
    await pool.query('DELETE FROM docente;');
    await pool.query('DELETE FROM colegiado;');
    await closeDatabase();

    // Remove qualquer arquivo/pasta de upload temporário de testes
    const testUploadsDir = path.join(__dirname, '../uploads_test');
    if (fs.existsSync(testUploadsDir)) {
      fs.rmSync(testUploadsDir, { recursive: true, force: true });
    }
  });

  beforeEach(async () => {
    // Limpa tabelas dependentes
    await pool.query('DELETE FROM presenca;');
    await pool.query('DELETE FROM reuniao;');
    await pool.query('DELETE FROM docente;');
    await pool.query('DELETE FROM colegiado;');

    // Cria colegiado base
    const colRes = await pool.query(
      'INSERT INTO colegiado (nome) VALUES ($1) RETURNING id;',
      ['Colegiado de Engenharia de Software']
    );
    colegiadoId = colRes.rows[0].id;

    // Cria 3 docentes para testes de chamada e sequências de faltas
    const docA = await request(app).post('/api/docentes').send({
      nome: 'Docente Presenças Frequentes',
      siape: '1001',
      colegiado_id: colegiadoId,
    });
    docenteAId = docA.body.id;

    const docB = await request(app).post('/api/docentes').send({
      nome: 'Docente Faltoso em Risco',
      siape: '1002',
      colegiado_id: colegiadoId,
    });
    docenteBId = docB.body.id;

    const docC = await request(app).post('/api/docentes').send({
      nome: 'Docente com Justificativas',
      siape: '1003',
      colegiado_id: colegiadoId,
    });
    docenteCId = docC.body.id;
  });

  describe('POST /api/reunioes - Agendamento de Reuniões', () => {
    it('deve agendar uma nova reunião com status AGENDADA com sucesso (status 201)', async () => {
      const novaReuniao = {
        data: '2026-11-10',
        horario: '14:00',
        numero: 1,
        tipo: 'ORDINARIA',
        pauta: 'Definição do calendário acadêmico',
        local_link: 'Sala 204 / Google Meet',
        colegiado_id: colegiadoId,
      };

      const response = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(novaReuniao);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.status).toBe('AGENDADA');
      expect(response.body.numero).toBe(1);
      expect(response.body.tipo).toBe('ORDINARIA');
      expect(response.body.colegiado_id).toBe(colegiadoId);

      // Reunião agendada não deve alterar índice de faltas de nenhum docente
      const resIndice = await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docenteAId]);
      expect(resIndice.rows[0].total_reunioes_convocadas).toBe(0);
    });

    it('deve falhar com 400 se campos obrigatórios da reunião estiverem ausentes', async () => {
      const semData = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          horario: '14:00',
          numero: 1,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });
      expect(semData.status).toBe(400);

      const semNumero = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-11-10',
          horario: '14:00',
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });
      expect(semNumero.status).toBe(400);
    });

    it('deve falhar com 400 para colegiado inexistente', async () => {
      const response = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-11-10',
          horario: '14:00',
          numero: 1,
          tipo: 'ORDINARIA',
          colegiado_id: 999999,
        });
      expect(response.status).toBe(400);
    });
  });

  describe('Lançamento de Presenças e Mecanismo do Índice de Faltas', () => {
    it('deve registrar presenças, mudar status para CONCLUIDA e atualizar os índices atomicamente', async () => {
      // 1. Cria reunião
      const reuniaoRes = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-11-10',
          horario: '14:00',
          numero: 1,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });
      const reuniaoId = reuniaoRes.body.id;

      // 2. Registra presenças: Docente A = PRESENTE, Docente B = FALTA, Docente C = JUSTIFICADA
      const presencasPayload = {
        presencas: [
          { docente_id: docenteAId, status: 'PRESENTE' },
          { docente_id: docenteBId, status: 'FALTA' },
          { docente_id: docenteCId, status: 'JUSTIFICADA', justificativa: 'Participação em congresso' },
        ],
      };

      const resChamada = await request(app)
        .post(`/api/reunioes/${reuniaoId}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(presencasPayload);

      expect(resChamada.status).toBe(200);
      expect(resChamada.body.status).toBe('CONCLUIDA');

      // 3. Validação do Docente A (Presente)
      const indiceA = (await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docenteAId])).rows[0];
      expect(indiceA.total_reunioes_convocadas).toBe(1);
      expect(indiceA.total_presencas).toBe(1);
      expect(indiceA.total_faltas).toBe(0);
      expect(indiceA.faltas_consecutivas_atuais).toBe(0);
      expect(Number(indiceA.taxa_assiduidade_geral)).toBe(100.0);

      // 4. Validação do Docente B (Falta)
      const indiceB = (await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docenteBId])).rows[0];
      expect(indiceB.total_reunioes_convocadas).toBe(1);
      expect(indiceB.total_presencas).toBe(0);
      expect(indiceB.total_faltas).toBe(1);
      expect(indiceB.faltas_consecutivas_atuais).toBe(1);
      expect(indiceB.atingiu_tres_faltas_historico).toBe(false);
      expect(Number(indiceB.taxa_assiduidade_geral)).toBe(0.0);

      // 5. Validação do Docente C (Justificada)
      const indiceC = (await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docenteCId])).rows[0];
      expect(indiceC.total_reunioes_convocadas).toBe(1);
      expect(indiceC.total_justificadas).toBe(1);
      expect(indiceC.faltas_consecutivas_atuais).toBe(0); // Justificada reseta consecutivas
    });

    it('deve identificar Alerta de Risco com 2 faltas consecutivas (US4)', async () => {
      // Reunião 1: Docente B falta
      const r1 = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-11-01',
          horario: '10:00',
          numero: 1,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });
      await request(app)
        .post(`/api/reunioes/${r1.body.id}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          presencas: [{ docente_id: docenteBId, status: 'FALTA' }],
        });

      let indB = (await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docenteBId])).rows[0];
      expect(indB.faltas_consecutivas_atuais).toBe(1);

      // Reunião 2: Docente B falta novamente -> atinge 2 faltas consecutivas (US4 Risco!)
      const r2 = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-11-08',
          horario: '10:00',
          numero: 2,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });
      await request(app)
        .post(`/api/reunioes/${r2.body.id}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          presencas: [{ docente_id: docenteBId, status: 'FALTA' }],
        });

      indB = (await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docenteBId])).rows[0];
      expect(indB.faltas_consecutivas_atuais).toBe(2);
      expect(indB.atingiu_tres_faltas_historico).toBe(false);
    });

    it('deve marcar flag de histórico de infrações ao atingir 3 faltas consecutivas (US5)', async () => {
      // Cria 3 reuniões onde o docente B falta em todas
      for (let i = 1; i <= 3; i++) {
        const r = await request(app)
          .post('/api/reunioes')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            data: `2026-11-0${i}`,
            horario: '10:00',
            numero: i,
            tipo: 'ORDINARIA',
            colegiado_id: colegiadoId,
          });
        await request(app)
          .post(`/api/reunioes/${r.body.id}/presencas`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            presencas: [{ docente_id: docenteBId, status: 'FALTA' }],
          });
      }

      const indB = (await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docenteBId])).rows[0];
      expect(indB.total_faltas).toBe(3);
      expect(indB.faltas_consecutivas_atuais).toBe(3);
      expect(indB.atingiu_tres_faltas_historico).toBe(true);

      // Na 4ª reunião, Docente B comparece -> faltas consecutivas reseta para 0, mas flag histórica permanece TRUE!
      const r4 = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-11-15',
          horario: '10:00',
          numero: 4,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });
      await request(app)
        .post(`/api/reunioes/${r4.body.id}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          presencas: [{ docente_id: docenteBId, status: 'PRESENTE' }],
        });

      const indBPosPresenca = (await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docenteBId])).rows[0];
      expect(indBPosPresenca.faltas_consecutivas_atuais).toBe(0);
      expect(indBPosPresenca.atingiu_tres_faltas_historico).toBe(true); // Permanece TRUE
    });

    it('deve encerrar a sequência de faltas consecutivas quando uma falta posterior for justificada e registrá-la nas ocorrências', async () => {
      // Cria 3 reuniões onde o docente C falta nas 3
      const reunioesIds = [];
      for (let i = 1; i <= 3; i++) {
        const r = await request(app)
          .post('/api/reunioes')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            data: `2026-12-0${i}`,
            horario: '14:00',
            numero: 40 + i,
            tipo: 'ORDINARIA',
            colegiado_id: colegiadoId,
          });
        reunioesIds.push(r.body.id);
        await request(app)
          .post(`/api/reunioes/${r.body.id}/presencas`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            presencas: [{ docente_id: docenteCId, status: 'FALTA' }],
          });
      }

      let indC = (await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docenteCId])).rows[0];
      expect(indC.total_faltas).toBe(3);
      expect(indC.faltas_consecutivas_atuais).toBe(3);
      expect(indC.atingiu_tres_faltas_historico).toBe(true);

      // Justifica a 3ª reunião (#43): encerra a sequência atual (zera consecutivas atuais) e remove flag de 3 faltas
      await request(app)
        .put(`/api/reunioes/${reunioesIds[2]}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          presencas: [
            { docente_id: docenteCId, status: 'JUSTIFICADA', justificativa: 'Atestado médico' },
          ],
        });

      indC = (await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docenteCId])).rows[0];
      expect(indC.total_faltas).toBe(2);
      expect(indC.total_justificadas).toBe(1);
      expect(indC.faltas_consecutivas_atuais).toBe(0);
      expect(indC.atingiu_tres_faltas_historico).toBe(false);

      // Relatório consolidado por período também retorna faltas consecutivas atuais = 0
      const relRes = await request(app)
        .get('/api/indices?data_inicio=2026-12-01&data_fim=2026-12-31')
        .set('Authorization', `Bearer ${adminToken}`);
      const relDocC = relRes.body.find((d) => d.docente_id === docenteCId);
      expect(relDocC.total_faltas).toBe(2);
      expect(relDocC.total_justificadas).toBe(1);
      expect(relDocC.faltas_consecutivas_atuais).toBe(0);

      // Aba Ocorrências de Faltas Consecutivas preserva a sequência #41-#42 encerrada por JUSTIFICADA na #43
      const ocRes = await request(app)
        .get('/api/relatorios/faltas-consecutivas?data_inicio=2026-12-01&data_fim=2026-12-31')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(ocRes.status).toBe(200);
      const ocC = ocRes.body.ocorrencias.find((o) => o.docente_id === docenteCId);
      expect(ocC).toBeDefined();
      expect(ocC.quantidade_faltas).toBe(2);
      expect(ocC.em_andamento).toBe(false);
      expect(ocC.reuniao_encerramento.numero).toBe(43);
      expect(ocC.reuniao_encerramento.motivo).toBe('JUSTIFICADA');
    });
  });

  describe('GET /api/reunioes - Listagem e Filtros de Agenda', () => {
    it('deve listar reuniões filtrando por status (AGENDADA vs CONCLUIDA)', async () => {
      // Reunião agendada
      await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-12-01',
          horario: '09:00',
          numero: 10,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });

      // Reunião que será concluída
      const r2 = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-11-01',
          horario: '09:00',
          numero: 9,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });
      await request(app)
        .post(`/api/reunioes/${r2.body.id}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          presencas: [{ docente_id: docenteAId, status: 'PRESENTE' }],
        });

      // Filtro por AGENDADA
      const resAgendadas = await request(app)
        .get('/api/reunioes?status=AGENDADA')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resAgendadas.status).toBe(200);
      expect(resAgendadas.body.length).toBe(1);
      expect(resAgendadas.body[0].numero).toBe(10);
      expect(resAgendadas.body[0].total_presentes).toBe(0);
      expect(resAgendadas.body[0].total_convocados).toBeGreaterThanOrEqual(1);

      // Filtro por CONCLUIDA
      const resConcluidas = await request(app)
        .get('/api/reunioes?status=CONCLUIDA')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resConcluidas.status).toBe(200);
      expect(resConcluidas.body.length).toBe(1);
      expect(resConcluidas.body[0].numero).toBe(9);
      expect(resConcluidas.body[0].total_presentes).toBe(1);
      expect(resConcluidas.body[0].total_convocados).toBeGreaterThanOrEqual(1);
    });
  });

  describe('GET /api/reunioes/:id - Detalhes da Reunião e Quórum', () => {
    it('deve retornar detalhes da reunião com resumo de quórum e presenças individuais', async () => {
      const r = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-11-01',
          horario: '10:00',
          numero: 1,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });

      await request(app)
        .post(`/api/reunioes/${r.body.id}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          presencas: [
            { docente_id: docenteAId, status: 'PRESENTE' },
            { docente_id: docenteBId, status: 'FALTA' },
            { docente_id: docenteCId, status: 'JUSTIFICADA', justificativa: 'Licença' },
          ],
        });

      const response = await request(app)
        .get(`/api/reunioes/${r.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(response.status).toBe(200);
      expect(response.body.id).toBe(r.body.id);
      expect(response.body.colegiado_nome).toBe('Colegiado de Engenharia de Software');
      expect(response.body.quorum).toBeDefined();
      expect(response.body.quorum.presentes).toBe(1);
      expect(response.body.quorum.faltas).toBe(1);
      expect(response.body.quorum.justificadas).toBe(1);
      expect(response.body.presencas.length).toBe(3);
    });

    it('deve retornar 404 para reunião inexistente', async () => {
      const response = await request(app)
        .get('/api/reunioes/999999')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(response.status).toBe(404);
    });
  });

  describe('PUT /api/reunioes/:id e DELETE /api/reunioes/:id', () => {
    it('deve atualizar cabeçalho da reunião com sucesso (status 200)', async () => {
      const r = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-11-01',
          horario: '10:00',
          numero: 1,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });

      const response = await request(app)
        .put(`/api/reunioes/${r.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ pauta: 'Nova pauta de deliberação', local_link: 'Auditório 1' });

      expect(response.status).toBe(200);
      expect(response.body.pauta).toBe('Nova pauta de deliberação');
      expect(response.body.local_link).toBe('Auditório 1');
    });

    it('deve excluir reunião e recalcular índices dos docentes', async () => {
      // Reunião com chamada
      const r = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-11-01',
          horario: '10:00',
          numero: 1,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
        });
      await request(app)
        .post(`/api/reunioes/${r.body.id}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          presencas: [{ docente_id: docenteAId, status: 'PRESENTE' }],
        });

      let indA = (await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docenteAId])).rows[0];
      expect(indA.total_presencas).toBe(1);

      // Exclui a reunião
      const delRes = await request(app)
        .delete(`/api/reunioes/${r.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      // Confirma que o índice foi recalculado e voltou a ter 0 presenças
      indA = (await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docenteAId])).rows[0];
      expect(indA.total_presencas).toBe(0);
      expect(indA.total_reunioes_convocadas).toBe(0);
    });
  });

  describe('Upload de Imagens e Vínculo com Presença / Reunião', () => {
    it('deve realizar upload de imagem e retornar imagem_url no servidor', async () => {
      // 1x1 pixel PNG transparente
      const dummyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

      const response = await request(app)
        .post('/api/reunioes/upload-imagem')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('imagem', dummyPng, 'ata_teste.png');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('sucesso', true);
      expect(response.body).toHaveProperty('imagem_url');
      expect(response.body.imagem_url).toMatch(/^\/uploads\/(presenca|folha_presenca|ata)_/);
    });

    it('deve vincular a folha de presença à reunião e manter presenças focadas no status da reunião', async () => {
      const dummyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

      const uploadRes = await request(app)
        .post('/api/reunioes/upload-imagem')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('imagem', dummyPng, 'folha_chamada.png');
      const imagemUrl = uploadRes.body.imagem_url;

      const r = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          data: '2026-11-20',
          horario: '10:00',
          numero: 10,
          tipo: 'ORDINARIA',
          colegiado_id: colegiadoId,
          folha_frequencia_url: imagemUrl,
        });

      const presencasRes = await request(app)
        .post(`/api/reunioes/${r.body.id}/presencas`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          folha_frequencia_url: imagemUrl,
          presencas: [
            { docente_id: docenteAId, status: 'PRESENTE' },
            { docente_id: docenteBId, status: 'FALTA' },
            { docente_id: docenteCId, status: 'JUSTIFICADA', justificativa: 'Licença médica' },
          ],
        });

      expect(presencasRes.status).toBe(200);
      expect(presencasRes.body.folha_frequencia_url).toBe(imagemUrl);

      // Consulta os detalhes da reunião e confirma que a folha pertence à reunião
      const getRes = await request(app)
        .get(`/api/reunioes/${r.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.folha_frequencia_url).toBe(imagemUrl);

      // Verifica presenças: apenas status e dados da reunião, sem campos redundantes de imagem
      expect(getRes.body.presencas).toHaveLength(3);
      const pA = getRes.body.presencas.find((p) => p.docente_id === docenteAId);
      expect(pA.status).toBe('PRESENTE');
      expect(pA).not.toHaveProperty('imagem_url');
      expect(pA).not.toHaveProperty('comprovante_url');

      const pC = getRes.body.presencas.find((p) => p.docente_id === docenteCId);
      expect(pC.status).toBe('JUSTIFICADA');
      expect(pC.justificativa).toBe('Licença médica');

      // Valida que o schema da tabela presenca não possui colunas de imagem
      const colunasPresenca = await pool.query(
        "SELECT column_name FROM information_schema.columns WHERE table_name = 'presenca'"
      );
      const nomesColunas = colunasPresenca.rows.map((r) => r.column_name);
      expect(nomesColunas).not.toContain('imagem_url');
      expect(nomesColunas).not.toContain('comprovante_url');
    });
  });
});
