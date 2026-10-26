import app from './app.js';
import { initDatabase } from './db/index.js';

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    await initDatabase();
    console.log('✅ Banco de dados PostgreSQL conectado e esquemas sincronizados.');

    app.listen(PORT, () => {
      console.log(`🚀 Servidor SPD rodando com sucesso na porta ${PORT}: http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('❌ Falha ao inicializar o servidor:', err);
    process.exit(1);
  }
}

startServer();
