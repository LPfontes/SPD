import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app from '../src/app.js';
import pool from '../src/db/index.js';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../src/middlewares/authMiddleware.js';

const adminToken = jwt.sign(
  { id: 1, nome: 'Admin Teste', email: 'admin@spd.local', role: 'ADMIN', docente_id: null },
  JWT_SECRET,
  { expiresIn: '1h' }
);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const agendaPagePath = path.resolve(__dirname, '../../frontend/src/pages/AgendaPage.jsx');
const appJsxPath = path.resolve(__dirname, '../../frontend/src/App.jsx');

describe('Fase 4 - Modais de Reunião (Criar, Acessar/Detalhes e Editar) e Integração API', () => {
  const agendaContent = fs.readFileSync(agendaPagePath, 'utf-8');
  const appContent = fs.readFileSync(appJsxPath, 'utf-8');
  let colegiadoTesteId;

  beforeAll(async () => {
    // Garante um colegiado existente no banco de testes
    const colRes = await pool.query(
      `INSERT INTO colegiado (nome) VALUES ('Colegiado Teste Agenda') 
       ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome 
       RETURNING id`
    );
    colegiadoTesteId = colRes.rows[0].id;
  });

  afterAll(async () => {
    if (colegiadoTesteId) {
      await pool.query('DELETE FROM presenca WHERE reuniao_id IN (SELECT id FROM reuniao WHERE colegiado_id = $1)', [colegiadoTesteId]);
      await pool.query('DELETE FROM reuniao WHERE colegiado_id = $1', [colegiadoTesteId]);
      await pool.query('DELETE FROM docente WHERE colegiado_id = $1', [colegiadoTesteId]);
      await pool.query('DELETE FROM colegiado WHERE id = $1', [colegiadoTesteId]);
    }
    await pool.end();
  });

  describe('Verificação de Código Frontend (AgendaPage.jsx)', () => {
    it('deve conter os estados e funções de controle dos modais', () => {
      expect(agendaContent).toContain('modalNovaAberto');
      expect(agendaContent).toContain('reuniaoDetalhes');
      expect(agendaContent).toContain('modalEditarAberto');
      expect(agendaContent).toContain('abrirModalNova');
    });

    it('deve conter a lógica do Modal 1: Criar / Agendar Nova Reunião', () => {
      expect(agendaContent).toContain('function abrirModalNova(');
      expect(agendaContent).toContain('async function salvarNovaReuniao(');
      expect(agendaContent).toContain("method: 'POST'");
      expect(agendaContent).toContain('modalNovaReuniaoColegiado');
      expect(agendaContent).toContain('modalNovaReuniaoNumero');
      expect(agendaContent).toContain('modalNovaReuniaoData');
      expect(agendaContent).toContain('modalNovaReuniaoHorario');
    });

    it('deve alternar para a aba Frequência ao acionar Lançar Presenças na Agenda', () => {
      expect(appContent).toContain('handleLancarPresencasDaAgenda');
      expect(appContent).toContain("setTabAdmin('frequencia')");
      expect(agendaContent).toContain('onLancarPresencasReuniao');
    });

    it('deve conter a lógica do Modal 2: Visualizar / Acessar Reunião', () => {
      expect(agendaContent).toContain('async function abrirDetalhes(');
      expect(agendaContent).toContain('detalheReuniaoTitulo');
      expect(agendaContent).toContain('detalheReuniaoStatusBadge');
      expect(agendaContent).toContain('detalheReuniaoPauta');
      expect(agendaContent).toContain('async function excluirReuniao(');
      expect(agendaContent).toContain('function handleLancarPresencas(');
    });

    it('deve conter a lógica do Modal 3: Editar Reunião Existente', () => {
      expect(agendaContent).toContain('function abrirEdicao(');
      expect(agendaContent).toContain('async function salvarEdicaoReuniao(');
      expect(agendaContent).toContain("method: 'PUT'");
      expect(agendaContent).toContain('modalEditarReuniaoStatus');
    });
  });

  describe('Integração de Fluxo Completo de API dos Modais', () => {
    let reuniaoCriadaId;

    it('1. Deve criar uma reunião com sucesso (Fluxo do Modal 1: POST /api/reunioes)', async () => {
      const payloadNovaReuniao = {
        colegiado_id: colegiadoTesteId,
        numero: 999,
        tipo: 'ORDINARIA',
        data: '2026-10-30',
        horario: '10:00',
        status: 'AGENDADA',
        local_link: 'https://meet.google.com/spd-teste',
        pauta: 'Pauta inicial de alinhamento para a agenda.'
      };

      const res = await request(app)
        .post('/api/reunioes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payloadNovaReuniao);

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.numero).toBe(999);
      expect(res.body.status).toBe('AGENDADA');
      reuniaoCriadaId = res.body.id;
    });

    it('2. Deve obter os detalhes completos da reunião (Fluxo do Modal 2: GET /api/reunioes/:id)', async () => {
      const res = await request(app)
        .get(`/api/reunioes/${reuniaoCriadaId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(reuniaoCriadaId);
      expect(res.body.numero).toBe(999);
      expect(res.body.local_link).toBe('https://meet.google.com/spd-teste');
      expect(res.body.pauta).toBe('Pauta inicial de alinhamento para a agenda.');
      expect(res.body).toHaveProperty('quorum');
    });

    it('3. Deve editar dados da reunião (Fluxo do Modal 3: PUT /api/reunioes/:id)', async () => {
      const payloadEdicao = {
        colegiado_id: colegiadoTesteId,
        numero: 999,
        tipo: 'EXTRAORDINARIA',
        data: '2026-10-31',
        horario: '15:30',
        status: 'CONCLUIDA',
        local_link: 'Sala 305 - Bloco Central',
        pauta: 'Pauta atualizada com deliberações finais.'
      };

      const res = await request(app)
        .put(`/api/reunioes/${reuniaoCriadaId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payloadEdicao);

      expect(res.status).toBe(200);
      expect(res.body.tipo).toBe('EXTRAORDINARIA');
      expect(res.body.status).toBe('CONCLUIDA');
      expect(res.body.local_link).toBe('Sala 305 - Bloco Central');
      expect(res.body.pauta).toBe('Pauta atualizada com deliberações finais.');
    });

    it('4. Deve excluir a reunião com sucesso (Fluxo de Exclusão do Modal 2: DELETE /api/reunioes/:id)', async () => {
      const res = await request(app)
        .delete(`/api/reunioes/${reuniaoCriadaId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);

      // Confirma que não existe mais
      const checkRes = await request(app)
        .get(`/api/reunioes/${reuniaoCriadaId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(checkRes.status).toBe(404);
    });
  });
});
