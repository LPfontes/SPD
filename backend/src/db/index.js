import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
 */
export async function initDatabase() {
  const schemaPath = path.join(__dirname, 'init.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  await pool.query(schemaSql);
}

/**
 * Fecha o pool de conexões
 */
export async function closeDatabase() {
  await pool.end();
}

export default pool;
