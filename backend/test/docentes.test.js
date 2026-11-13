import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import pool, { initDatabase, closeDatabase } from '../src/db/index.js';

describe('CRUD de Docentes (US1)', () => {
  let colegiadoId;
  let colegiadoSecundarioId;

  beforeAll(async () => {
    // Inicializa o banco de dados e cria as tabelas se ainda não existirem
    await initDatabase();

    // Garante que existem colegiados de teste disponíveis
    const col1 = await pool.query(
      `INSERT INTO colegiado (nome) VALUES ($1) 
       ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome 
       RETURNING id;`,
      ['Colegiado de Engenharia de Software']
    );
    colegiadoId = col1.rows[0].id;

    const col2 = await pool.query(
      `INSERT INTO colegiado (nome) VALUES ($1) 
       ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome 
       RETURNING id;`,
      ['Colegiado de Ciência da Computação']
    );
    colegiadoSecundarioId = col2.rows[0].id;
  });

  afterAll(async () => {
    await pool.query('DELETE FROM presenca;');
    await pool.query('DELETE FROM reuniao;');
    await pool.query('DELETE FROM docente;');
    await pool.query('DELETE FROM colegiado;');
    await closeDatabase();
  });

  beforeEach(async () => {
    // Limpa docentes antes de cada teste
    await pool.query('DELETE FROM docente;');

    // Garante que os colegiados necessários para os testes existam
    const col1 = await pool.query(
      `INSERT INTO colegiado (nome) VALUES ($1) 
       ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome 
       RETURNING id;`,
      ['Colegiado de Engenharia de Software']
    );
    colegiadoId = col1.rows[0].id;

    const col2 = await pool.query(
      `INSERT INTO colegiado (nome) VALUES ($1) 
       ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome 
       RETURNING id;`,
      ['Colegiado de Ciência da Computação']
    );
    colegiadoSecundarioId = col2.rows[0].id;
  });

  describe('POST /api/docentes - Criação de Docente', () => {
    it('deve cadastrar um novo docente com sucesso e status 201', async () => {
      const novoDocente = {
        nome: 'Prof. Alan Turing',
        siape: '1234567',
        colegiado_id: colegiadoId,
      };

      const response = await request(app)
        .post('/api/docentes')
        .send(novoDocente);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.nome).toBe(novoDocente.nome);
      expect(response.body.siape).toBe(novoDocente.siape);
      expect(response.body.colegiado_id).toBe(colegiadoId);

      // Valida se o registro foi persistido no banco
      const resDb = await pool.query('SELECT * FROM docente WHERE id = $1', [response.body.id]);
      expect(resDb.rows.length).toBe(1);

      // Valida se a linha em indice_faltas_docente foi inicializada com zeros
      const resIndice = await pool.query(
        'SELECT * FROM indice_faltas_docente WHERE docente_id = $1',
        [response.body.id]
      );
      expect(resIndice.rows.length).toBe(1);
      expect(resIndice.rows[0].total_reunioes_convocadas).toBe(0);
      expect(resIndice.rows[0].total_presencas).toBe(0);
      expect(resIndice.rows[0].total_faltas).toBe(0);
      expect(resIndice.rows[0].faltas_consecutivas_atuais).toBe(0);
      expect(resIndice.rows[0].atingiu_tres_faltas_historico).toBe(false);
      expect(Number(resIndice.rows[0].taxa_assiduidade_geral)).toBe(0);
    });

    it('deve falhar com 400 se o nome estiver ausente', async () => {
      // Sem nome
      const semNome = await request(app)
        .post('/api/docentes')
        .send({ siape: '7654321', colegiado_id: colegiadoId });
      expect(semNome.status).toBe(400);
      expect(semNome.body).toHaveProperty('error');
    });

    it('deve permitir cadastro sem valor (null) para SIAPE e colegiado caso não informados', async () => {
      const response = await request(app)
        .post('/api/docentes')
        .send({ nome: 'Prof. Sem Siape e Colegiado' });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.nome).toBe('Prof. Sem Siape e Colegiado');
      expect(response.body.siape).toBeNull();
      expect(response.body.colegiado_id).toBeNull();
    });

    it('deve rejeitar cadastro com SIAPE duplicado com status 409 (Conflict)', async () => {
      const docente1 = {
        nome: 'Prof. John von Neumann',
        siape: '9999999',
        colegiado_id: colegiadoId,
      };

      const res1 = await request(app).post('/api/docentes').send(docente1);
      expect(res1.status).toBe(201);

      // Tentativa de cadastrar outro docente com o mesmo SIAPE
      const docenteDuplicado = {
        nome: 'Outro Docente',
        siape: '9999999',
        colegiado_id: colegiadoSecundarioId,
      };

      const res2 = await request(app).post('/api/docentes').send(docenteDuplicado);
      expect(res2.status).toBe(409);
      expect(res2.body.error).toMatch(/SIAPE/i);
    });

    it('deve falhar com 400 se o colegiado_id for inexistente', async () => {
      const docenteInvalido = {
        nome: 'Prof. Sem Colegiado',
        siape: '5555555',
        colegiado_id: 999999, // ID inexistente
      };

      const response = await request(app).post('/api/docentes').send(docenteInvalido);
      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/colegiado/i);
    });

    it('deve permitir cadastrar docente criando um novo colegiado diretamente pelo seletor (normalização)', async () => {
      const docenteComNovoColegiado = {
        nome: 'Prof. Donald Knuth',
        siape: '5432109',
        novo_colegiado_nome: 'Colegiado de Inteligência Artificial',
      };

      const response = await request(app).post('/api/docentes').send(docenteComNovoColegiado);
      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('colegiado_id');

      // Verifica se o colegiado foi criado na tabela colegiado
      const colDb = await pool.query('SELECT * FROM colegiado WHERE id = $1', [response.body.colegiado_id]);
      expect(colDb.rows.length).toBe(1);
      expect(colDb.rows[0].nome).toBe('Colegiado de Inteligência Artificial');
    });

    it('deve reaproveitar colegiado existente se novo_colegiado_nome for informado com variação de caixa', async () => {
      const doc1 = await request(app).post('/api/docentes').send({
        nome: 'Docente 1',
        siape: '1010101',
        novo_colegiado_nome: 'Colegiado de Robótica',
      });
      expect(doc1.status).toBe(201);

      const doc2 = await request(app).post('/api/docentes').send({
        nome: 'Docente 2',
        siape: '2020202',
        novo_colegiado_nome: 'colegiado de robótica', // mesma entidade, outra caixa
      });
      expect(doc2.status).toBe(201);

      // Ambos devem apontar para a mesma chave estrangeira colegiado_id (3NF garantida)
      expect(doc2.body.colegiado_id).toBe(doc1.body.colegiado_id);
    });
  });

  describe('GET /api/docentes - Listagem e Filtros', () => {
    it('deve listar docentes cadastrados incluindo o nome do colegiado', async () => {
      await request(app).post('/api/docentes').send({
        nome: 'Prof. Margaret Hamilton',
        siape: '1111111',
        colegiado_id: colegiadoId,
      });

      await request(app).post('/api/docentes').send({
        nome: 'Prof. Grace Hopper',
        siape: '2222222',
        colegiado_id: colegiadoSecundarioId,
      });

      const response = await request(app).get('/api/docentes');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(2);

      const margaret = response.body.find((d) => d.siape === '1111111');
      expect(margaret).toBeDefined();
      expect(margaret.nome).toBe('Prof. Margaret Hamilton');
      expect(margaret.colegiado_nome).toBe('Colegiado de Engenharia de Software');
    });

    it('deve filtrar docentes por colegiado_id', async () => {
      await request(app).post('/api/docentes').send({
        nome: 'Prof. Margaret Hamilton',
        siape: '1111111',
        colegiado_id: colegiadoId,
      });

      await request(app).post('/api/docentes').send({
        nome: 'Prof. Grace Hopper',
        siape: '2222222',
        colegiado_id: colegiadoSecundarioId,
      });

      const response = await request(app).get(`/api/docentes?colegiado_id=${colegiadoSecundarioId}`);
      expect(response.status).toBe(200);
      expect(response.body.length).toBe(1);
      expect(response.body[0].siape).toBe('2222222');
      expect(response.body[0].nome).toBe('Prof. Grace Hopper');
    });

    it('deve buscar docentes por termo de busca (nome ou siape)', async () => {
      await request(app).post('/api/docentes').send({
        nome: 'Prof. Edsger Dijkstra',
        siape: '3333333',
        colegiado_id: colegiadoId,
      });

      await request(app).post('/api/docentes').send({
        nome: 'Prof. Barbara Liskov',
        siape: '4444444',
        colegiado_id: colegiadoId,
      });

      // Busca por parte do nome
      const resNome = await request(app).get('/api/docentes?search=Liskov');
      expect(resNome.status).toBe(200);
      expect(resNome.body.length).toBe(1);
      expect(resNome.body[0].nome).toBe('Prof. Barbara Liskov');

      // Busca por SIAPE
      const resSiape = await request(app).get('/api/docentes?search=3333333');
      expect(resSiape.status).toBe(200);
      expect(resSiape.body.length).toBe(1);
      expect(resSiape.body[0].nome).toBe('Prof. Edsger Dijkstra');
    });
  });

  describe('GET /api/docentes/:id - Consulta por ID', () => {
    it('deve retornar os detalhes do docente com status 200', async () => {
      const criado = await request(app).post('/api/docentes').send({
        nome: 'Prof. Donald Knuth',
        siape: '8888888',
        colegiado_id: colegiadoId,
      });

      const response = await request(app).get(`/api/docentes/${criado.body.id}`);
      expect(response.status).toBe(200);
      expect(response.body.id).toBe(criado.body.id);
      expect(response.body.nome).toBe('Prof. Donald Knuth');
      expect(response.body.siape).toBe('8888888');
      expect(response.body.colegiado_nome).toBe('Colegiado de Engenharia de Software');
    });

    it('deve retornar 404 para docente inexistente', async () => {
      const response = await request(app).get('/api/docentes/999999');
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });

    it('deve retornar 400 para ID inválido', async () => {
      const response = await request(app).get('/api/docentes/abc');
      expect(response.status).toBe(400);
    });
  });

  describe('PUT /api/docentes/:id - Atualização de Docente', () => {
    it('deve atualizar com sucesso nome, colegiado e siape do docente', async () => {
      const criado = await request(app).post('/api/docentes').send({
        nome: 'Prof. Claude Shannon',
        siape: '7777777',
        colegiado_id: colegiadoId,
      });

      const dadosAtualizados = {
        nome: 'Prof. Claude Elwood Shannon',
        siape: '7777778',
        colegiado_id: colegiadoSecundarioId,
      };

      const response = await request(app)
        .put(`/api/docentes/${criado.body.id}`)
        .send(dadosAtualizados);

      expect(response.status).toBe(200);
      expect(response.body.nome).toBe(dadosAtualizados.nome);
      expect(response.body.siape).toBe(dadosAtualizados.siape);
      expect(response.body.colegiado_id).toBe(colegiadoSecundarioId);
    });

    it('deve retornar 404 ao tentar atualizar docente inexistente', async () => {
      const response = await request(app)
        .put('/api/docentes/999999')
        .send({ nome: 'Nome Qualquer', siape: '1010101', colegiado_id: colegiadoId });

      expect(response.status).toBe(404);
    });

    it('deve rejeitar atualização com SIAPE que já pertence a outro docente (409)', async () => {
      const doc1 = await request(app).post('/api/docentes').send({
        nome: 'Docente Um',
        siape: '1112223',
        colegiado_id: colegiadoId,
      });

      const doc2 = await request(app).post('/api/docentes').send({
        nome: 'Docente Dois',
        siape: '4445556',
        colegiado_id: colegiadoId,
      });

      // Tenta atualizar doc2 para o mesmo SIAPE de doc1
      const response = await request(app)
        .put(`/api/docentes/${doc2.body.id}`)
        .send({ nome: 'Docente Dois Atualizado', siape: '1112223', colegiado_id: colegiadoId });

      expect(response.status).toBe(409);
      expect(response.body.error).toMatch(/SIAPE/i);
    });
  });

  describe('DELETE /api/docentes/:id - Exclusão de Docente', () => {
    it('deve excluir o docente e remover registro de indice_faltas_docente em cascata', async () => {
      const criado = await request(app).post('/api/docentes').send({
        nome: 'Prof. Tim Berners-Lee',
        siape: '6666666',
        colegiado_id: colegiadoId,
      });

      const docId = criado.body.id;

      const deleteRes = await request(app).delete(`/api/docentes/${docId}`);
      expect([200, 204]).toContain(deleteRes.status);

      // Confirma que não existe mais na tabela docente
      const resDoc = await pool.query('SELECT * FROM docente WHERE id = $1', [docId]);
      expect(resDoc.rows.length).toBe(0);

      // Confirma que o índice de faltas foi removido em cascata
      const resIndice = await pool.query(
        'SELECT * FROM indice_faltas_docente WHERE docente_id = $1',
        [docId]
      );
      expect(resIndice.rows.length).toBe(0);
    });

    it('deve retornar 404 ao tentar excluir docente inexistente', async () => {
      const response = await request(app).delete('/api/docentes/999999');
      expect(response.status).toBe(404);
    });
  });

  describe('Operações em Massa de Docentes (/api/docentes/em-massa)', () => {
    it('deve atualizar o colegiado de múltiplos docentes em massa com sucesso', async () => {
      const d1 = await request(app).post('/api/docentes').send({
        nome: 'Docente Massa 1',
        siape: '9991111',
        colegiado_id: colegiadoId,
      });
      const d2 = await request(app).post('/api/docentes').send({
        nome: 'Docente Massa 2',
        siape: '9992222',
        colegiado_id: colegiadoId,
      });

      const response = await request(app)
        .patch('/api/docentes/em-massa/colegiado')
        .send({
          ids: [d1.body.id, d2.body.id],
          colegiado_id: colegiadoSecundarioId,
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('total', 2);

      // Confirma no banco que ambos foram atualizados para o colegiado secundário
      const check = await pool.query(
        'SELECT id, colegiado_id FROM docente WHERE id IN ($1, $2)',
        [d1.body.id, d2.body.id]
      );
      expect(check.rows).toHaveLength(2);
      expect(check.rows[0].colegiado_id).toBe(colegiadoSecundarioId);
      expect(check.rows[1].colegiado_id).toBe(colegiadoSecundarioId);
    });

    it('deve desvincular o colegiado (definir como null) em massa', async () => {
      const d1 = await request(app).post('/api/docentes').send({
        nome: 'Docente Sem Colegiado 1',
        siape: '9993333',
        colegiado_id: colegiadoId,
      });

      const response = await request(app)
        .patch('/api/docentes/em-massa/colegiado')
        .send({
          ids: [d1.body.id],
          colegiado_id: null,
        });

      expect(response.status).toBe(200);
      const check = await pool.query('SELECT colegiado_id FROM docente WHERE id = $1', [d1.body.id]);
      expect(check.rows[0].colegiado_id).toBeNull();
    });

    it('deve rejeitar atualização em massa sem lista de IDs', async () => {
      const response = await request(app)
        .patch('/api/docentes/em-massa/colegiado')
        .send({ ids: [], colegiado_id: colegiadoId });

      expect(response.status).toBe(400);
    });

    it('deve excluir múltiplos docentes em massa com sucesso', async () => {
      const d1 = await request(app).post('/api/docentes').send({
        nome: 'Docente Para Excluir 1',
        siape: '8881111',
      });
      const d2 = await request(app).post('/api/docentes').send({
        nome: 'Docente Para Excluir 2',
        siape: '8882222',
      });

      const response = await request(app)
        .post('/api/docentes/em-massa/excluir')
        .send({ ids: [d1.body.id, d2.body.id] });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('total', 2);

      const check = await pool.query(
        'SELECT id FROM docente WHERE id IN ($1, $2)',
        [d1.body.id, d2.body.id]
      );
      expect(check.rows).toHaveLength(0);
    });
  });

  describe('Usuário vinculado automático e login por SIAPE', () => {
    it('deve criar usuário VISITANTE com senha aleatória e email opcional, permitindo login pelo SIAPE', async () => {
      const createRes = await request(app)
        .post('/api/docentes')
        .send({
          nome: 'Docente Login SIAPE',
          siape: '7771234',
          colegiado_id: colegiadoId,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.senha_provisoria).toBeTruthy();
      expect(createRes.body.usuario).toBeTruthy();
      expect(createRes.body.usuario.email).toBeNull();
      expect(createRes.body.usuario.role).toBe('VISITANTE');
      expect(createRes.body.usuario.ativo).toBe(true);

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: '7771234',
          senha: createRes.body.senha_provisoria,
        });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.token).toBeTruthy();
      expect(loginRes.body.usuario.role).toBe('VISITANTE');
      expect(loginRes.body.usuario.siape).toBe('7771234');
      expect(loginRes.body.usuario.docente_id).toBe(createRes.body.id);

      await pool.query('DELETE FROM usuario WHERE id = $1', [createRes.body.usuario.id]);
    });

    it('deve permitir ao ADM atualizar email, senha, role e ativo do usuário via PUT /api/docentes/:id', async () => {
      const createRes = await request(app)
        .post('/api/docentes')
        .send({
          nome: 'Docente Edicao Usuario',
          siape: '7775678',
          colegiado_id: colegiadoId,
        });

      expect(createRes.status).toBe(201);
      const docenteId = createRes.body.id;

      const updateRes = await request(app)
        .put(`/api/docentes/${docenteId}`)
        .send({
          nome: 'Docente Edicao Usuario Atualizado',
          siape: '7775678',
          colegiado_id: colegiadoId,
          usuario_email: 'docente.editado@ufpb.br',
          usuario_senha: 'NovaSenha123!',
          usuario_role: 'ADMIN',
          usuario_ativo: true,
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.usuario_email).toBe('docente.editado@ufpb.br');
      expect(updateRes.body.usuario_role).toBe('ADMIN');
      expect(updateRes.body.usuario_ativo).toBe(true);

      const getRes = await request(app).get(`/api/docentes/${docenteId}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.usuario_email).toBe('docente.editado@ufpb.br');
      expect(getRes.body.usuario_role).toBe('ADMIN');
      expect(getRes.body.usuario_ativo).toBe(true);

      const loginByEmailRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'docente.editado@ufpb.br',
          senha: 'NovaSenha123!',
        });

      expect(loginByEmailRes.status).toBe(200);
      expect(loginByEmailRes.body.usuario.role).toBe('ADMIN');

      const loginBySiapeRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: '7775678',
          senha: 'NovaSenha123!',
        });

      expect(loginBySiapeRes.status).toBe(200);
      expect(loginBySiapeRes.body.usuario.email).toBe('docente.editado@ufpb.br');

      await pool.query('DELETE FROM usuario WHERE id = $1', [createRes.body.usuario.id]);
    });
  });
});
