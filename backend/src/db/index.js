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

const defaultDbUrl = isTestEnvironment
  ? 'postgres://postgres:postgrespassword@localhost:5432/spd_test'
  : 'postgres://postgres:postgrespassword@localhost:5432/spd_db';

const connectionString = isTestEnvironment
  ? (process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || defaultDbUrl)
  : (process.env.DATABASE_URL || defaultDbUrl);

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
