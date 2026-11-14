import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const srcDir = path.resolve(__dirname, '../../frontend/src');
const indexHtmlPath = path.resolve(__dirname, '../../frontend/index.html');

describe('Modularização React do Frontend (Vite + ES Modules)', () => {
  it('index.html deve carregar a raiz React (/src/main.jsx) com type="module"', () => {
    const html = fs.readFileSync(indexHtmlPath, 'utf-8');
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('<script type="module" src="/src/main.jsx"></script>');
  });

  it('main.jsx deve inicializar ThemeProvider, AuthProvider e App', () => {
    const mainContent = fs.readFileSync(path.join(srcDir, 'main.jsx'), 'utf-8');
    expect(mainContent).toContain("from './context/ThemeContext.jsx'");
    expect(mainContent).toContain("from './context/AuthContext.jsx'");
    expect(mainContent).toContain("from './App.jsx'");
  });

  it('App.jsx deve importar componentes e páginas por domínio', () => {
    const appContent = fs.readFileSync(path.join(srcDir, 'App.jsx'), 'utf-8');
    expect(appContent).toContain("from './components/Header.jsx'");
    expect(appContent).toContain("from './components/LoginScreen.jsx'");
    expect(appContent).toContain("from './components/StatsGrid.jsx'");
    expect(appContent).toContain("from './components/AvisosJustificativas.jsx'");
    expect(appContent).toContain("from './pages/FrequenciaPage.jsx'");
    expect(appContent).toContain("from './pages/PresencasPage.jsx'");
    expect(appContent).toContain("from './pages/AgendaPage.jsx'");
    expect(appContent).toContain("from './pages/RelatoriosPage.jsx'");
    expect(appContent).toContain("from './pages/CadastrosPage.jsx'");
    expect(appContent).toContain("from './pages/VisitanteMinhasFaltasPage.jsx'");
    expect(appContent).toContain("from './pages/VisitanteReunioesPage.jsx'");
  });

  it('services/api.js deve exportar constantes de API, authFetch e formatadores utilitários', () => {
    const apiContent = fs.readFileSync(path.join(srcDir, 'services/api.js'), 'utf-8');
    expect(apiContent).toContain('export const API_BASE');
    expect(apiContent).toContain('export async function authFetch');
    expect(apiContent).toContain('export function formatarUrlUpload');
    expect(apiContent).toContain('export function normalizarDataParaIso');
    expect(apiContent).toContain('export function formatarData');
    expect(apiContent).toContain('export function aplicarMascaraDataValor');
  });

  it('context/ThemeContext.jsx e context/AuthContext.jsx devem exportar seus providers e hooks', () => {
    const themeContent = fs.readFileSync(path.join(srcDir, 'context/ThemeContext.jsx'), 'utf-8');
    const authContent = fs.readFileSync(path.join(srcDir, 'context/AuthContext.jsx'), 'utf-8');
    expect(themeContent).toContain('export function ThemeProvider');
    expect(themeContent).toContain('export function useTheme');
    expect(authContent).toContain('export function AuthProvider');
    expect(authContent).toContain('export function useAuth');
  });
});
