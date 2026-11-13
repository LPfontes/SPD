/**
 * SPD - Agenda de Reuniões e Calendário Mensal
 */

import { API_BASE, escapeHtml, normalizarDataParaIso } from './config.js';
import { state } from './state.js';
import { authFetch } from './auth.js';
import { abrirModalDetalhesReuniao, abrirModalNovaReuniao } from './modais.js';

export const MESES_NOMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export function initAgenda() {
  const btnAnterior = document.getElementById('btnAgendaMesAnterior');
  const btnProximo = document.getElementById('btnAgendaMesProximo');
  const btnHoje = document.getElementById('btnAgendaHoje');
  const filtroCol = document.getElementById('agendaFiltroColegiado');

  if (btnAnterior) {
    btnAnterior.addEventListener('click', () => mudarMesAgenda(-1));
  }
  if (btnProximo) {
    btnProximo.addEventListener('click', () => mudarMesAgenda(1));
  }
  if (btnHoje) {
    btnHoje.addEventListener('click', irParaHojeAgenda);
  }
  if (filtroCol) {
    filtroCol.addEventListener('change', (e) => {
      state.agendaColegiadoId = e.target.value;
      carregarReunioesAgenda();
    });
  }
}

export async function carregarModuloAgenda() {
  // Popula o select de colegiado da agenda
  const filtroCol = document.getElementById('agendaFiltroColegiado');
  if (filtroCol) {
    const valorAtual = state.agendaColegiadoId;
    let optionsHtml = '<option value="">Todos os Colegiados</option>';
    state.colegiadosList.forEach((col) => {
      optionsHtml += `<option value="${col.id}" ${String(col.id) === String(valorAtual) ? 'selected' : ''}>${escapeHtml(col.nome)}</option>`;
    });
    filtroCol.innerHTML = optionsHtml;
  }

  await carregarReunioesAgenda();
}

export async function carregarReunioesAgenda() {
  try {
    const url = state.agendaColegiadoId 
      ? `${API_BASE}/reunioes?colegiado_id=${state.agendaColegiadoId}`
      : `${API_BASE}/reunioes`;

    const res = await authFetch(url);
    if (!res.ok) throw new Error('Falha ao listar reuniões para a agenda');

    const reunioes = await res.json();
    state.reunioesList = reunioes;
    renderizarCalendario();
  } catch (err) {
    console.error('Erro ao carregar reuniões da agenda:', err);
    renderizarCalendario();
  }
}

export function mudarMesAgenda(delta) {
  state.agendaMes += delta;
  if (state.agendaMes < 0) {
    state.agendaMes = 11;
    state.agendaAno--;
  } else if (state.agendaMes > 11) {
    state.agendaMes = 0;
    state.agendaAno++;
  }
  renderizarCalendario();
}

export function irParaHojeAgenda() {
  const hoje = new Date();
  state.agendaMes = hoje.getMonth();
  state.agendaAno = hoje.getFullYear();
  renderizarCalendario();
}

