/**
 * SPD - Histórico de Reuniões e Presenças
 */

import { API_BASE, formatarUrlUpload, escapeHtml, formatarData } from './config.js';
import { state } from './state.js';
import { authFetch } from './auth.js';
import { abrirModalPresencasReuniao } from './modais.js';

export async function carregarHistoricoReunioes() {
  const tbody = document.getElementById('tbodyListaReunioes');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="6" class="table-state-cell">Carregando reuniões...</td></tr>';

  try {
    const res = await authFetch(`${API_BASE}/reunioes`);
    if (!res.ok) throw new Error('Falha ao listar reuniões');

    const reunioes = await res.json();
    state.reunioesList = reunioes;

    if (reunioes.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="table-state-cell">Nenhuma reunião cadastrada até o momento.</td></tr>';
      return;
    }

    tbody.innerHTML = reunioes.map((r) => {
      const presentes = r.total_presentes !== undefined && r.total_presentes !== null ? Number(r.total_presentes) : 0;
      const total = r.total_convocados !== undefined && r.total_convocados !== null 
        ? Number(r.total_convocados) 
        : Number(r.total_docentes_colegiado || 0);

      const horarioFormatado = r.horario ? ` às ${escapeHtml(r.horario.toString().slice(0, 5))}` : '';

      return `
      <tr>
        <td><strong>#${r.numero}</strong></td>
        <td><span class="badge-text ">${escapeHtml(r.tipo)}</span></td>
        <td>${formatarData(r.data)}${horarioFormatado}</td>
        <td><span class="badge-text ${r.status === 'CONCLUIDA' ? 'badge-presente' : 'badge-justificada'}">${escapeHtml(r.status)}</span></td>
        <td><strong>${presentes}</strong> / <strong>${total}</strong></td>
        <td>
          <div class="table-actions-cell">
            <button type="button" class="btn-table-action btn-table-presencas btn-acao-presencas" data-reuniao-id="${r.id}" title="Alterar lista de presença da reunião">
              Editar
            </button>
            ${(r.folha_frequencia_url || r.imagem_ata_url) ? `
              <a href="${formatarUrlUpload(r.folha_frequencia_url || r.imagem_ata_url)}" target="_blank" rel="noopener noreferrer" class="btn-table-action btn-table-imagem" title="Ver Folha de Presença escaneada">
                Imagem
              </a>
            ` : ''}
            ${r.ata_url ? `
              <a href="${formatarUrlUpload(r.ata_url)}" target="_blank" rel="noopener noreferrer" class="btn-table-action btn-table-doc" title="Ver Arquivo da Ata">
                Ata (.pdf)
              </a>
            ` : `
              <button type="button" class="btn-table-action btn-table-doc" onclick="alert('Ata da Reunião #${r.numero}:\\n\\nPauta/Deliberações:\\n${escapeHtml(r.pauta || 'Ata ainda não lavrada.').replace(/'/g, "\\'")}');" title="Ver Ata da Reunião">
                Ata
              </button>
            `}
          </div>
        </td>
      </tr>
      `;
    }).join('');

    // Vincula listeners aos botões de Presenças
    tbody.querySelectorAll('.btn-acao-presencas').forEach((btn) => {
      btn.addEventListener('click', () => {
        const reuniaoId = btn.getAttribute('data-reuniao-id');
        if (reuniaoId) {
          abrirModalPresencasReuniao(reuniaoId);
        }
      });
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="table-error-cell">${err.message}</td></tr>`;
  }
}
