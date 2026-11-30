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
import {
  extrairCabecalho,
  extrairLinhasDocentes,
  classificarAssinaturaOcr,
  limparNomeOcr,
  repararNumeroOrdemOcr,
  repararSiapeOcr,
  reconciliarComBanco,
  normalizarTexto,
  decomporTabelaEmPartes,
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

    it('deve reconhecer a letra F isolada ou a palavra FALTA/AUSENTE na coluna de assinatura como FALTA e Justificado/Férias como JUSTIFICADA', () => {
      const linhas = [
        '09 Gracimary Alves Teixeira 1839262 F',
        '13 Joana Darc Lyra Batista 1135972 F.',
        '15 Kalina Costa de Oliveira Dias 1562296 FALTA',
        '17 Márcia Rique Carício 17342046 | F',
        '20 Mariza de Oliveira Pinheiro 707226 AUSENTE',
        '04 Anne Karoline Cândido Araújo 1063380 Justificado',
        '20 Nathalia Costa Gonzaga Saraiva 1173648 FÉRIAS',
      ];

      const resultado = extrairLinhasDocentes(linhas);
      expect(resultado).toHaveLength(7);

      expect(resultado[0].status_sugerido).toBe('FALTA');
      expect(resultado[1].status_sugerido).toBe('FALTA');
      expect(resultado[2].status_sugerido).toBe('FALTA');
      expect(resultado[3].status_sugerido).toBe('FALTA');
      expect(resultado[4].status_sugerido).toBe('FALTA');

      expect(resultado[5].status_sugerido).toBe('JUSTIFICADA');
      expect(resultado[5].justificativa).toBe('JUSTIFICADO');

      expect(resultado[6].status_sugerido).toBe('JUSTIFICADA');
      expect(resultado[6].justificativa).toBe('FÉRIAS');

      // Valida unitariamente classificarAssinaturaOcr
      expect(classificarAssinaturaOcr('F').status_sugerido).toBe('FALTA');
      expect(classificarAssinaturaOcr('f').status_sugerido).toBe('FALTA');
      expect(classificarAssinaturaOcr('FALTA').status_sugerido).toBe('FALTA');
      expect(classificarAssinaturaOcr('falta').status_sugerido).toBe('FALTA');
      expect(classificarAssinaturaOcr('| F').status_sugerido).toBe('FALTA');
    });

    it('deve processar o conjunto completo oficial de 25 docentes e 2 TAEs fornecido pelo usuário', () => {
      const textoOficial = `
N. NOME   SIAPE ASSINATURA      
01 Andréa Mendes Araújo 17467132  
02 Ângela Amorim de Araújo 25260118  
03 Anna Cláudia Freire de Araújo Patrício 1048500  
04 Anne Karoline Cândido Araújo 1063380  
05 Betânia Maria Pereira dos Santos 23007873 AFASTAMENTO 
06 Eugênio de Carvalho Saraiva 1226923  
07 Fernanda Maria Chianca da Silva 22226989  
08 Flavia Danielli Martins Lima 1356768  
09 Gracimary Alves Teixeira 1839262  
10 Ivanilda Lacerda Pedrosa 14205471  
11 Ismênia Mangueira Soares 2675125  
12 Jairo de Pontes Gomes 2638277  
13 Joana Darc Lyra Batista 1135972  
14 Juliana Nunes Abath Cananéa  - 
15 Kalina Costa de Oliveira Dias 1562296  
16 Marcella Costa Souto Duarte 30466608  
17 Márcia Rique Carício 17342046  
18 Márcia Virgínia Di Lorenzo Florêncio 24727926  
19 Maria Aparecida Tavares Fialho Bezerra 50269  
20 Mariza de Oliveira Pinheiro 707226  
21 Marisa Demarzo 1303611  
22 Nathalia Costa Gonzaga Saraiva 1173648  
23 Sandra Cristina Moraes de Souza 1739342   
24 Simone Helena dos Santos Oliveira 1222702   
25 Verbena  Santos Araújo 1056859  
 
TÉCNICOS-ADMINISTRATIVO  NOME/SIAPE ASSINATURA TÉCNICO EM ENFERMAGEM Aline Paiva Feitosa  - 1759079  
TÉCNICO EM CUIDADOS DE IDOSOS Liana Oliveira Biam - 1761550
      `;

      const linhas = normalizarTexto(textoOficial);
      const resultado = extrairLinhasDocentes(linhas);

      expect(resultado.length).toBe(27); // 25 docentes + 2 TAEs

      // Primeiro docente
      expect(resultado[0].nome_lido).toBe('Andréa Mendes Araújo');
      expect(resultado[0].siape_lido).toBe('17467132');

      // Betânia: AFASTAMENTO -> JUSTIFICADA
      const betania = resultado.find((d) => d.siape_lido === '23007873');
      expect(betania).toBeDefined();
      expect(betania.status_sugerido).toBe('JUSTIFICADA');
      expect(betania.justificativa).toBe('AFASTAMENTO');

      // Juliana (sem número siape, apenas traço '-')
      const juliana = resultado.find((d) => d.nome_lido.includes('Juliana Nunes'));
      expect(juliana).toBeDefined();
      expect(juliana.siape_lido).toBeNull();
      expect(juliana.status_sugerido).toBe('FALTA');

      // Verbena (último docente da lista regular)
      const verbena = resultado.find((d) => d.siape_lido === '1056859');
      expect(verbena).toBeDefined();
      expect(verbena.nome_lido).toBe('Verbena Santos Araújo');

      // TAEs
      const aline = resultado.find((d) => d.siape_lido === '1759079');
      expect(aline).toBeDefined();
      expect(aline.nome_lido).toBe('Aline Paiva Feitosa');

      const liana = resultado.find((d) => d.siape_lido === '1761550');
      expect(liana).toBeDefined();
      expect(liana.nome_lido).toBe('Liana Oliveira Biam');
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

      const response = await request(app)
        .post('/api/reunioes/ocr-texto')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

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

      // Deve separar reconhecidos e nao_encontrados para a tela de conferência
      expect(response.body.reconhecidos.length).toBe(2);
      expect(response.body.nao_encontrados.length).toBe(0);
    });

    it('deve listar docentes lidos mas não encontrados no banco no array nao_encontrados para evitar falso positivo', async () => {
      const payload = {
        colegiado_id: colegiadoId,
        texto: `
          01 Andréa Mendes Araújo 17467132 Assinatura
          99 Docente Desconhecido OCR 88887777 Assinatura
        `,
      };

      const response = await request(app)
        .post('/api/reunioes/ocr-texto')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(response.status).toBe(200);
      expect(response.body.total_reconhecidos).toBe(1);
      expect(response.body.total_nao_encontrados).toBe(1);

      // Verifica o docente não encontrado com a opção de adicionar
      expect(response.body.nao_encontrados[0].nome_lido).toBe('Docente Desconhecido OCR');
      expect(response.body.nao_encontrados[0].siape).toBe('88887777');
      expect(response.body.nao_encontrados[0].cadastrado_no_sistema).toBe(false);
    });

    it('POST /api/docentes/confirmar-ocr - deve cadastrar o docente não encontrado no banco pelo OCR', async () => {
      const response = await request(app).post('/api/docentes/confirmar-ocr').send({
        nome: 'Prof. Adicionado Pelo OCR',
        siape: '99887766',
        colegiado_id: colegiadoId,
      });

      expect(response.status).toBe(201);
      expect(response.body.docente).toHaveProperty('id');
      expect(response.body.docente.nome).toBe('Prof. Adicionado Pelo OCR');
      expect(response.body.docente.siape).toBe('99887766');

      // Verifica que o índice de faltas foi inicializado
      const indRes = await pool.query('SELECT * FROM indice_faltas_docente WHERE docente_id = $1', [
        response.body.docente.id,
      ]);
      expect(indRes.rows.length).toBe(1);
    });

    it('POST /api/reunioes/ocr-frequencia - deve retornar 400 se nenhum arquivo for anexado', async () => {
      const response = await request(app)
        .post('/api/reunioes/ocr-frequencia')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('repararSiapeOcr e Decomposição de Células', () => {
    it('deve corrigir substituições clássicas de caracteres de OCR em SIAPEs', () => {
      expect(repararSiapeOcr('TO7226')).toBe('707226'); // T->7, O->0
      expect(repararSiapeOcr('S0269')).toBe('50269');   // S->5
      expect(repararSiapeOcr('l048500')).toBe('1048500'); // l->1
      expect(repararSiapeOcr('2526O718')).toBe('25260718'); // O->0
      expect(repararSiapeOcr('17467l32')).toBe('17467132'); // l->1
      expect(repararSiapeOcr('17467132')).toBe('17467132'); // já limpo
      expect(repararSiapeOcr('abc')).toBeNull(); // inválido
    });

    it('extrairLinhasDocentes deve extrair e reparar SIAPE de linhas como Mariza de Oliveira Pinheiro TO7226', () => {
      const linhas = [
        '20 Mariza de Oliveira Pinheiro TO7226',
        '19 Maria Aparecida Tavares Fialho Bezerra S0269',
      ];
      const resultado = extrairLinhasDocentes(linhas);

      expect(resultado).toHaveLength(2);
      expect(resultado[0].nome_lido).toBe('Mariza de Oliveira Pinheiro');
      expect(resultado[0].siape_lido).toBe('707226');
      expect(resultado[1].nome_lido).toBe('Maria Aparecida Tavares Fialho Bezerra');
      expect(resultado[1].siape_lido).toBe('50269');
    });

    it('deve remover delimitadores verticais (|) dos nomes extraídos do OCR', () => {
      const linhasComPipe = [
        '02 | Ângela Amorim de Araújo 25260118',
        '03 | Anna Cláudia Freire de Araújo Patrício 1048500',
        '05 | Betânia Maria Pereira dos Santos 23007873 AFASTAMENTO',
        '| 10 | Ivanilda Lacerda Pedrosa | 14205471 |',
      ];
      const resultado = extrairLinhasDocentes(linhasComPipe);

      expect(resultado).toHaveLength(4);
      expect(resultado[0].nome_lido).toBe('Ângela Amorim de Araújo');
      expect(resultado[0].siape_lido).toBe('25260118');
      expect(resultado[1].nome_lido).toBe('Anna Cláudia Freire de Araújo Patrício');
      expect(resultado[2].nome_lido).toBe('Betânia Maria Pereira dos Santos');
      expect(resultado[3].nome_lido).toBe('Ivanilda Lacerda Pedrosa');
      expect(resultado[3].siape_lido).toBe('14205471');

      // Teste direto da função utilitária limparNomeOcr
      expect(limparNomeOcr('| Ângela Amorim de Araújo')).toBe('Ângela Amorim de Araújo');
      expect(limparNomeOcr('| Anna Cláudia Freire de Araújo Patrício |')).toBe('Anna Cláudia Freire de Araújo Patrício');
      expect(limparNomeOcr('  Verbena Santos Araújo  ')).toBe('Verbena Santos Araújo');
    });

    it('deve remover infecção da coluna de numeração ruidosa (Ol, O8, 01) do nome', () => {
      const linhasComRuidoNumerico = [
        'Ol Andréa Mendes Araújo 17467132',
        'O8 Flavia Danielli Martins Lima 1356768',
      ];
      const resultado = extrairLinhasDocentes(linhasComRuidoNumerico);

      expect(resultado).toHaveLength(2);
      expect(resultado[0].ordem).toBe(1);
      expect(resultado[0].nome_lido).toBe('Andréa Mendes Araújo');
      expect(resultado[0].siape_lido).toBe('17467132');

      expect(resultado[1].ordem).toBe(8);
      expect(resultado[1].nome_lido).toBe('Flavia Danielli Martins Lima');
      expect(resultado[1].siape_lido).toBe('1356768');

      // Teste direto da função utilitária limparNomeOcr com infecção numérica
      expect(limparNomeOcr('Ol Andréa Mendes Araújo')).toBe('Andréa Mendes Araújo');
      expect(limparNomeOcr('O8 Flavia Danielli Martins Lima')).toBe('Flavia Danielli Martins Lima');
      expect(limparNomeOcr('01 Andréa Mendes Araújo')).toBe('Andréa Mendes Araújo');
      expect(limparNomeOcr('Olívia Castro')).toBe('Olívia Castro');
    });

    it('decomporTabelaEmPartes deve decompor a tabela em partes e células por linha', async () => {
      const gradeMock = {
        gradeDetectada: true,
        colunas: {
          borda_esquerda: 50,
          ordem: { x1: 50, x2: 100 },
          nome: { x1: 100, x2: 400 },
          siape: { x1: 400, x2: 470 },
          assinatura: { x1: 470, x2: 580 },
          borda_direita: 580,
        },
        divisoriasHorizontais: [150, 180, 210, 240],
        assinaturasPorLinha: [
          { densidade_tinta: 15.0, tem_assinatura: true },
          { densidade_tinta: 0.0, tem_assinatura: false },
          { densidade_tinta: 12.0, tem_assinatura: true },
        ],
      };

      // Cria um buffer de imagem sintética para teste
      const sharp = (await import('sharp')).default;
      const imgBuffer = await sharp({
        create: { width: 640, height: 400, channels: 3, background: { r: 255, g: 255, b: 255 } },
      }).png().toBuffer();

      const decomp = await decomporTabelaEmPartes(imgBuffer, gradeMock);

      expect(decomp.tabelaDetectada).toBe(true);
      expect(decomp.totalLinhas).toBe(3);
      expect(decomp.totalCelulas).toBe(12); // 3 linhas * 4 colunas
      expect(decomp.partes).toBeDefined();
      expect(decomp.partes.coluna_siape.left).toBe(400);
      expect(decomp.celulasPorLinha[0].celulas.ordem).toBeDefined();
      expect(decomp.celulasPorLinha[0].celulas.nome).toBeDefined();
      expect(decomp.celulasPorLinha[0].celulas.siape).toBeDefined();
      expect(decomp.celulasPorLinha[0].celulas.assinatura.tem_assinatura).toBe(true);
      expect(decomp.celulasPorLinha[1].celulas.assinatura.tem_assinatura).toBe(false);
    });
  });
});
