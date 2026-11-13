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
  token: typeof localStorage !== 'undefined' ? localStorage.getItem('spd_token') || null : null,
  usuario: typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem('spd_usuario') || 'null') : null,
};
