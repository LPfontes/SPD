import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function setupTestDatabase() {
  const rootUrl = process.env.POSTGRES_ADMIN_URL || 'postgres://postgres:postgrespassword@localhost:5432/postgres';
  const testDbName = process.env.TEST_DB_NAME || 'spd_test';

  const adminPool = new Pool({ connectionString: rootUrl });

  try {
    const checkDb = await adminPool.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [testDbName]
    );

    if (checkDb.rows.length === 0) {
      console.log(`Criando banco de dados de teste '${testDbName}'...`);
      await adminPool.query(`CREATE DATABASE ${testDbName}`);
      console.log(`Banco '${testDbName}' criado com sucesso.`);
    } else {
      console.log(`Banco '${testDbName}' já existe.`);
    }
  } finally {
    await adminPool.end();
  }

  // Inicializa o schema no banco de testes
  const testDbUrl = process.env.TEST_DATABASE_URL || `postgres://postgres:postgrespassword@localhost:5432/${testDbName}`;
  const testPool = new Pool({ connectionString: testDbUrl });

  try {
    const schemaPath = path.join(__dirname, '..', 'src', 'db', 'init.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
    await testPool.query(schemaSql);
    console.log(`Schema inicializado com sucesso em '${testDbName}'.`);
  } finally {
    await testPool.end();
  }
}

// Se executado diretamente
if (process.argv[1] && process.argv[1].endsWith('setupTestDb.js')) {
  setupTestDatabase()
    .then(() => {
      console.log('Setup do banco de testes finalizado com sucesso.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Erro ao configurar banco de testes:', err);
      process.exit(1);
    });
}
