import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgrespassword@localhost:5432/spd_db',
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
