/**
 * SPD - Relatórios Analíticos e Indicadores de Assiduidade
 */

import { API_BASE, escapeHtml } from './config.js';
import { state } from './state.js';

export function initRelatorios() {
  const btnFiltrar = document.getElementById('btnFiltrarRelatorio');
  if (btnFiltrar) {
    btnFiltrar.addEventListener('click', () => carregarRelatorios(true));
  }
}

export async function carregarRelatorios(filtrarPeriodo = false) {
  const tbody = document.getElementById('tbodyRelatorioIndices');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="9" class="table-state-cell">Carregando dados analíticos...</td></tr>';

  try {
    let url = `${API_BASE}/indices`;
    if (filtrarPeriodo) {
      const inputInicio = document.getElementById('filtroDataInicio');
      const inputFim = document.getElementById('filtroDataFim');
      const dataInicio = inputInicio ? inputInicio.value : '';
      const dataFim = inputFim ? inputFim.value : '';
      if (dataInicio && dataFim) {
        url = `${API_BASE}/indices?data_inicio=${dataInicio}&data_fim=${dataFim}`;
      }
    }

    const res = await fetch(url);
    if (!res.ok) throw new Error('Falha ao listar dados analíticos');

    const indices = await res.json();
    state.indicesList = indices;

    if (indices.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" class="table-state-cell">Nenhum dado analítico encontrado para o período.</td></tr>';
      return;
    }

    tbody.innerHTML = indices.map((i) => {
      const taxa = i.taxa_presenca !== null && i.taxa_presenca !== undefined 
        ? `${Number(i.taxa_presenca).toFixed(1)}%` 
        : '0.0%';

      let badgeAlerta = '<span class="badge-text badge-presente">Regular</span>';
      if (i.alerta_perda_mandato) {
        badgeAlerta = '<span class="badge-text badge-risco">Risco de Perda de Mandato</span>';
      } else if (Number(i.faltas_consecutivas) >= 2 || Number(i.total_faltas) >= 3) {
        badgeAlerta = '<span class="badge-text badge-justificada">Atenção</span>';
      }

      return `
        <tr>
          <td><strong>${escapeHtml(i.docente_nome)}</strong></td>
          <td>${escapeHtml(i.docente_siape || '-')}</td>
          <td>${escapeHtml(i.colegiado_nome || '-')}</td>
          <td>${i.total_convocacoes || 0}</td>
          <td><strong>${i.total_presencas || 0}</strong></td>
          <td>${i.total_faltas || 0}</td>
          <td class="${Number(i.faltas_consecutivas) >= 2 ? 'td-critica-risco' : 'td-consecutivas'}">${i.faltas_consecutivas || 0}</td>
          <td><strong>${taxa}</strong></td>
          <td>${badgeAlerta}</td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="9" class="table-error-cell">${escapeHtml(err.message)}</td></tr>`;
  }
}
