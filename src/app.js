import express from 'express';
import cors from 'cors';
import docentesRoutes from './routes/docentesRoutes.js';
import colegiadosRoutes from './routes/colegiadosRoutes.js';
import reunioesRoutes from './routes/reunioesRoutes.js';
import indicesRoutes from './routes/indicesRoutes.js';
import relatoriosRoutes from './routes/relatoriosRoutes.js';

const app = express();

app.use(cors());
app.use(express.json());

// Rotas da API REST
app.use('/api/docentes', docentesRoutes);
app.use('/api/colegiados', colegiadosRoutes);
app.use('/api/reunioes', reunioesRoutes);
app.use('/api/indices', indicesRoutes);
app.use('/api/relatorios', relatoriosRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default app;
