/**
 * SPD - Estado Global da Aplicação em Sessão
 */

export const state = {
  colegiadoId: null,
  colegiadosList: [],
  colegiadoDetectadoNome: null,
  ocrResultado: null,
  ocrImagemBackendUrl: null,
  docentesList: [],
  docentesCadastradosList: [],
  docentesSelecionados: new Set(),
  reunioesList: [],
  indicesList: [],
  agendaMes: new Date().getMonth(),
  agendaAno: new Date().getFullYear(),
  agendaColegiadoId: '',
  agendaReuniaoSelecionada: null,
};
