import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const cssDir = path.resolve(__dirname, '../../frontend/css');

describe('Modularização de CSS do Frontend', () => {
  it('style.css deve importar todos os 7 módulos via @import', () => {
    const styleContent = fs.readFileSync(path.join(cssDir, 'style.css'), 'utf-8');
    expect(styleContent).toContain("@import './base.css';");
    expect(styleContent).toContain("@import './layout.css';");
    expect(styleContent).toContain("@import './tabelas.css';");
    expect(styleContent).toContain("@import './frequencia.css';");
    expect(styleContent).toContain("@import './agenda.css';");
    expect(styleContent).toContain("@import './relatorios.css';");
    expect(styleContent).toContain("@import './cadastros.css';");
  });

  it('base.css deve conter tokens :root, dark mode e reset global', () => {
    const baseContent = fs.readFileSync(path.join(cssDir, 'base.css'), 'utf-8');
    expect(baseContent).toContain(':root');
    expect(baseContent).toContain('--primary-blue: #284977;');
    expect(baseContent).toContain('[data-theme="dark"]');
    expect(baseContent).toContain('body {');
  });

  it('layout.css deve conter header, hero grid de abas, stats e utilitários', () => {
    const layoutContent = fs.readFileSync(path.join(cssDir, 'layout.css'), 'utf-8');
    expect(layoutContent).toContain('.app-header');
    expect(layoutContent).toContain('.hero-actions-grid');
    expect(layoutContent).toContain('.stats-grid');
    expect(layoutContent).toContain('.tabs-container');
    expect(layoutContent).toContain('.btn-primary');
    expect(layoutContent).toContain('.btn-secondary');
    expect(layoutContent).toContain('.hidden');
  });

  it('tabelas.css deve conter tabelas minimalistas e badges', () => {
    const tabelasContent = fs.readFileSync(path.join(cssDir, 'tabelas.css'), 'utf-8');
    expect(tabelasContent).toContain('.table-responsive');
    expect(tabelasContent).toContain('.table-minimal');
    expect(tabelasContent).toContain('.badge-text');
    expect(tabelasContent).toContain('.badge-presente');
    expect(tabelasContent).toContain('.btn-table-action');
  });

  it('frequencia.css deve conter opções de OCR, split view e conferência', () => {
    const freqContent = fs.readFileSync(path.join(cssDir, 'frequencia.css'), 'utf-8');
    expect(freqContent).toContain('.frequencia-options-grid');
    expect(freqContent).toContain('.ocr-split-view');
    expect(freqContent).toContain('.ocr-preview-img');
    expect(freqContent).toContain('.ocr-metadata-toolbar');
    expect(freqContent).toContain('.ocr-batch-toolbar');
    expect(freqContent).toContain('.ocr-footer-actions');
  });

  it('agenda.css deve conter toolbar, calendário e modais', () => {
    const agendaContent = fs.readFileSync(path.join(cssDir, 'agenda.css'), 'utf-8');
    expect(agendaContent).toContain('.agenda-toolbar');
    expect(agendaContent).toContain('.calendar-wrapper');
    expect(agendaContent).toContain('.calendar-grid');
    expect(agendaContent).toContain('.calendar-meeting-pill');
    expect(agendaContent).toContain('.modal-backdrop');
    expect(agendaContent).toContain('.modal-dialog');
  });

  it('relatorios.css deve conter filtros e indicadores analíticos', () => {
    const relatoriosContent = fs.readFileSync(path.join(cssDir, 'relatorios.css'), 'utf-8');
    expect(relatoriosContent).toContain('.filtros-toolbar');
    expect(relatoriosContent).toContain('.btn-filtrar-action');
    expect(relatoriosContent).toContain('.td-critica-risco');
  });

  it('cadastros.css deve conter gestão de colegiados, docentes e barra em massa', () => {
    const cadastrosContent = fs.readFileSync(path.join(cssDir, 'cadastros.css'), 'utf-8');
    expect(cadastrosContent).toContain('.cadastros-container');
    expect(cadastrosContent).toContain('.gestao-card');
    expect(cadastrosContent).toContain('.docente-form-card');
    expect(cadastrosContent).toContain('.barra-massa-docentes');
  });
});
