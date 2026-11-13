import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import pool, { initDatabase, closeDatabase } from '../src/db/index.js';
import bcrypt from 'bcryptjs';

describe('Autorização e Exclusividade do Perfil VISITANTE (Docente)', () => {
  let colegiadoId;
  let docenteAId;
  let docenteBId;
  let reuniaoAgendadaId;
  let reuniaoConcluidaId;
  let adminToken;
  let docenteAToken;
  let docenteBToken;

  beforeAll(async () => {
    await initDatabase();

    const colRes = await pool.query(
      `INSERT INTO colegiado (nome) VALUES ($1) 
       ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome 
       RETURNING id;`,
      ['Colegiado de Autorizacao Test']
    );
    colegiadoId = colRes.rows[0].id;
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    // Limpeza
    await pool.query('DELETE FROM usuario;');
    await pool.query('DELETE FROM presenca;');
    await pool.query('DELETE FROM reuniao WHERE colegiado_id = $1;', [colegiadoId]);
    await pool.query('DELETE FROM docente WHERE colegiado_id = $1;', [colegiadoId]);

    // Cria Docente A e Docente B
    const docA = await pool.query(
      `INSERT INTO docente (nome, siape, colegiado_id) VALUES ($1, $2, $3) RETURNING id;`,
      ['Docente Alice', '1111111', colegiadoId]
    );
    docenteAId = docA.rows[0].id;

    const docB = await pool.query(
      `INSERT INTO docente (nome, siape, colegiado_id) VALUES ($1, $2, $3) RETURNING id;`,
      ['Docente Bob', '2222222', colegiadoId]
    );
    docenteBId = docB.rows[0].id;

    // Inicializa índices de faltas
    await pool.query(
      `INSERT INTO indice_faltas_docente 
       (docente_id, total_reunioes_convocadas, total_presencas, total_faltas, total_justificadas, faltas_consecutivas_atuais, taxa_assiduidade_geral)
       VALUES 
       ($1, 2, 1, 1, 0, 1, 50.00),
       ($2, 2, 2, 0, 0, 0, 100.00)
       ON CONFLICT (docente_id) DO UPDATE SET total_faltas = EXCLUDED.total_faltas;`,
      [docenteAId, docenteBId]
    );

    // Cria Reuniões: uma Concluída e uma Agendada (Marcada)
    const r1 = await pool.query(
      `INSERT INTO reuniao (numero, data, horario, tipo, status, pauta, local_link, colegiado_id)
       VALUES (1, '2026-03-01', '14:00', 'ORDINARIA', 'CONCLUIDA', 'Ata passada', 'Sala 1', $1) RETURNING id;`,
      [colegiadoId]
    );
    reuniaoConcluidaId = r1.rows[0].id;

    const r2 = await pool.query(
      `INSERT INTO reuniao (numero, data, horario, tipo, status, pauta, local_link, colegiado_id)
       VALUES (2, '2026-04-15', '09:00', 'EXTRAORDINARIA', 'AGENDADA', 'Pauta Futura Urgente', 'Google Meet', $1) RETURNING id;`,
      [colegiadoId]
    );
    reuniaoAgendadaId = r2.rows[0].id;

    // Registra presença na reunião concluída: Docente A faltou, Docente B esteve presente
    await pool.query(
      `INSERT INTO presenca (docente_id, reuniao_id, status, justificativa) VALUES
       ($1, $2, 'FALTA', 'Não compareceu'),
       ($3, $2, 'PRESENTE', NULL);`,
      [docenteAId, reuniaoConcluidaId, docenteBId]
    );

    // Cria usuários
    const hash = await bcrypt.hash('Senha123', 10);

    await pool.query(
      `INSERT INTO usuario (nome, email, senha_hash, role) VALUES ('Admin Master', 'admin.master@ufpb.br', $1, 'ADMIN');`,
      [hash]
    );
    await pool.query(
      `INSERT INTO usuario (nome, email, senha_hash, role, docente_id) VALUES ('Alice Visitante', 'alice@ufpb.br', $1, 'VISITANTE', $2);`,
      [hash, docenteAId]
    );
    await pool.query(
      `INSERT INTO usuario (nome, email, senha_hash, role, docente_id) VALUES ('Bob Visitante', 'bob@ufpb.br', $1, 'VISITANTE', $2);`,
      [hash, docenteBId]
    );

    // Gera tokens
    const lAdmin = await request(app).post('/api/auth/login').send({ email: 'admin.master@ufpb.br', senha: 'Senha123' });
    adminToken = lAdmin.body.token;

    const lAlice = await request(app).post('/api/auth/login').send({ email: 'alice@ufpb.br', senha: 'Senha123' });
    docenteAToken = lAlice.body.token;

    const lBob = await request(app).post('/api/auth/login').send({ email: 'bob@ufpb.br', senha: 'Senha123' });
    docenteBToken = lBob.body.token;
  });

  describe('Exclusividade de Faltas e Frequência do Docente Visitante', () => {
    it('o docente Alice (visitante) deve conseguir consultar exclusivamente as suas faltas e índices em /api/indices/me', async () => {
      const res = await request(app)
        .get('/api/indices/me')
        .set('Authorization', `Bearer ${docenteAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.docente_id).toBe(docenteAId);
      expect(res.body.total_faltas).toBe(1);
      expect(res.body.faltas_consecutivas_atuais).toBe(1);
      // Deve listar o histórico de presenças/faltas pessoais
      expect(res.body.historico_presencas).toBeDefined();
      expect(res.body.historico_presencas.length).toBe(1);
      expect(res.body.historico_presencas[0].status).toBe('FALTA');
    });

    it('o docente Bob (visitante) ao acessar /api/indices/me deve ver apenas seus dados (0 faltas), sem vazar dados de Alice', async () => {
      const res = await request(app)
        .get('/api/indices/me')
        .set('Authorization', `Bearer ${docenteBToken}`);

      expect(res.status).toBe(200);
      expect(res.body.docente_id).toBe(docenteBId);
      expect(res.body.total_faltas).toBe(0);
      expect(res.body.historico_presencas[0].status).toBe('PRESENTE');
    });

    it('visitante deve receber 403 Forbidden ao tentar acessar a lista geral de índices de todos os docentes (/api/indices)', async () => {
      const res = await request(app)
        .get('/api/indices')
        .set('Authorization', `Bearer ${docenteAToken}`);

      expect(res.status).toBe(403);
    });

    it('visitante deve receber 403 Forbidden ao tentar acessar a lista de risco geral (/api/indices/risco)', async () => {
      const res = await request(app)
        .get('/api/indices/risco')
        .set('Authorization', `Bearer ${docenteAToken}`);

      expect(res.status).toBe(403);
    });

    it('visitante deve receber 403 Forbidden ao tentar acessar relatórios analíticos (/api/relatorios/assiduidade)', async () => {
      const res = await request(app)
        .get('/api/relatorios/assiduidade')
        .set('Authorization', `Bearer ${docenteAToken}`);

      expect(res.status).toBe(403);
    });
  });

  describe('Acesso a Reuniões Marcadas e Bloqueio de Operações Administrativas', () => {
    it('visitante deve conseguir listar apenas as reuniões marcadas (status AGENDADA) do colegiado', async () => {
      const res = await request(app)
        .get('/api/reunioes')
        .set('Authorization', `Bearer ${docenteAToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      // Deve conter a reunião agendada
      const ids = res.body.map(r => r.id);
      expect(ids).toContain(reuniaoAgendadaId);
      // Para o visitante, não deve listar reuniões já concluídas nem permitir alterar
      res.body.forEach(reuniao => {
        expect(reuniao.status).toBe('AGENDADA');
      });
    });

    it('visitante recebe 403 Forbidden ao tentar criar nova reunião', async () => {
      const res = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${docenteAToken}`)
        .send({
          numero: 3,
          data: '2026-05-10',
          horario: '10:00',
          tipo: 'ORDINARIA',
          pauta: 'Tentativa Invasora',
          colegiado_id: colegiadoId
        });

      expect(res.status).toBe(403);
    });

    it('visitante recebe 403 Forbidden ao tentar atualizar reunião existente', async () => {
      const res = await request(app)
        .put(`/api/reunioes/${reuniaoAgendadaId}`)
        .set('Authorization', `Bearer ${docenteAToken}`)
        .send({ pauta: 'Alteração Não Autorizada' });

      expect(res.status).toBe(403);
    });

    it('visitante recebe 403 Forbidden ao tentar registrar presenças / chamada', async () => {
      const res = await request(app)
        .post(`/api/reunioes/${reuniaoAgendadaId}/presencas`)
        .set('Authorization', `Bearer ${docenteAToken}`)
        .send({
          presencas: [{ docente_id: docenteAId, status: 'PRESENTE' }]
        });

      expect(res.status).toBe(403);
    });

    it('visitante recebe 403 Forbidden ao tentar enviar OCR de folha de presença', async () => {
      const res = await request(app)
        .post('/api/reunioes/ocr-texto')
        .set('Authorization', `Bearer ${docenteAToken}`)
        .send({ texto: 'Ata de Reunião' });

      expect(res.status).toBe(403);
    });
  });

  describe('Acesso Completo do ADMIN', () => {
    it('admin tem acesso total a /api/indices, relatórios e controle de reuniões', async () => {
      const resIndices = await request(app)
        .get('/api/indices')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resIndices.status).toBe(200);

      const resReunioes = await request(app)
        .get('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resReunioes.status).toBe(200);
      // Admin vê todas as reuniões (tanto concluída quanto agendada)
      const ids = resReunioes.body.map(r => r.id);
      expect(ids).toContain(reuniaoAgendadaId);
      expect(ids).toContain(reuniaoConcluidaId);
    });
  });
});

