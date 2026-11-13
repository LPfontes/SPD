import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import pool, { initDatabase, closeDatabase } from '../src/db/index.js';
import { JWT_SECRET } from '../src/middlewares/authMiddleware.js';

describe('Solicitação e Validação de Justificativas de Falta', () => {
  let colegiadoId;
  let docenteId;
  let reuniaoId;
  let presencaFaltaId;
  let presencaPresenteId;
  let adminToken;
  let visitanteToken;

  beforeAll(async () => {
    await initDatabase();

    const colRes = await pool.query(
      `INSERT INTO colegiado (nome) VALUES ($1)
       ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome
       RETURNING id`,
      ['Colegiado Justificativas Teste']
    );
    colegiadoId = colRes.rows[0].id;

    const docRes = await pool.query(
      `INSERT INTO docente (nome, siape, colegiado_id)
       VALUES ($1, $2, $3)
       RETURNING id`,
      ['Prof. Justificativa Teste', '5554321', colegiadoId]
    );
    docenteId = docRes.rows[0].id;

    await pool.query(
      `INSERT INTO indice_faltas_docente (docente_id, total_reunioes_convocadas, total_presencas, total_faltas, total_justificadas)
       VALUES ($1, 2, 1, 1, 0)`,
      [docenteId]
    );

    const reuRes = await pool.query(
      `INSERT INTO reuniao (colegiado_id, numero, data, horario, tipo, status, pauta)
       VALUES ($1, '991', '2026-11-01', '14:00', 'ORDINARIA', 'CONCLUIDA', 'Pauta Teste Justificativa')
       RETURNING id`,
      [colegiadoId]
    );
    reuniaoId = reuRes.rows[0].id;

    const pFalta = await pool.query(
      `INSERT INTO presenca (docente_id, reuniao_id, status)
       VALUES ($1, $2, 'FALTA')
       RETURNING id`,
      [docenteId, reuniaoId]
    );
    presencaFaltaId = pFalta.rows[0].id;

    const reuPresRes = await pool.query(
      `INSERT INTO reuniao (colegiado_id, numero, data, horario, tipo, status, pauta)
       VALUES ($1, '992', '2026-11-05', '14:00', 'ORDINARIA', 'CONCLUIDA', 'Pauta Presente')
       RETURNING id`,
      [colegiadoId]
    );

    const pPres = await pool.query(
      `INSERT INTO presenca (docente_id, reuniao_id, status)
       VALUES ($1, $2, 'PRESENTE')
       RETURNING id`,
      [docenteId, reuPresRes.rows[0].id]
    );
    presencaPresenteId = pPres.rows[0].id;

    adminToken = jwt.sign({ id: 9001, role: 'ADMIN', nome: 'Admin Teste' }, JWT_SECRET);
    visitanteToken = jwt.sign({ id: 9002, role: 'VISITANTE', docente_id: docenteId, nome: 'Prof. Justificativa Teste' }, JWT_SECRET);
  });

  afterAll(async () => {
    await pool.query('DELETE FROM presenca WHERE docente_id = $1', [docenteId]);
    await pool.query('DELETE FROM reuniao WHERE colegiado_id = $1', [colegiadoId]);
    await pool.query('DELETE FROM docente WHERE id = $1', [docenteId]);
    await pool.query('DELETE FROM colegiado WHERE id = $1', [colegiadoId]);
    await closeDatabase();
  });

  it('deve impedir justificativa para presença que não seja FALTA', async () => {
    const res = await request(app)
      .post(`/api/indices/me/presencas/${presencaPresenteId}/justificar`)
      .set('Authorization', `Bearer ${visitanteToken}`)
      .send({ justificativa: 'Teste inválido' });

    expect(res.status).toBe(400);
  });

  it('deve permitir ao docente enviar solicitação de justificativa e ao ADMIN aprovar', async () => {
    const solRes = await request(app)
      .post(`/api/indices/me/presencas/${presencaFaltaId}/justificar`)
      .set('Authorization', `Bearer ${visitanteToken}`)
      .send({ justificativa: 'Atestado médico de 2 dias' });

    expect(solRes.status).toBe(200);
    expect(solRes.body.presenca.justificativa_status).toBe('PENDENTE');
    expect(solRes.body.presenca.justificativa_solicitacao).toBe('Atestado médico de 2 dias');

    const meRes = await request(app)
      .get('/api/indices/me')
      .set('Authorization', `Bearer ${visitanteToken}`);
    expect(meRes.status).toBe(200);
    const item = meRes.body.historico_presencas.find((p) => p.presenca_id === presencaFaltaId);
    expect(item.justificativa_status).toBe('PENDENTE');
    expect(item.justificativa_solicitacao).toBe('Atestado médico de 2 dias');

    // Visitante não pode listar avisos ou validar
    const listForbidden = await request(app)
      .get('/api/reunioes/justificativas-pendentes')
      .set('Authorization', `Bearer ${visitanteToken}`);
    expect(listForbidden.status).toBe(403);

    // Admin lista avisos pendentes
    const listAdmin = await request(app)
      .get('/api/reunioes/justificativas-pendentes')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listAdmin.status).toBe(200);
    const pendente = listAdmin.body.find((p) => p.presenca_id === presencaFaltaId);
    expect(pendente).toBeTruthy();
    expect(pendente.docente_nome).toBe('Prof. Justificativa Teste');

    // Admin aprova a justificativa
    const aprRes = await request(app)
      .patch(`/api/reunioes/presencas/${presencaFaltaId}/validar-justificativa`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decisao: 'APROVAR' });

    expect(aprRes.status).toBe(200);
    expect(aprRes.body.presenca.status).toBe('JUSTIFICADA');
    expect(aprRes.body.presenca.justificativa).toBe('Atestado médico de 2 dias');
    expect(aprRes.body.presenca.justificativa_status).toBe('APROVADA');

    // Verifica recálculo de índice
    const idxCheck = await pool.query(
      'SELECT total_faltas, total_justificadas FROM indice_faltas_docente WHERE docente_id = $1',
      [docenteId]
    );
    expect(idxCheck.rows[0].total_faltas).toBe(0);
    expect(idxCheck.rows[0].total_justificadas).toBe(1);
  });

  it('deve permitir ao ADMIN rejeitar uma solicitação mantendo status FALTA', async () => {
    // Volta o registro para FALTA para testar rejeição
    await pool.query(
      `UPDATE presenca
       SET status = 'FALTA', justificativa = NULL, justificativa_status = NULL, justificativa_solicitacao = NULL
       WHERE id = $1`,
      [presencaFaltaId]
    );

    await request(app)
      .post(`/api/indices/me/presencas/${presencaFaltaId}/justificar`)
      .set('Authorization', `Bearer ${visitanteToken}`)
      .send({ justificativa: 'Motivo sem comprovante' });

    const rejRes = await request(app)
      .patch(`/api/reunioes/presencas/${presencaFaltaId}/validar-justificativa`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decisao: 'REJEITAR' });

    expect(rejRes.status).toBe(200);
    expect(rejRes.body.presenca.status).toBe('FALTA');
    expect(rejRes.body.presenca.justificativa_status).toBe('REJEITADA');
  });
});

