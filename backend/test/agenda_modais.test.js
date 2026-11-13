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
const modaisJsPath = path.resolve(__dirname, '../../frontend/js/modais.js');

describe('Fase 4 - Modais de Reunião (Criar, Acessar/Detalhes e Editar) e Integração API', () => {
  const appJsContent = fs.readFileSync(modaisJsPath, 'utf-8');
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

  describe('Verificação de Código Frontend (app.js)', () => {
    it('deve conter as funções de controle e ciclo de vida dos modais', () => {
      expect(appJsContent).toContain('function abrirModal(modalId)');
      expect(appJsContent).toContain('function fecharModal(modalId)');
      expect(appJsContent).toContain('function initModaisReuniao()');
    });

    it('deve conter suporte a fechar modais com tecla Escape e clique no backdrop', () => {
      expect(appJsContent).toContain("e.key === 'Escape'");
      expect(appJsContent).toContain('fecharModal(\'modalNovaReuniao\')');
      expect(appJsContent).toContain('fecharModal(\'modalDetalhesReuniao\')');
      expect(appJsContent).toContain('fecharModal(\'modalEditarReuniao\')');
    });

    it('deve conter a lógica do Modal 1: Criar / Agendar Nova Reunião', () => {
      expect(appJsContent).toContain('function abrirModalNovaReuniao(');
      expect(appJsContent).toContain('async function salvarNovaReuniao(');
      expect(appJsContent).toContain("method: 'POST'");
      expect(appJsContent).toContain('modalNovaReuniaoColegiado');
      expect(appJsContent).toContain('modalNovaReuniaoNumero');
      expect(appJsContent).toContain('modalNovaReuniaoData');
      expect(appJsContent).toContain('modalNovaReuniaoHorario');
    });

    it('deve alternar para a tab da agenda ao acionar btnNovaReuniaoManual e ao salvarNovaReuniao', () => {
      // Verifica transição para a agenda no clique do botão manual
      expect(appJsContent).toContain("btnNovaManual.addEventListener('click'");
      expect(appJsContent).toContain("document.getElementById('btnNavAgenda')");
      // Verifica transição para a agenda ao salvar
      expect(appJsContent).toMatch(/salvarNovaReuniao[\s\S]*?document\.getElementById\('btnNavAgenda'\)/);
    });

    it('deve conter a lógica do Modal 2: Visualizar / Acessar Reunião', () => {
      expect(appJsContent).toContain('async function abrirModalDetalhesReuniao(');
      expect(appJsContent).toContain('detalheReuniaoTitulo');
      expect(appJsContent).toContain('detalheReuniaoStatusBadge');
      expect(appJsContent).toContain('detalheReuniaoPauta');
      expect(appJsContent).toContain('async function excluirReuniaoSelecionada(');
      expect(appJsContent).toContain('function lancarPresencasReuniao(');
    });

    it('deve conter a lógica do Modal 3: Editar Reunião Existente', () => {
      expect(appJsContent).toContain('function abrirModalEditarReuniao(');
      expect(appJsContent).toContain('async function salvarEdicaoReuniao(');
      expect(appJsContent).toContain("method: 'PUT'");
      expect(appJsContent).toContain('modalEditarReuniaoStatus');
      expect(appJsContent).toContain('modalEditarReuniaoId');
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
