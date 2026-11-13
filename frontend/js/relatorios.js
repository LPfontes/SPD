/**
 * SPD - Relatórios Analíticos e Indicadores de Assiduidade
 */

import { API_BASE, escapeHtml, normalizarDataParaIso, aplicarMascaraData } from './config.js';
import { state } from './state.js';
import { authFetch } from './auth.js';

export function initRelatorios() {
  const inputInicio = document.getElementById('filtroDataInicio');
  const inputFim = document.getElementById('filtroDataFim');
  if (inputInicio) aplicarMascaraData(inputInicio);
  if (inputFim) aplicarMascaraData(inputFim);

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
      const dataInicio = inputInicio ? normalizarDataParaIso(inputInicio.value) : '';
      const dataFim = inputFim ? normalizarDataParaIso(inputFim.value) : '';
      if (dataInicio && dataFim) {
        url = `${API_BASE}/indices?data_inicio=${dataInicio}&data_fim=${dataFim}`;
      }
    }

    const res = await authFetch(url);
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || 'Falha ao listar dados analíticos');
    }

    const indices = await res.json();
    state.indicesList = indices;

    if (indices.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" class="table-state-cell">Nenhum dado analítico encontrado para o período.</td></tr>';
      return;
    }

    tbody.innerHTML = indices.map((i) => {
      const taxaVal = (i.taxa_presenca !== null && i.taxa_presenca !== undefined)
        ? i.taxa_presenca
        : (i.taxa_assiduidade_geral !== null && i.taxa_assiduidade_geral !== undefined ? i.taxa_assiduidade_geral : 0);
      const taxa = `${Number(taxaVal).toFixed(1)}%`;

      const isRisco = Boolean(
        i['alerta-punicao'] ||
        i.alerta_punicao ||
        i.em_situacao_risco || 
        i.em_risco || 
        Number(i.faltas_consecutivas_atuais || i.faltas_consecutivas || 0) >= 2 ||
        i.atingiu_tres_faltas_historico
      );

      let badgeAlerta = '<span class="badge-text badge-presente">Regular</span>';
      if (isRisco) {
        badgeAlerta = '<span class="badge-text badge-risco badge-alerta-punicao">Alerta Punição</span>';
      } else if (Number(i.total_faltas) >= 1) {
        badgeAlerta = '<span class="badge-text badge-justificada">Atenção</span>';
      }

      const totalConvocacoes = i.total_convocacoes ?? i.total_reunioes_convocadas ?? i.total_reunioes ?? 0;

      return `
        <tr>
          <td><strong>${escapeHtml(i.docente_nome || i.nome)}</strong></td>
          <td>${escapeHtml(i.docente_siape || i.siape || '-')}</td>
          <td>${escapeHtml(i.colegiado_nome || '-')}</td>
          <td>${totalConvocacoes}</td>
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
