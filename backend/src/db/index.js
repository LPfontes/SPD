import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carrega backend/.env (independente do cwd) e .env da raiz se existir
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const { Pool } = pg;

const isTestEnvironment = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

const testDbUrl = process.env.TEST_DATABASE_URL || 'postgres://postgres:postgrespassword@localhost:5432/spd_test';
const devDbUrl = process.env.DATABASE_URL || 'postgres://postgres:postgrespassword@localhost:5432/spd_db';

// Em testes, força SEMPRE o banco de teste (spd_test), prevenindo qualquer acesso ao banco de desenvolvimento
const connectionString = isTestEnvironment ? testDbUrl : devDbUrl;

// Trava estrita de segurança: se estiver em ambiente de teste, exige que o banco seja de teste
if (isTestEnvironment && !connectionString.toLowerCase().includes('test')) {
  throw new Error(`[SEGURANÇA] Bloqueio preventivo: Tentativa de executar testes fora do banco de testes: ${connectionString}`);
}

export const pool = new Pool({
  connectionString,
});

/**
 * Inicializa o banco de dados executando o schema SQL (init.sql)
 * e criando o usuário administrador padrão caso ainda não exista nenhum.
 */
export async function initDatabase() {
  const schemaPath = path.join(__dirname, 'init.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  await pool.query(schemaSql);

  // Garante a existência do usuário Admin definido nas variáveis de ambiente
  try {
    const adminName = (process.env.ADMIN_NAME || 'Administrador do Sistema').trim();
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@spd.local').trim().toLowerCase();
    const adminPassword =
      process.env.ADMIN_PASSWORD || process.env.ADMIN_DEFAULT_PASSWORD || 'admin123';

    const adminCheck = await pool.query('SELECT id FROM usuario WHERE LOWER(email) = $1', [
      adminEmail,
    ]);
    if (adminCheck.rows.length === 0) {
      const hash = await bcrypt.hash(adminPassword, 10);
      await pool.query(
        `INSERT INTO usuario (nome, email, senha_hash, role, ativo)
         VALUES ($1, $2, $3, 'ADMIN', true)
         ON CONFLICT (email) DO NOTHING;`,
        [adminName, adminEmail, hash]
      );
    } else if (!isTestEnvironment && process.env.ADMIN_SYNC_ON_START === 'true') {
      const hash = await bcrypt.hash(adminPassword, 10);
      await pool.query(
        `UPDATE usuario
         SET nome = $1, senha_hash = $2, role = 'ADMIN', ativo = true, updated_at = CURRENT_TIMESTAMP
         WHERE id = $3`,
        [adminName, hash, adminCheck.rows[0].id]
      );
    }
  } catch (err) {
    // Caso a tabela ainda esteja sendo criada em concorrência
    console.error('Aviso ao inicializar administrador padrão:', err.message);
  }
}

/**
 * Fecha o pool de conexões
 */
export async function closeDatabase() {
  await pool.end();
}

export default pool;
