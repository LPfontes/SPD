import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import usuariosRoutes from './routes/usuariosRoutes.js';
import docentesRoutes from './routes/docentesRoutes.js';
import colegiadosRoutes from './routes/colegiadosRoutes.js';
import reunioesRoutes from './routes/reunioesRoutes.js';
import indicesRoutes from './routes/indicesRoutes.js';
import relatoriosRoutes from './routes/relatoriosRoutes.js';

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors());
app.use(express.json());
// Servir frontend se hospedado em conjunto com o backend
app.use(express.static(path.join(__dirname, '../../frontend')));

// Rotas da API REST
app.use('/api/auth', authRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/docentes', docentesRoutes);
app.use('/api/colegiados', colegiadosRoutes);
app.use('/api/reunioes', reunioesRoutes);
app.use('/api/indices', indicesRoutes);
app.use('/api/relatorios', relatoriosRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default app;