export function renderizarCalendario() {
  const tituloEl = document.getElementById('agendaTituloMesAno');
  const gridEl = document.getElementById('gridDiasCalendario');
  if (!gridEl) return;

  const ano = state.agendaAno;
  const mes = state.agendaMes;

  if (tituloEl) {
    tituloEl.textContent = `${MESES_NOMES[mes]} ${ano}`;
  }

  // Agrupa reuniões por data ISO YYYY-MM-DD
  const reunioesPorData = new Map();
  (state.reunioesList || []).forEach((r) => {
    const dataIso = normalizarDataParaIso(r.data);
    if (!dataIso) return;
    if (!reunioesPorData.has(dataIso)) {
      reunioesPorData.set(dataIso, []);
    }
    reunioesPorData.get(dataIso).push(r);
  });

  // Cálculos do calendário mensal
  const primeiroDiaSemana = new Date(ano, mes, 1).getDay(); // 0 = Dom
  const totalDiasMes = new Date(ano, mes + 1, 0).getDate();
  const totalDiasMesAnterior = new Date(ano, mes, 0).getDate();

  const hoje = new Date();
  const hojeAno = hoje.getFullYear();
  const hojeMes = hoje.getMonth();
  const hojeDia = hoje.getDate();

  let htmlCélulas = '';

  // 1. Dias do mês anterior para completar o início da grade
  for (let i = primeiroDiaSemana - 1; i >= 0; i--) {
    const diaNum = totalDiasMesAnterior - i;
    htmlCélulas += `
      <div class="calendar-day-cell day-outside" aria-hidden="true">
        <div class="calendar-day-header">
          <span class="calendar-day-number">${diaNum}</span>
        </div>
        <div class="calendar-day-events"></div>
      </div>
    `;
  }

  // 2. Dias do mês atual
  for (let d = 1; d <= totalDiasMes; d++) {
    const isHoje = (ano === hojeAno && mes === hojeMes && d === hojeDia);
    const mesFormatado = String(mes + 1).padStart(2, '0');
    const diaFormatado = String(d).padStart(2, '0');
    const dataIso = `${ano}-${mesFormatado}-${diaFormatado}`;

    const reunioesDoDia = reunioesPorData.get(dataIso) || [];

    // Ordena reuniões do dia por horário
    reunioesDoDia.sort((a, b) => (a.horario || '').localeCompare(b.horario || ''));

    const pílulasHtml = reunioesDoDia.map((r) => {
      const statusClass = (r.status || 'AGENDADA').toLowerCase();
      const horaCurta = r.horario ? escapeHtml(r.horario.toString().slice(0, 5)) : '';
      const tipoCurto = r.tipo === 'EXTRAORDINARIA' ? 'Ext' : 'Ord';
      const tituloTooltip = `Reunião #${r.numero} (${r.tipo}) - ${r.status}${r.horario ? ` às ${r.horario}` : ''}`;

      return `
        <div class="calendar-meeting-pill status-${statusClass}" 
             data-reuniao-id="${r.id}" 
             title="${escapeHtml(tituloTooltip)}"
             role="button"
             tabindex="0">
          <span class="pill-time">${horaCurta}</span>#${escapeHtml(String(r.numero))} ${tipoCurto}
        </div>
      `;
    }).join('');

    htmlCélulas += `
      <div class="calendar-day-cell ${isHoje ? 'day-today' : ''}" 
           data-date="${dataIso}"
           title="Clique para agendar reunião em ${diaFormatado}/${mesFormatado}/${ano}"
           tabindex="0"
           role="gridcell">
        <div class="calendar-day-header">
          <span class="calendar-day-number">${d}</span>
        </div>
        <div class="calendar-day-events">
          ${pílulasHtml}
        </div>
      </div>
    `;
  }

  // 3. Dias do mês seguinte para fechar a última linha da grade (múltiplo de 7)
  const celulasAtuais = primeiroDiaSemana + totalDiasMes;
  const celulasRestantes = (celulasAtuais % 7 === 0) ? 0 : 7 - (celulasAtuais % 7);

  for (let j = 1; j <= celulasRestantes; j++) {
    htmlCélulas += `
      <div class="calendar-day-cell day-outside" aria-hidden="true">
        <div class="calendar-day-header">
          <span class="calendar-day-number">${j}</span>
        </div>
        <div class="calendar-day-events"></div>
      </div>
    `;
  }

  gridEl.innerHTML = htmlCélulas;

  // Vincula eventos de clique às pílulas e às células de dia
  vincularEventosCalendario(gridEl);
}

export function vincularEventosCalendario(gridEl) {
  // 1. Clique em uma reunião específica (Acessar detalhes)
  const pills = gridEl.querySelectorAll('.calendar-meeting-pill');
  pills.forEach((pill) => {
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      const reuniaoId = pill.getAttribute('data-reuniao-id');
      abrirModalDetalhesReuniao(reuniaoId);
    });

    pill.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        pill.click();
      }
    });
  });

  // 2. Clique em uma célula de dia para agendar nova reunião na data
  const dayCells = gridEl.querySelectorAll('.calendar-day-cell:not(.day-outside)');
  dayCells.forEach((cell) => {
    cell.addEventListener('click', () => {
      const dataIso = cell.getAttribute('data-date');
      abrirModalNovaReuniao(dataIso);
    });

    cell.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        if (e.target === cell) {
          e.preventDefault();
          cell.click();
        }
      }
    });
  });
}
