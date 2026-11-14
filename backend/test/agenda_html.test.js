import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appJsxPath = path.resolve(__dirname, '../../frontend/src/App.jsx');
const agendaJsxPath = path.resolve(__dirname, '../../frontend/src/pages/AgendaPage.jsx');
const modalPresencasJsxPath = path.resolve(__dirname, '../../frontend/src/components/ModalPresencasReuniao.jsx');

describe('Fase 1 - Estrutura React da Aba de Agenda e Modais', () => {
  const appContent = fs.readFileSync(appJsxPath, 'utf-8');
  const agendaContent = fs.readFileSync(agendaJsxPath, 'utf-8');
  const modalPresencasContent = fs.readFileSync(modalPresencasJsxPath, 'utf-8');

  it('deve conter o botão de navegação da aba Agenda no header de tabs', () => {
    expect(appContent).toContain('id="btnNavAgenda"');
    expect(appContent).toContain('aria-controls="sectionAgenda"');
    expect(appContent).toContain('Agenda');
  });

  it('deve conter a seção principal da aba Agenda (sectionAgenda) com barra de ferramentas e calendário', () => {
    expect(agendaContent).toContain('id="sectionAgenda"');
    expect(agendaContent).toContain('id="btnAgendaMesAnterior"');
    expect(agendaContent).toContain('id="btnAgendaHoje"');
    expect(agendaContent).toContain('id="btnAgendaMesProximo"');
    expect(agendaContent).toContain('id="agendaTituloMesAno"');
    expect(agendaContent).toContain('id="agendaFiltroColegiado"');
    expect(agendaContent).toContain('id="btnAgendaNovaReuniao"');
    expect(agendaContent).toContain('className="calendar-weekdays-header"');
    expect(agendaContent).toContain('id="gridDiasCalendario"');
  });

  it('deve conter o modal 1: Criar / Agendar Nova Reunião com todos os campos necessários', () => {
    expect(agendaContent).toContain('id="modalNovaReuniao"');
    expect(agendaContent).toContain('id="formNovaReuniao"');
    expect(agendaContent).toContain('id="modalNovaReuniaoColegiado"');
    expect(agendaContent).toContain('id="modalNovaReuniaoNumero"');
    expect(agendaContent).toContain('id="modalNovaReuniaoTipo"');
    expect(agendaContent).toContain('id="modalNovaReuniaoData"');
    expect(agendaContent).toContain('id="modalNovaReuniaoHorario"');
    expect(agendaContent).toContain('id="modalNovaReuniaoLocalLink"');
    expect(agendaContent).toContain('id="modalNovaReuniaoPauta"');
    expect(agendaContent).toContain('id="btnSalvarNovaReuniao"');
    expect(agendaContent).toContain('id="btnFecharModalNovaReuniao"');
  });

  it('deve conter o modal 2: Visualizar / Detalhes da Reunião com os campos e botões de ação', () => {
    expect(agendaContent).toContain('id="modalDetalhesReuniao"');
    expect(agendaContent).toContain('id="detalheReuniaoTitulo"');
    expect(agendaContent).toContain('id="detalheReuniaoStatusBadge"');
    expect(agendaContent).toContain('id="detalheReuniaoColegiado"');
    expect(agendaContent).toContain('id="detalheReuniaoDataHora"');
    expect(agendaContent).toContain('id="detalheReuniaoTipo"');
    expect(agendaContent).toContain('id="detalheReuniaoLocalLink"');
    expect(agendaContent).toContain('id="detalheReuniaoPauta"');
    expect(agendaContent).toContain('id="btnExcluirReuniaoDetalhes"');
    expect(agendaContent).toContain('id="btnEditarReuniaoDetalhes"');
    expect(agendaContent).toContain('id="btnLancarPresencasDetalhes"');
    expect(agendaContent).toContain('id="btnFecharModalDetalhes"');
  });

  it('deve conter o modal 3: Editar Reunião Existente com campos de edição e status', () => {
    expect(agendaContent).toContain('id="modalEditarReuniao"');
    expect(agendaContent).toContain('id="formEditarReuniao"');
    expect(agendaContent).toContain('id="modalEditarReuniaoColegiado"');
    expect(agendaContent).toContain('id="modalEditarReuniaoNumero"');
    expect(agendaContent).toContain('id="modalEditarReuniaoTipo"');
    expect(agendaContent).toContain('id="modalEditarReuniaoData"');
    expect(agendaContent).toContain('id="modalEditarReuniaoHorario"');
    expect(agendaContent).toContain('id="modalEditarReuniaoStatus"');
    expect(agendaContent).toContain('id="modalEditarReuniaoLocalLink"');
    expect(agendaContent).toContain('id="modalEditarReuniaoPauta"');
    expect(agendaContent).toContain('id="btnSalvarEditarReuniao"');
    expect(agendaContent).toContain('id="btnFecharModalEditarReuniao"');
  });

  it('deve conter o modal 4: Alterar Lista de Presença da Reunião com tabela e ações', () => {
    expect(modalPresencasContent).toContain('id="modalPresencasReuniao"');
    expect(modalPresencasContent).toContain('id="tituloModalPresencasReuniao"');
    expect(modalPresencasContent).toContain('id="badgeModalPresencasReuniaoInfo"');
    expect(modalPresencasContent).toContain('id="modalPresencasColegiadoNome"');
    expect(modalPresencasContent).toContain('id="modalPresencasDataHora"');
    expect(modalPresencasContent).toContain('id="contadorModalPresentes"');
    expect(modalPresencasContent).toContain('id="contadorModalFaltas"');
    expect(modalPresencasContent).toContain('id="contadorModalJustificadas"');
    expect(modalPresencasContent).toContain('id="btnMarcarTodosPresentesModal"');
    expect(modalPresencasContent).toContain('id="btnMarcarTodosFaltaModal"');
    expect(modalPresencasContent).toContain('id="tbodyModalPresencas"');
    expect(modalPresencasContent).toContain('id="btnSalvarPresencasReuniao"');
    expect(modalPresencasContent).toContain('id="btnCancelarPresencasReuniao"');
  });
});
