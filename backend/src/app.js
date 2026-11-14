import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import usuariosRoutes from './routes/usuariosRoutes.js';
import docentesRoutes from './routes/docentesRoutes.js';
import colegiadosRoutes from './routes/colegiadosRoutes.js';
import reunioesRoutes from './routes/reunioesRoutes.js';
import indicesRoutes from './routes/indicesRoutes.js';
import relatoriosRoutes from './routes/relatoriosRoutes.js';

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isTestEnvironment = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
const uploadsDir = isTestEnvironment
  ? path.join(__dirname, '../uploads_test')
  : path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const app = express();

app.use(cors());
app.use(express.json());
// Servir uploads de imagens e folhas de presença/atas
app.use('/uploads', express.static(uploadsDir));
app.use(express.static(uploadsDir));
// Servir frontend React buildado (dist) se existir, senão pasta frontend
const frontendDistDir = path.join(__dirname, '../../frontend/dist');
const frontendDir = fs.existsSync(frontendDistDir)
  ? frontendDistDir
  : path.join(__dirname, '../../frontend');
app.use(express.static(frontendDir));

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
