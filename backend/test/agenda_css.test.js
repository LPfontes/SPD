import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const cssPath = path.resolve(__dirname, '../../frontend/css/agenda.css');

describe('Fase 2 - Estilos CSS da Agenda, Calendário e Modais', () => {
  const cssContent = fs.readFileSync(cssPath, 'utf-8');

  it('deve conter regras da barra de ferramentas da agenda', () => {
    expect(cssContent).toContain('.agenda-toolbar');
    expect(cssContent).toContain('.agenda-nav-group');
    expect(cssContent).toContain('.btn-agenda-nav');
    expect(cssContent).toContain('.agenda-mes-ano');
    expect(cssContent).toContain('.agenda-actions-group');
    expect(cssContent).toContain('.select-agenda-filtro');
    expect(cssContent).toContain('.btn-nova-reuniao-agenda');
  });

  it('deve conter regras da grade de 7 colunas e células do calendário', () => {
    expect(cssContent).toContain('.calendar-wrapper');
    expect(cssContent).toContain('.calendar-weekdays-header');
    expect(cssContent).toContain('grid-template-columns: repeat(7, 1fr)');
    expect(cssContent).toContain('.calendar-grid');
    expect(cssContent).toContain('.calendar-day-cell');
    expect(cssContent).toContain('.calendar-day-cell.day-outside');
    expect(cssContent).toContain('.calendar-day-cell.day-today');
    expect(cssContent).toContain('.calendar-day-number');
  });

  it('deve conter badges/pílulas de reunião e seus respectivos status', () => {
    expect(cssContent).toContain('.calendar-meeting-pill');
    expect(cssContent).toContain('.calendar-meeting-pill.status-concluida');
    expect(cssContent).toContain('.calendar-meeting-pill.status-cancelada');
    expect(cssContent).toContain('.calendar-meeting-pill.status-agendada');
  });

  it('deve conter o sistema de modais completo', () => {
    expect(cssContent).toContain('.modal-backdrop');
    expect(cssContent).toContain('.modal-backdrop.hidden');
    expect(cssContent).toContain('.modal-dialog');
    expect(cssContent).toContain('.modal-header');
    expect(cssContent).toContain('.modal-title');
    expect(cssContent).toContain('.btn-close-modal');
    expect(cssContent).toContain('.modal-body');
    expect(cssContent).toContain('.form-row-2col');
    expect(cssContent).toContain('.modal-footer');
    expect(cssContent).toContain('.detalhes-info-grid');
    expect(cssContent).toContain('.modal-pauta-box');
    expect(cssContent).toContain('.modal-quorum-grid');
  });

  it('deve conter suporte ao Modo Escuro (Dark Mode) para modais e calendário', () => {
    expect(cssContent).toContain('[data-theme="dark"] .modal-backdrop');
    expect(cssContent).toContain('[data-theme="dark"] .modal-dialog');
    expect(cssContent).toContain('[data-theme="dark"] .day-today .calendar-day-number');
  });

  it('deve conter media queries para responsividade em dispositivos móveis', () => {
    expect(cssContent).toContain('@media (max-width: 768px)');
  });

  it('deve conter estilos específicos para o Modal 4 de alteração de presenças', () => {
    expect(cssContent).toContain('.modal-dialog-large');
    expect(cssContent).toContain('.presencas-meta-banner');
    expect(cssContent).toContain('.presencas-toolbar-resumo');
    expect(cssContent).toContain('.presencas-stats-badges');
    expect(cssContent).toContain('.presenca-stat-badge');
    expect(cssContent).toContain('.modal-table-scroll');
    expect(cssContent).toContain('.btn-table-presencas');
  });
});
