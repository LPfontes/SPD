import bcrypt from 'bcryptjs';
import pool, { initDatabase, closeDatabase } from '../src/db/index.js';
import { recalcularIndiceDocente } from '../src/services/indicesService.js';

/**
 * Cria usuários de teste (ADMIN e VISITANTE) no banco de dados atual.
 * Idempotente: reutiliza registros existentes se os e-mails/SIAPE já existirem.
 */
export async function seedTestUsers() {
  await initDatabase();

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Garante um colegiado para vincular o docente de teste
    let colegiadoRes = await client.query(
      'SELECT id, nome FROM colegiado ORDER BY id ASC LIMIT 1'
    );
    if (colegiadoRes.rows.length === 0) {
      colegiadoRes = await client.query(
        `INSERT INTO colegiado (nome) VALUES ('Colegiado de Teste') RETURNING id, nome`
      );
    }
    const colegiado = colegiadoRes.rows[0];

    // 2. Garante um docente de teste para o perfil VISITANTE
    const siapeTeste = '9999999';
    let docenteRes = await client.query(
      'SELECT id, nome, siape, colegiado_id FROM docente WHERE siape = $1',
      [siapeTeste]
    );
    if (docenteRes.rows.length === 0) {
      docenteRes = await client.query(
        `INSERT INTO docente (nome, siape, colegiado_id)
         VALUES ($1, $2, $3)
         RETURNING id, nome, siape, colegiado_id`,
        ['Docente Visitante Teste', siapeTeste, colegiado.id]
      );
      await client.query(
        `INSERT INTO indice_faltas_docente (docente_id)
         VALUES ($1)
         ON CONFLICT (docente_id) DO NOTHING`,
        [docenteRes.rows[0].id]
      );
    }
    const docente = docenteRes.rows[0];

    // 3. Cria ou atualiza usuário ADMIN de teste
    const adminEmail = 'admin.teste@spd.local';
    const adminSenha = process.env.TEST_ADMIN_PASSWORD || 'admin123';
    const adminHash = await bcrypt.hash(adminSenha, 10);

    const adminRes = await client.query(
      `INSERT INTO usuario (nome, email, senha_hash, role, docente_id, ativo)
       VALUES ($1, $2, $3, 'ADMIN', NULL, TRUE)
       ON CONFLICT (email) DO UPDATE SET
         nome = EXCLUDED.nome,
         senha_hash = EXCLUDED.senha_hash,
         role = 'ADMIN',
         ativo = TRUE
       RETURNING id, nome, email, role, ativo`,
      ['Admin Teste', adminEmail, adminHash]
    );

    // 4. Cria ou atualiza usuário VISITANTE de teste
    const visitanteEmail = 'visitante.teste@spd.local';
    const visitanteSenha = process.env.TEST_VISITANTE_PASSWORD || 'visitante123';
    const visitanteHash = await bcrypt.hash(visitanteSenha, 10);

    const visitanteRes = await client.query(
      `INSERT INTO usuario (nome, email, senha_hash, role, docente_id, ativo)
       VALUES ($1, $2, $3, 'VISITANTE', $4, TRUE)
       ON CONFLICT (email) DO UPDATE SET
         nome = EXCLUDED.nome,
         senha_hash = EXCLUDED.senha_hash,
         role = 'VISITANTE',
         docente_id = EXCLUDED.docente_id,
         ativo = TRUE
       RETURNING id, nome, email, role, docente_id, ativo`,
      ['Docente Visitante Teste', visitanteEmail, visitanteHash, docente.id]
    );

    // 5. Cria reuniões e registros de presença de teste para o docente visitante
    const reunioesTeste = [
      {
        numero: 901,
        data: '2026-08-10',
        horario: '09:00',
        tipo: 'ORDINARIA',
        pauta: 'Aprovação do calendário acadêmico 2026.2',
        local_link: 'Sala de Reuniões 01',
        statusPresenca: 'PRESENTE',
        justificativa: null,
      },
      {
        numero: 902,
        data: '2026-09-10',
        horario: '14:00',
        tipo: 'ORDINARIA',
        pauta: 'Distribuição de encargos docentes e monitoria',
        local_link: 'https://meet.google.com/spd-teste-902',
        statusPresenca: 'JUSTIFICADA',
        justificativa: 'Participação em banca de doutorado',
      },
      {
        numero: 903,
        data: '2026-10-10',
        horario: '10:00',
        tipo: 'EXTRAORDINARIA',
        pauta: 'Revisão do projeto pedagógico do curso',
        local_link: 'Auditório Central',
        statusPresenca: 'FALTA',
        justificativa: null,
      },
      {
        numero: 904,
        data: '2026-11-10',
        horario: '15:00',
        tipo: 'ORDINARIA',
        pauta: 'Homologação de planos de ensino e TCCs',
        local_link: 'Sala de Reuniões 02',
        statusPresenca: 'FALTA',
        justificativa: null,
      },
    ];

    for (const item of reunioesTeste) {
      let reuniaoRes = await client.query(
        `SELECT id FROM reuniao WHERE colegiado_id = $1 AND numero = $2 LIMIT 1`,
        [docente.colegiado_id, item.numero]
      );

      if (reuniaoRes.rows.length === 0) {
        reuniaoRes = await client.query(
          `INSERT INTO reuniao (data, horario, numero, tipo, status, pauta, local_link, colegiado_id)
           VALUES ($1, $2, $3, $4, 'CONCLUIDA', $5, $6, $7)
           RETURNING id`,
          [
            item.data,
            item.horario,
            item.numero,
            item.tipo,
            item.pauta,
            item.local_link,
            docente.colegiado_id,
          ]
        );
      }

      const reuniaoId = reuniaoRes.rows[0].id;
      await client.query(
        `INSERT INTO presenca (docente_id, reuniao_id, status, justificativa)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (docente_id, reuniao_id) DO NOTHING`,
        [docente.id, reuniaoId, item.statusPresenca, item.justificativa]
      );
    }

    const indiceAtualizado = await recalcularIndiceDocente(client, docente.id);

    await client.query('COMMIT');

    return {
      colegiado,
      docente,
      admin: { ...adminRes.rows[0], senha: adminSenha },
      visitante: { ...visitanteRes.rows[0], senha: visitanteSenha },
      indice: indiceAtualizado,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

if (process.argv[1] && process.argv[1].endsWith('seedTestUsers.js')) {
  seedTestUsers()
    .then((res) => {
      console.log('Usuários de teste criados/atualizados com sucesso:');
      console.log('ADMIN    ->', { email: res.admin.email, senha: res.admin.senha, role: res.admin.role });
      console.log('VISITANTE->', {
        email: res.visitante.email,
        senha: res.visitante.senha,
        role: res.visitante.role,
        docente_id: res.visitante.docente_id,
      });
      console.log('ÍNDICE VISITANTE ->', res.indice);
    })
    .catch((err) => {
      console.error('Erro ao criar usuários de teste:', err);
      process.exitCode = 1;
    })
    .finally(() => closeDatabase());
}

