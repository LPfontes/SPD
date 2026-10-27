import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const htmlPath = path.resolve(__dirname, '../../frontend/index.html');

describe('Fase 1 - Estrutura HTML da Aba de Agenda e Modais', () => {
  const htmlContent = fs.readFileSync(htmlPath, 'utf-8');

  it('deve conter o botão de navegação da aba Agenda no header de tabs', () => {
    expect(htmlContent).toContain('id="btnNavAgenda"');
    expect(htmlContent).toContain('aria-controls="sectionAgenda"');
    expect(htmlContent).toContain('>Agenda<');
  });

  it('deve conter a seção principal da aba Agenda (sectionAgenda) com barra de ferramentas e calendário', () => {
    expect(htmlContent).toContain('id="sectionAgenda"');
    expect(htmlContent).toContain('id="btnAgendaMesAnterior"');
    expect(htmlContent).toContain('id="btnAgendaHoje"');
    expect(htmlContent).toContain('id="btnAgendaMesProximo"');
    expect(htmlContent).toContain('id="agendaTituloMesAno"');
    expect(htmlContent).toContain('id="agendaFiltroColegiado"');
    expect(htmlContent).toContain('id="btnAgendaNovaReuniao"');
    expect(htmlContent).toContain('class="calendar-weekdays-header"');
    expect(htmlContent).toContain('id="gridDiasCalendario"');
  });

  it('deve conter o modal 1: Criar / Agendar Nova Reunião com todos os campos necessários', () => {
    expect(htmlContent).toContain('id="modalNovaReuniao"');
    expect(htmlContent).toContain('id="formNovaReuniao"');
    expect(htmlContent).toContain('id="modalNovaReuniaoColegiado"');
    expect(htmlContent).toContain('id="modalNovaReuniaoNumero"');
    expect(htmlContent).toContain('id="modalNovaReuniaoTipo"');
    expect(htmlContent).toContain('id="modalNovaReuniaoData"');
    expect(htmlContent).toContain('id="modalNovaReuniaoHorario"');
    expect(htmlContent).toContain('id="modalNovaReuniaoLocalLink"');
    expect(htmlContent).toContain('id="modalNovaReuniaoPauta"');
    expect(htmlContent).toContain('id="btnSalvarNovaReuniao"');
    expect(htmlContent).toContain('id="btnFecharModalNovaReuniao"');
  });

  it('deve conter o modal 2: Visualizar / Detalhes da Reunião com os campos e botões de ação', () => {
    expect(htmlContent).toContain('id="modalDetalhesReuniao"');
    expect(htmlContent).toContain('id="detalheReuniaoTitulo"');
    expect(htmlContent).toContain('id="detalheReuniaoStatusBadge"');
    expect(htmlContent).toContain('id="detalheReuniaoColegiado"');
    expect(htmlContent).toContain('id="detalheReuniaoDataHora"');
    expect(htmlContent).toContain('id="detalheReuniaoTipo"');
    expect(htmlContent).toContain('id="detalheReuniaoLocalLink"');
    expect(htmlContent).toContain('id="detalheReuniaoPauta"');
    expect(htmlContent).toContain('id="btnExcluirReuniaoDetalhes"');
    expect(htmlContent).toContain('id="btnEditarReuniaoDetalhes"');
    expect(htmlContent).toContain('id="btnLancarPresencasDetalhes"');
    expect(htmlContent).toContain('id="btnFecharModalDetalhes"');
  });

  it('deve conter o modal 3: Editar Reunião Existente com campos de edição e status', () => {
    expect(htmlContent).toContain('id="modalEditarReuniao"');
    expect(htmlContent).toContain('id="formEditarReuniao"');
    expect(htmlContent).toContain('id="modalEditarReuniaoId"');
    expect(htmlContent).toContain('id="modalEditarReuniaoColegiado"');
    expect(htmlContent).toContain('id="modalEditarReuniaoNumero"');
    expect(htmlContent).toContain('id="modalEditarReuniaoTipo"');
    expect(htmlContent).toContain('id="modalEditarReuniaoData"');
    expect(htmlContent).toContain('id="modalEditarReuniaoHorario"');
    expect(htmlContent).toContain('id="modalEditarReuniaoStatus"');
    expect(htmlContent).toContain('id="modalEditarReuniaoLocalLink"');
    expect(htmlContent).toContain('id="modalEditarReuniaoPauta"');
    expect(htmlContent).toContain('id="btnSalvarEdicaoReuniao"');
    expect(htmlContent).toContain('id="btnFecharModalEditar"');
  });

  it('deve conter o modal 4: Alterar Lista de Presença da Reunião com tabela e ações', () => {
    expect(htmlContent).toContain('id="modalPresencasReuniao"');
    expect(htmlContent).toContain('id="tituloModalPresencas"');
    expect(htmlContent).toContain('id="badgeModalPresencasReuniaoInfo"');
    expect(htmlContent).toContain('id="modalPresencasColegiadoNome"');
    expect(htmlContent).toContain('id="modalPresencasDataHora"');
    expect(htmlContent).toContain('id="statPresencasTotal"');
    expect(htmlContent).toContain('id="statPresencasPresentes"');
    expect(htmlContent).toContain('id="statPresencasFaltas"');
    expect(htmlContent).toContain('id="statPresencasJustificadas"');
    expect(htmlContent).toContain('id="btnMarcarTodosPresentes"');
    expect(htmlContent).toContain('id="btnMarcarTodasFaltas"');
    expect(htmlContent).toContain('id="tbodyModalPresencas"');
    expect(htmlContent).toContain('id="btnSalvarPresencasReuniao"');
    expect(htmlContent).toContain('id="btnCancelarPresencasReuniao"');
  });
});
