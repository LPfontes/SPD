import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import pool, { initDatabase, closeDatabase } from '../src/db/index.js';
import {
  extrairCabecalho,
  extrairLinhasDocentes,
  reconciliarComBanco,
} from '../src/services/ocrService.js';

describe('Serviço de OCR e Processamento de Frequência (src/services/ocrService.js)', () => {
  let colegiadoId;
  let docente1Id;
  let docente2Id;

  beforeAll(async () => {
    await initDatabase();
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    await pool.query('DELETE FROM presenca;');
    await pool.query('DELETE FROM reuniao;');
    await pool.query('DELETE FROM docente;');
    await pool.query('DELETE FROM colegiado;');

    const colRes = await pool.query(
      'INSERT INTO colegiado (nome) VALUES ($1) RETURNING id;',
      ['Colegiado de Enfermagem e Saúde']
    );
    colegiadoId = colRes.rows[0].id;

    const d1 = await pool.query(
      'INSERT INTO docente (nome, siape, colegiado_id) VALUES ($1, $2, $3) RETURNING id;',
      ['Andréa Mendes Araújo', '17467132', colegiadoId]
    );
    docente1Id = d1.rows[0].id;

    const d2 = await pool.query(
      'INSERT INTO docente (nome, siape, colegiado_id) VALUES ($1, $2, $3) RETURNING id;',
      ['Betânia Maria Pereira dos Santos', '23007873', colegiadoId]
    );
    docente2Id = d2.rows[0].id;
  });

  describe('extrairCabecalho', () => {
    it('deve extrair com precisão número, tipo, data e horário do documento real da UFPB', () => {
      const textoDocumento = `
        UNIVERSIDADE FEDERAL DA PARAÍBA
        CENTRO PROFISSIONAL E TECNOLÓGICO
        ESCOLA TÉCNICA DE SAÚDE
        DEPARTAMENTO DE REGISTRO, PROMOÇÃO E ASSISTÊNCIA À SAÚDE

        FREQUÊNCIA DO COLEGIADO DO DEPARTAMENTO DE REGISTRO (DRPAS)

        31ª Reunião Ordinária
        Dia 16/10/2026 às 14h
        PRESENCIAL
      `;

      const cabecalho = extrairCabecalho(textoDocumento);

      expect(cabecalho.numero).toBe(31);
      expect(cabecalho.tipo).toBe('ORDINARIA');
      expect(cabecalho.data).toBe('2026-10-16');
      expect(cabecalho.horario).toBe('14:00');
    });

    it('deve identificar tipo EXTRAORDINARIA e horários fracionados', () => {
      const texto = `
        12a Reunião Extraordinária
        10/11/2026 às 09h30
      `;

      const cabecalho = extrairCabecalho(texto);

      expect(cabecalho.numero).toBe(12);
      expect(cabecalho.tipo).toBe('EXTRAORDINARIA');
      expect(cabecalho.data).toBe('2026-11-10');
      expect(cabecalho.horario).toBe('09:30');
    });
  });

  describe('extrairLinhasDocentes', () => {
    it('deve classificar presença, falta e afastamento conforme as colunas do documento', () => {
      const linhas = [
        '01 Andréa Mendes Araújo 17467132 AndreaAraujoAssinatura',
        '02 Ângela Amorim de Araújo 25260118',
        '05 Betânia Maria Pereira dos Santos 23007873 AFASTAMENTO',
        '06 Eugênio de Carvalho Saraiva 1226923 RubricaManuscrita',
        '08 Flavia Danielli Martins Lima 1356768 -',
      ];

      const resultado = extrairLinhasDocentes(linhas);

      expect(resultado.length).toBe(5);

      // Docente com assinatura -> PRESENTE
      expect(resultado[0].nome_lido).toBe('Andréa Mendes Araújo');
      expect(resultado[0].siape_lido).toBe('17467132');
      expect(resultado[0].status_sugerido).toBe('PRESENTE');

      // Docente sem nada na assinatura -> FALTA
      expect(resultado[1].nome_lido).toBe('Ângela Amorim de Araújo');
      expect(resultado[1].siape_lido).toBe('25260118');
      expect(resultado[1].status_sugerido).toBe('FALTA');

      // Docente com AFASTAMENTO -> JUSTIFICADA
      expect(resultado[2].nome_lido).toBe('Betânia Maria Pereira dos Santos');
      expect(resultado[2].siape_lido).toBe('23007873');
      expect(resultado[2].status_sugerido).toBe('JUSTIFICADA');
      expect(resultado[2].justificativa).toBe('AFASTAMENTO');

      // Docente com traço '-' -> FALTA
      expect(resultado[4].status_sugerido).toBe('FALTA');
    });
  });

  describe('reconciliarComBanco', () => {
    it('deve cruzar os dados lidos com a base SQL pelo SIAPE', async () => {
      const itensExtraidos = [
        {
          nome_lido: 'Andréa Mendes Araújo',
          siape_lido: '17467132',
          status_sugerido: 'PRESENTE',
          justificativa: null,
        },
        {
          nome_lido: 'Betânia Maria Pereira dos Santos',
          siape_lido: '23007873',
          status_sugerido: 'JUSTIFICADA',
          justificativa: 'AFASTAMENTO',
        },
        {
          nome_lido: 'Docente Não Cadastrado',
          siape_lido: '99998888',
          status_sugerido: 'FALTA',
          justificativa: null,
        },
      ];

      const reconciliados = await reconciliarComBanco(itensExtraidos, colegiadoId);

      expect(reconciliados.length).toBe(3);

      // Docente 1 encontrado
      expect(reconciliados[0].docente_id).toBe(docente1Id);
      expect(reconciliados[0].cadastrado_no_sistema).toBe(true);
      expect(reconciliados[0].colegiado_nome).toBe('Colegiado de Enfermagem e Saúde');
      expect(reconciliados[0].status).toBe('PRESENTE');

      // Docente 2 encontrado
      expect(reconciliados[1].docente_id).toBe(docente2Id);
      expect(reconciliados[1].cadastrado_no_sistema).toBe(true);
      expect(reconciliados[1].status).toBe('JUSTIFICADA');

      // Docente 3 não cadastrado
      expect(reconciliados[2].docente_id).toBeNull();
      expect(reconciliados[2].cadastrado_no_sistema).toBe(false);
    });
  });

  describe('Endpoints HTTP de OCR (/api/reunioes/ocr-*)', () => {
    it('POST /api/reunioes/ocr-texto - deve processar texto OCR e reconciliar com o banco', async () => {
      const payload = {
        colegiado_id: colegiadoId,
        texto: `
          UNIVERSIDADE FEDERAL DA PARAÍBA
          31ª Reunião Ordinária
          Dia 16/10/2026 às 14h

          01 Andréa Mendes Araújo 17467132 Assinatura
          05 Betânia Maria Pereira dos Santos 23007873 AFASTAMENTO
        `,
      };

      const response = await request(app).post('/api/reunioes/ocr-texto').send(payload);

      expect(response.status).toBe(200);
      expect(response.body.sucesso).toBe(true);
      expect(response.body.cabecalho.numero).toBe(31);
      expect(response.body.cabecalho.data).toBe('2026-10-16');
      expect(response.body.presencas.length).toBe(2);

      const andrea = response.body.presencas.find((p) => p.siape === '17467132');
      expect(andrea.status).toBe('PRESENTE');
      expect(andrea.docente_id).toBe(docente1Id);

      const betania = response.body.presencas.find((p) => p.siape === '23007873');
      expect(betania.status).toBe('JUSTIFICADA');
      expect(betania.justificativa).toBe('AFASTAMENTO');
      expect(betania.docente_id).toBe(docente2Id);
    });

    it('POST /api/reunioes/ocr-frequencia - deve retornar 400 se nenhum arquivo for anexado', async () => {
      const response = await request(app).post('/api/reunioes/ocr-frequencia');
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });
});
