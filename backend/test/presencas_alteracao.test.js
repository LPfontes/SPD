import { describe, it, expect, beforeAll, afterAll } from 'vitest';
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

describe('Alteração da Lista de Presença de Reunião (POST e PUT /api/reunioes/:id/presencas)', () => {
  let colegiadoId;
  let docente1Id;
  let docente2Id;
  let docente3Id;
  let reuniaoId;

  beforeAll(async () => {
    await initDatabase();

    // Cria colegiado para os testes
    const colRes = await pool.query(
      `INSERT INTO colegiado (nome) VALUES ('Colegiado Teste Alteracao Presenca') RETURNING id`
    );
    colegiadoId = colRes.rows[0].id;

    // Cria 3 docentes
    const d1 = await pool.query(
      `INSERT INTO docente (nome, siape, colegiado_id) VALUES ('Docente Presenca Um', '1111111', $1) RETURNING id`,
      [colegiadoId]
    );
    docente1Id = d1.rows[0].id;

    const d2 = await pool.query(
      `INSERT INTO docente (nome, siape, colegiado_id) VALUES ('Docente Presenca Dois', '2222222', $1) RETURNING id`,
      [colegiadoId]
    );
    docente2Id = d2.rows[0].id;

    const d3 = await pool.query(
      `INSERT INTO docente (nome, siape, colegiado_id) VALUES ('Docente Presenca Tres', '3333333', $1) RETURNING id`,
      [colegiadoId]
    );
    docente3Id = d3.rows[0].id;

    // Cria uma reunião agendada
    const rRes = await pool.query(
      `INSERT INTO reuniao (numero, tipo, data, horario, status, colegiado_id)
       VALUES (101, 'ORDINARIA', '2026-11-05', '14:00', 'AGENDADA', $1) RETURNING id`,
      [colegiadoId]
    );
    reuniaoId = rRes.rows[0].id;
  });

  afterAll(async () => {
    if (colegiadoId) {
      await pool.query('DELETE FROM presenca WHERE reuniao_id IN (SELECT id FROM reuniao WHERE colegiado_id = $1)', [colegiadoId]);
      await pool.query('DELETE FROM indice_faltas_docente WHERE docente_id IN (SELECT id FROM docente WHERE colegiado_id = $1)', [colegiadoId]);
      await pool.query('DELETE FROM reuniao WHERE colegiado_id = $1', [colegiadoId]);
      await pool.query('DELETE FROM docente WHERE colegiado_id = $1', [colegiadoId]);
      await pool.query('DELETE FROM colegiado WHERE id = $1', [colegiadoId]);
    }
    await closeDatabase();
  });

  it('1. Deve registrar as presenças iniciais da reunião via POST /api/reunioes/:id/presencas', async () => {
    const payloadInicial = {
      presencas: [
        { docente_id: docente1Id, status: 'PRESENTE' },
        { docente_id: docente2Id, status: 'FALTA' },
        { docente_id: docente3Id, status: 'FALTA' },
      ],
    };

    const res = await request(app)
      .post(`/api/reunioes/${reuniaoId}/presencas`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payloadInicial);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CONCLUIDA');

    // Valida quórum inicial através do GET
    const reuniaoRes = await request(app)
      .get(`/api/reunioes/${reuniaoId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reuniaoRes.status).toBe(200);
    expect(reuniaoRes.body.total_presentes).toBe(1);
    expect(reuniaoRes.body.quorum.faltas).toBe(2);

    // Valida o índice inicial do docente2 (deve ter 1 falta)
    const idx2 = await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docente2Id]);
    expect(idx2.rows[0].total_faltas).toBe(1);
    expect(idx2.rows[0].total_presencas).toBe(0);
  });

  it('2. Deve alterar a lista de presenças via PUT /api/reunioes/:id/presencas (FALTA -> PRESENTE e FALTA -> JUSTIFICADA)', async () => {
    const payloadAtualizado = {
      presencas: [
        { docente_id: docente1Id, status: 'PRESENTE' },
        { docente_id: docente2Id, status: 'PRESENTE' }, // Era FALTA, virou PRESENTE
        { docente_id: docente3Id, status: 'JUSTIFICADA', justificativa: 'Atestado Médico' }, // Era FALTA, virou JUSTIFICADA
      ],
    };

    const res = await request(app)
      .put(`/api/reunioes/${reuniaoId}/presencas`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payloadAtualizado);

    expect(res.status).toBe(200);

    // Valida quórum atualizado através do GET
    const reuniaoRes = await request(app)
      .get(`/api/reunioes/${reuniaoId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reuniaoRes.status).toBe(200);
    expect(reuniaoRes.body.total_presentes).toBe(2);
    expect(reuniaoRes.body.quorum.presentes).toBe(2);
    expect(reuniaoRes.body.quorum.faltas).toBe(0);
    expect(reuniaoRes.body.quorum.justificadas).toBe(1);

    // Valida os detalhes de cada presença retornada
    const pres2 = reuniaoRes.body.presencas.find((p) => p.docente_id === docente2Id);
    expect(pres2.status).toBe('PRESENTE');

    const pres3 = reuniaoRes.body.presencas.find((p) => p.docente_id === docente3Id);
    expect(pres3.status).toBe('JUSTIFICADA');
    expect(pres3.justificativa).toBe('Atestado Médico');

    // Valida que o índice do docente 2 foi recalculado para 0 faltas e 1 presença (100% assiduidade)
    const idx2 = await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docente2Id]);
    expect(idx2.rows[0].total_faltas).toBe(0);
    expect(idx2.rows[0].total_presencas).toBe(1);
    expect(Number(idx2.rows[0].taxa_assiduidade_geral)).toBe(100);

    // Valida que o índice do docente 3 foi recalculado para 0 faltas e 1 justificada
    const idx3 = await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [docente3Id]);
    expect(idx3.rows[0].total_faltas).toBe(0);
    expect(idx3.rows[0].total_justificadas).toBe(1);
  });
});
