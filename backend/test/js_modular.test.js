import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const jsDir = path.resolve(__dirname, '../../frontend/js');
const indexHtmlPath = path.resolve(__dirname, '../../frontend/index.html');

describe('Modularização de JavaScript do Frontend (ES Modules)', () => {
  it('index.html deve carregar app.js com type="module"', () => {
    const html = fs.readFileSync(indexHtmlPath, 'utf-8');
    expect(html).toContain('<script type="module" src="js/app.js"></script>');
  });

  it('app.js deve atuar como orquestrador importando e inicializando os módulos', () => {
    const appContent = fs.readFileSync(path.join(jsDir, 'app.js'), 'utf-8');
    expect(appContent).toContain("from './config.js'");
    expect(appContent).toContain("from './state.js'");
    expect(appContent).toContain("from './theme.js'");
    expect(appContent).toContain("from './navigation.js'");
    expect(appContent).toContain("from './stats.js'");
    expect(appContent).toContain("from './frequencia.js'");
    expect(appContent).toContain("from './historico.js'");
    expect(appContent).toContain("from './agenda.js'");
    expect(appContent).toContain("from './modais.js'");
    expect(appContent).toContain("from './relatorios.js'");
    expect(appContent).toContain("from './cadastros.js'");
    expect(appContent).toContain('export function initApp()');
  });

  it('config.js deve exportar constantes de API e formatadores utilitários', () => {
    const configContent = fs.readFileSync(path.join(jsDir, 'config.js'), 'utf-8');
    expect(configContent).toContain('export const API_BASE');
    expect(configContent).toContain('export function formatarUrlUpload');
    expect(configContent).toContain('export function escapeHtml');
    expect(configContent).toContain('export function normalizarDataParaIso');
    expect(configContent).toContain('export function formatarData');
  });

  it('state.js deve exportar o estado global da aplicação', () => {
    const stateContent = fs.readFileSync(path.join(jsDir, 'state.js'), 'utf-8');
    expect(stateContent).toContain('export const state = {');
    expect(stateContent).toContain('agendaMes:');
    expect(stateContent).toContain('reunioesList:');
  });

  it('theme.js deve exportar controles de tema Claro/Escuro', () => {
    const themeContent = fs.readFileSync(path.join(jsDir, 'theme.js'), 'utf-8');
    expect(themeContent).toContain('export function initTheme()');
    expect(themeContent).toContain('export function applyTheme(theme)');
  });

  it('navigation.js deve exportar o controle de abas da aplicação', () => {
    const navContent = fs.readFileSync(path.join(jsDir, 'navigation.js'), 'utf-8');
    expect(navContent).toContain('export function initNavigation()');
    expect(navContent).toContain('btnNavAgenda');
  });

  it('stats.js deve exportar o carregamento de métricas institucionais', () => {
    const statsContent = fs.readFileSync(path.join(jsDir, 'stats.js'), 'utf-8');
    expect(statsContent).toContain('export async function carregarEstatisticas()');
  });

  it('frequencia.js deve exportar o fluxo de OCR e presenças', () => {
    const freqContent = fs.readFileSync(path.join(jsDir, 'frequencia.js'), 'utf-8');
    expect(freqContent).toContain('export function initFrequenciaOcr()');
    expect(freqContent).toContain('export async function salvarImagemDocumento(');
    expect(freqContent).toContain('export function removerLinhaOcr(');
  });

  it('historico.js deve exportar a listagem de reuniões', () => {
    const histContent = fs.readFileSync(path.join(jsDir, 'historico.js'), 'utf-8');
    expect(histContent).toContain('export async function carregarHistoricoReunioes()');
  });

  it('agenda.js deve exportar controles do calendário mensal', () => {
    const agendaContent = fs.readFileSync(path.join(jsDir, 'agenda.js'), 'utf-8');
    expect(agendaContent).toContain('export function initAgenda()');
    expect(agendaContent).toContain('export async function carregarModuloAgenda()');
    expect(agendaContent).toContain('export function renderizarCalendario()');
    expect(agendaContent).toContain('export function mudarMesAgenda(');
  });

  it('modais.js deve exportar controladores dos modais de reunião', () => {
    const modaisContent = fs.readFileSync(path.join(jsDir, 'modais.js'), 'utf-8');
    expect(modaisContent).toContain('export function initModaisReuniao()');
    expect(modaisContent).toContain('export function abrirModal(');
    expect(modaisContent).toContain('export function fecharModal(');
    expect(modaisContent).toContain('export function abrirModalNovaReuniao(');
    expect(modaisContent).toContain('export async function abrirModalDetalhesReuniao(');
    expect(modaisContent).toContain('export function abrirModalEditarReuniao(');
  });

  it('relatorios.js deve exportar os relatórios analíticos de assiduidade', () => {
    const relContent = fs.readFileSync(path.join(jsDir, 'relatorios.js'), 'utf-8');
    expect(relContent).toContain('export function initRelatorios()');
    expect(relContent).toContain('export async function carregarRelatorios(');
  });

  it('cadastros.js deve exportar a gestão de colegiados e docentes', () => {
    const cadContent = fs.readFileSync(path.join(jsDir, 'cadastros.js'), 'utf-8');
    expect(cadContent).toContain('export function initModuloCadastros()');
    expect(cadContent).toContain('export async function carregarColegiados()');
    expect(cadContent).toContain('export async function carregarDocentesCadastrados()');
    expect(cadContent).toContain('export function toggleSelecaoDocente(');
  });
});
