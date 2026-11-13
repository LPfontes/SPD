import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';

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
 * e criando o usuário administrador padrão caso ainda não exista nenhum.
 */
export async function initDatabase() {
  const schemaPath = path.join(__dirname, 'init.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  await pool.query(schemaSql);

  // Garante a existência do usuário Admin padrão
  try {
    const adminCheck = await pool.query("SELECT id FROM usuario WHERE email = $1", ['admin@spd.local']);
    if (adminCheck.rows.length === 0) {
      const defaultPassword = process.env.ADMIN_DEFAULT_PASSWORD || 'admin123';
      const hash = await bcrypt.hash(defaultPassword, 10);
      await pool.query(
        `INSERT INTO usuario (nome, email, senha_hash, role)
         VALUES ($1, $2, $3, 'ADMIN')
         ON CONFLICT (email) DO NOTHING;`,
        ['Administrador do Sistema', 'admin@spd.local', hash]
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
