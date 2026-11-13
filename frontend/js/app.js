/**
 * SPD - Sistema de Gestão de Assiduidade de Colegiado
 * Frontend Entry Point (Módulo Principal)
 * Diretrizes: Minimalista, Sem Ícones, Sólido (Sem Glassmorphism), Dark/White Mode
 */

import { BACKEND_BASE, API_BASE, formatarUrlUpload, escapeHtml, formatarData, formatarDataParaBr, normalizarDataParaIso } from './config.js';
import { state } from './state.js';
import { initTheme, applyTheme } from './theme.js';
import { initNavigation } from './navigation.js';
import { carregarEstatisticas } from './stats.js';
import { initFrequenciaOcr, removerLinhaOcr, salvarImagemDocumento } from './frequencia.js';
import { carregarHistoricoReunioes } from './historico.js';
import { initAgenda, carregarModuloAgenda, carregarReunioesAgenda, mudarMesAgenda, irParaHojeAgenda, renderizarCalendario } from './agenda.js';
import { initModaisReuniao, abrirModal, fecharModal, abrirModalNovaReuniao, salvarNovaReuniao, abrirModalDetalhesReuniao, abrirModalEditarReuniao, salvarEdicaoReuniao, excluirReuniaoSelecionada, lancarPresencasReuniao } from './modais.js';
import { initRelatorios, carregarRelatorios } from './relatorios.js';
import { 
  initModuloCadastros, carregarModuloCadastros, carregarColegiados, carregarColegiadosCadastrados,
  salvarNovoColegiado, editarColegiado, excluirColegiado, carregarDocentesCadastrados,
  abrirFormDocente, fecharFormDocente, abrirEdicaoDocente, salvarDocenteGestao,
  excluirDocenteGestao, toggleSelecaoDocente, toggleTodosDocentesGestao,
  desmarcarTodosDocentesGestao, aplicarMassaColegiadoDocentes, excluirMassaDocentes 
} from './cadastros.js';
import {
  authFetch, initAuth, verificarSessao, abrirModalLogin, fecharModalLogin, fazerLogout,
  carregarMinhasFaltas, carregarReunioesAgendadasDocente, carregarSelectDocentes, carregarListaUsuarios
} from './auth.js';

// Reexportações para módulos externos ou testes
export {
  BACKEND_BASE, API_BASE, state,
  formatarUrlUpload, escapeHtml, formatarData, formatarDataParaBr, normalizarDataParaIso,
  initTheme, applyTheme, initNavigation, carregarEstatisticas,
  initFrequenciaOcr, removerLinhaOcr, salvarImagemDocumento,
  carregarHistoricoReunioes,
  initAgenda, carregarModuloAgenda, carregarReunioesAgenda, mudarMesAgenda, irParaHojeAgenda, renderizarCalendario,
  initModaisReuniao, abrirModal, fecharModal, abrirModalNovaReuniao, salvarNovaReuniao, abrirModalDetalhesReuniao, abrirModalEditarReuniao, salvarEdicaoReuniao, excluirReuniaoSelecionada, lancarPresencasReuniao,
  initRelatorios, carregarRelatorios,
  initModuloCadastros, carregarModuloCadastros, carregarColegiados, carregarColegiadosCadastrados,
  salvarNovoColegiado, editarColegiado, excluirColegiado, carregarDocentesCadastrados,
  abrirFormDocente, fecharFormDocente, abrirEdicaoDocente, salvarDocenteGestao,
  excluirDocenteGestao, toggleSelecaoDocente, toggleTodosDocentesGestao,
  desmarcarTodosDocentesGestao, aplicarMassaColegiadoDocentes, excluirMassaDocentes,
  authFetch, initAuth, verificarSessao, abrirModalLogin, fecharModalLogin, fazerLogout,
  carregarMinhasFaltas, carregarReunioesAgendadasDocente, carregarSelectDocentes, carregarListaUsuarios
};

// Vinculação ao objeto global window para acionamento por botões HTML inline e compatibilidade de testes
if (typeof window !== 'undefined') {
  window.state = state;
  window.formatarUrlUpload = formatarUrlUpload;
  window.escapeHtml = escapeHtml;
  window.formatarData = formatarData;
  window.normalizarDataParaIso = normalizarDataParaIso;

  // Funções da Agenda e Modais
  window.carregarModuloAgenda = carregarModuloAgenda;
  window.mudarMesAgenda = mudarMesAgenda;
  window.irParaHojeAgenda = irParaHojeAgenda;
  window.renderizarCalendario = renderizarCalendario;
  window.abrirModal = abrirModal;
  window.fecharModal = fecharModal;
  window.abrirModalNovaReuniao = abrirModalNovaReuniao;
  window.abrirModalDetalhesReuniao = abrirModalDetalhesReuniao;
  window.abrirModalEditarReuniao = abrirModalEditarReuniao;

  // Funções de Cadastros e Gestão em Massa
  window.editarColegiado = editarColegiado;
  window.excluirColegiado = excluirColegiado;
  window.abrirEdicaoDocente = abrirEdicaoDocente;
  window.excluirDocenteGestao = excluirDocenteGestao;
  window.toggleSelecaoDocente = toggleSelecaoDocente;
  window.removerLinhaOcr = removerLinhaOcr;
  window.salvarImagemDocumento = salvarImagemDocumento;
  window.salvarImagemPresenca = salvarImagemDocumento;

  // Funções de Autenticação
  window.abrirModalLogin = abrirModalLogin;
  window.fecharModalLogin = fecharModalLogin;
  window.fazerLogout = fazerLogout;
}

// ============================================================================
// INICIALIZAÇÃO DA APLICAÇÃO
// ============================================================================
export function initApp() {
  initTheme();
  initNavigation();
  initAuth();
  initFrequenciaOcr();
  initRelatorios();
  initModuloCadastros();
  initAgenda();
  initModaisReuniao();
  carregarColegiados();
  verificarSessao();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
}
