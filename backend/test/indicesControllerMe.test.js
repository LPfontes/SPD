import { describe, it, expect, vi, beforeEach } from 'vitest';
import indicesController from '../src/controllers/indicesController.js';
import pool from '../src/db/index.js';

vi.mock('../src/db/index.js', () => ({
  default: {
    query: vi.fn(),
  },
}));

describe('indicesController.getMe (Exclusividade do Docente Visitante)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deve retornar 400 se o usuário autenticado não tiver docente_id associado', async () => {
    const req = { usuario: { id: 1, role: 'ADMIN', docente_id: null } };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await indicesController.getMe(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringMatching(/docente associado/i) }));
  });

  it('deve retornar exclusivamente as faltas, taxa e histórico de presenças do docente autenticado', async () => {
    const docenteId = 7;
    const req = { usuario: { id: 12, role: 'VISITANTE', docente_id: docenteId } };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    // 1ª query: busca índice consolidado do docente
    pool.query.mockResolvedValueOnce({
      rows: [
        {
          docente_id: docenteId,
          nome: 'Prof. Roberto',
          siape: '7654321',
          total_reunioes_convocadas: 4,
          total_presencas: 2,
          total_faltas: 2,
          faltas_consecutivas_atuais: 2,
          taxa_assiduidade_geral: 50.0,
          em_situacao_risco: true,
        },
      ],
    });

    // 2ª query: busca histórico de presenças daquele docente
    pool.query.mockResolvedValueOnce({
      rows: [
        {
          presenca_id: 1,
          status: 'FALTA',
          justificativa: 'Não compareceu',
          reuniao_numero: 2,
        },
        {
          presenca_id: 2,
          status: 'PRESENTE',
          justificativa: null,
          reuniao_numero: 1,
        },
      ],
    });

    await indicesController.getMe(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.json.mock.calls[0][0];
    expect(body.docente_id).toBe(docenteId);
    expect(body.total_faltas).toBe(2);
    expect(body.faltas_consecutivas_atuais).toBe(2);
    expect(body.em_situacao_risco).toBe(true);
    expect(body.historico_presencas).toHaveLength(2);
    expect(body.historico_presencas[0].status).toBe('FALTA');
  });
});

