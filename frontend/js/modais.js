/**
 * SPD - Controladores dos Modais de Reunião (Criar, Acessar, Editar)
 */

import { API_BASE, escapeHtml, formatarData, formatarUrlUpload, normalizarDataParaIso } from './config.js';
import { state } from './state.js';
import { authFetch } from './auth.js';
import { carregarEstatisticas } from './stats.js';
import { carregarHistoricoReunioes } from './historico.js';
import { carregarReunioesAgenda } from './agenda.js';

export function abrirModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('hidden');
    const primeiroCampo = modal.querySelector('input, select, textarea, button');
    if (primeiroCampo) primeiroCampo.focus();
  }
}

export function fecharModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('hidden');
  }
}

export function initModaisReuniao() {
  // 1. Fechar modais ao clicar no backdrop (fora da caixa de diálogo)
  ['modalNovaReuniao', 'modalDetalhesReuniao', 'modalEditarReuniao', 'modalPresencasReuniao'].forEach((modalId) => {
    const modalEl = document.getElementById(modalId);
    if (modalEl) {
      modalEl.addEventListener('click', (e) => {
        if (e.target === modalEl) {
          fecharModal(modalId);
        }
      });
    }
  });

  // Fechar com a tecla Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      fecharModal('modalNovaReuniao');
      fecharModal('modalDetalhesReuniao');
      fecharModal('modalEditarReuniao');
      fecharModal('modalPresencasReuniao');
    }
  });

  // 2. Botões de fechar e cancelar do Modal 1 (Nova Reunião)
  const btnFecharNova = document.getElementById('btnFecharModalNovaReuniao');
  const btnCancelarNova = document.getElementById('btnCancelarNovaReuniao');
  if (btnFecharNova) btnFecharNova.addEventListener('click', () => fecharModal('modalNovaReuniao'));
  if (btnCancelarNova) btnCancelarNova.addEventListener('click', () => fecharModal('modalNovaReuniao'));

  // 3. Botões de fechar do Modal 2 (Detalhes da Reunião)
  const btnFecharDetalhes = document.getElementById('btnFecharModalDetalhes');
  const btnFecharDetalhesRodape = document.getElementById('btnFecharModalDetalhesRodape');
  if (btnFecharDetalhes) btnFecharDetalhes.addEventListener('click', () => fecharModal('modalDetalhesReuniao'));
  if (btnFecharDetalhesRodape) btnFecharDetalhesRodape.addEventListener('click', () => fecharModal('modalDetalhesReuniao'));

  // 4. Botões de fechar e cancelar do Modal 3 (Editar Reunião)
  const btnFecharEditar = document.getElementById('btnFecharModalEditar');
  const btnCancelarEditar = document.getElementById('btnCancelarEditarReuniao');
  if (btnFecharEditar) btnFecharEditar.addEventListener('click', () => fecharModal('modalEditarReuniao'));
  if (btnCancelarEditar) btnCancelarEditar.addEventListener('click', () => fecharModal('modalEditarReuniao'));

  // Botões do Modal 4 (Alterar Presenças da Reunião)
  const btnFecharPresencas = document.getElementById('btnFecharModalPresencas');
  const btnCancelarPresencas = document.getElementById('btnCancelarPresencasReuniao');
  if (btnFecharPresencas) btnFecharPresencas.addEventListener('click', () => fecharModal('modalPresencasReuniao'));
  if (btnCancelarPresencas) btnCancelarPresencas.addEventListener('click', () => fecharModal('modalPresencasReuniao'));

  // 5. Botões de Ação na Toolbar da Agenda e na Tela Inicial
  const btnAgendaNova = document.getElementById('btnAgendaNovaReuniao');
  if (btnAgendaNova) {
    btnAgendaNova.addEventListener('click', () => abrirModalNovaReuniao());
  }

  const btnNovaManual = document.getElementById('btnNovaReuniaoManual');
  if (btnNovaManual) {
    btnNovaManual.addEventListener('click', () => {
      // Muda para a tab da agenda
      const btnAgenda = document.getElementById('btnNavAgenda');
      if (btnAgenda) {
        btnAgenda.click();
      }
      abrirModalNovaReuniao();
    });
  }

  // 6. Submissão do Formulário de Nova Reunião
  const formNova = document.getElementById('formNovaReuniao');
  if (formNova) {
    formNova.addEventListener('submit', salvarNovaReuniao);
  }

  // 7. Submissão do Formulário de Edição de Reunião
  const formEditar = document.getElementById('formEditarReuniao');
  if (formEditar) {
    formEditar.addEventListener('submit', salvarEdicaoReuniao);
  }

  // 8. Ações do Modal de Detalhes
  const btnEditarDetalhes = document.getElementById('btnEditarReuniaoDetalhes');
  if (btnEditarDetalhes) {
    btnEditarDetalhes.addEventListener('click', () => {
      if (state.agendaReuniaoSelecionada) {
        fecharModal('modalDetalhesReuniao');
        abrirModalEditarReuniao(state.agendaReuniaoSelecionada);
      }
    });
  }

  const btnExcluirDetalhes = document.getElementById('btnExcluirReuniaoDetalhes');
  if (btnExcluirDetalhes) {
    btnExcluirDetalhes.addEventListener('click', excluirReuniaoSelecionada);
  }

  const btnLancarPresencas = document.getElementById('btnLancarPresencasDetalhes');
  if (btnLancarPresencas) {
    btnLancarPresencas.addEventListener('click', () => {
      if (state.agendaReuniaoSelecionada) {
        fecharModal('modalDetalhesReuniao');
        abrirModalPresencasReuniao(state.agendaReuniaoSelecionada.id);
      }
    });
  }

  // 9. Ações do Modal 4 (Alteração de Presenças)
  const btnMarcarPresentes = document.getElementById('btnMarcarTodosPresentes');
  if (btnMarcarPresentes) {
    btnMarcarPresentes.addEventListener('click', () => marcarTodosPresencasModal('PRESENTE'));
  }

  const btnMarcarFaltas = document.getElementById('btnMarcarTodasFaltas');
  if (btnMarcarFaltas) {
    btnMarcarFaltas.addEventListener('click', () => marcarTodosPresencasModal('FALTA'));
  }

  const btnSalvarPresencas = document.getElementById('btnSalvarPresencasReuniao');
  if (btnSalvarPresencas) {
    btnSalvarPresencas.addEventListener('click', salvarPresencasReuniao);
  }
}

/**
 * Abre o Modal 1 para Criar/Agendar Reunião
 */
export function abrirModalNovaReuniao(dataPreSelecionada = null) {
  const form = document.getElementById('formNovaReuniao');
  if (form) form.reset();

  const selectCol = document.getElementById('modalNovaReuniaoColegiado');
  if (selectCol) {
    let optionsHtml = '<option value="">Selecione o Colegiado...</option>';
    const idPadrao = state.agendaColegiadoId || (state.colegiadosList[0]?.id) || '';
    state.colegiadosList.forEach((col) => {
      const isSelected = String(col.id) === String(idPadrao);
      optionsHtml += `<option value="${col.id}" ${isSelected ? 'selected' : ''}>${escapeHtml(col.nome)}</option>`;
    });
    selectCol.innerHTML = optionsHtml;
  }

  const inputData = document.getElementById('modalNovaReuniaoData');
  if (inputData) {
    if (dataPreSelecionada) {
      inputData.value = dataPreSelecionada;
    } else {
      const hoje = new Date();
      const mFmt = String(hoje.getMonth() + 1).padStart(2, '0');
      const dFmt = String(hoje.getDate()).padStart(2, '0');
      inputData.value = `${hoje.getFullYear()}-${mFmt}-${dFmt}`;
    }
  }

  const inputHorario = document.getElementById('modalNovaReuniaoHorario');
  if (inputHorario && !inputHorario.value) {
    inputHorario.value = '09:00';
  }

  const inputNumero = document.getElementById('modalNovaReuniaoNumero');
  if (inputNumero) {
    let maiorNumero = 0;
    (state.reunioesList || []).forEach((r) => {
      const num = Number(r.numero);
      if (!isNaN(num) && num > maiorNumero) maiorNumero = num;
    });
    inputNumero.value = maiorNumero > 0 ? maiorNumero + 1 : 1;
  }

  abrirModal('modalNovaReuniao');
}

/**
 * Envia POST /api/reunioes para criar uma nova reunião
 */
export async function salvarNovaReuniao(e) {
  e.preventDefault();

  const colegiadoId = document.getElementById('modalNovaReuniaoColegiado')?.value;
  const numero = document.getElementById('modalNovaReuniaoNumero')?.value;
  const tipo = document.getElementById('modalNovaReuniaoTipo')?.value;
  const data = document.getElementById('modalNovaReuniaoData')?.value;
  const horario = document.getElementById('modalNovaReuniaoHorario')?.value;
  const localLink = document.getElementById('modalNovaReuniaoLocalLink')?.value?.trim();
  const pauta = document.getElementById('modalNovaReuniaoPauta')?.value?.trim();

  if (!colegiadoId || !numero || !tipo || !data || !horario) {
    alert('Por favor, preencha todos os campos obrigatórios (*).');
    return;
  }

  const btnSalvar = document.getElementById('btnSalvarNovaReuniao');
  if (btnSalvar) {
    btnSalvar.disabled = true;
    btnSalvar.textContent = 'Agendando...';
  }

  try {
    const payload = {
      colegiado_id: Number(colegiadoId),
      numero: Number(numero),
      tipo,
      data,
      horario,
      status: 'AGENDADA',
      local_link: localLink || null,
      pauta: pauta || null,
    };

    const res = await authFetch(`${API_BASE}/reunioes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Falha ao agendar nova reunião.');
    }

    fecharModal('modalNovaReuniao');

    // Sincroniza mês e ano da agenda com a reunião criada se data válida
    if (data) {
      const [anoStr, mesStr] = data.split('-');
      const anoNum = Number(anoStr);
      const mesNum = Number(mesStr);
      if (!isNaN(anoNum) && !isNaN(mesNum)) {
        state.agendaAno = anoNum;
        state.agendaMes = mesNum - 1;
      }
    }

    // Muda para a tab da agenda
    const btnAgenda = document.getElementById('btnNavAgenda');
    if (btnAgenda) {
      btnAgenda.click();
    } else {
      await carregarReunioesAgenda();
    }

    carregarEstatisticas();
    if (typeof carregarHistoricoReunioes === 'function') {
      carregarHistoricoReunioes();
    }
  } catch (err) {
    alert(`Erro ao agendar reunião: ${err.message}`);
  } finally {
    if (btnSalvar) {
      btnSalvar.disabled = false;
      btnSalvar.textContent = 'Agendar Reunião';
    }
  }
}

/**
 * Abre o Modal 2 para Visualizar Detalhes da Reunião
 */
export async function abrirModalDetalhesReuniao(reuniaoId) {
  try {
    const res = await authFetch(`${API_BASE}/reunioes/${reuniaoId}`);
    if (!res.ok) throw new Error('Não foi possível obter os dados da reunião.');

    const reuniao = await res.json();
    state.agendaReuniaoSelecionada = reuniao;

    const tipoFmt = reuniao.tipo === 'EXTRAORDINARIA' ? 'Extraordinária' : 'Ordinária';
    const tituloEl = document.getElementById('detalheReuniaoTitulo');
    if (tituloEl) {
      tituloEl.textContent = `Reunião #${reuniao.numero} - ${tipoFmt}`;
    }

    const badgeEl = document.getElementById('detalheReuniaoStatusBadge');
    if (badgeEl) {
      badgeEl.textContent = reuniao.status || 'AGENDADA';
      badgeEl.className = 'badge-text';
      if (reuniao.status === 'CONCLUIDA') {
        badgeEl.classList.add('badge-presente');
      } else if (reuniao.status === 'CANCELADA') {
        badgeEl.classList.add('badge-falta');
      } else {
        badgeEl.classList.add('badge-justificada');
      }
    }

    const colEl = document.getElementById('detalheReuniaoColegiado');
    if (colEl) colEl.textContent = reuniao.colegiado_nome || '-';

    const dataHoraEl = document.getElementById('detalheReuniaoDataHora');
    if (dataHoraEl) {
      const horaStr = reuniao.horario ? ` às ${reuniao.horario.toString().slice(0, 5)}` : '';
      dataHoraEl.textContent = `${formatarData(reuniao.data)}${horaStr}`;
    }

    const tipoEl = document.getElementById('detalheReuniaoTipo');
    if (tipoEl) tipoEl.textContent = tipoFmt;

    const localEl = document.getElementById('detalheReuniaoLocalLink');
    if (localEl) {
      if (reuniao.local_link) {
        if (/^https?:\/\//i.test(reuniao.local_link)) {
          localEl.innerHTML = `<a href="${escapeHtml(reuniao.local_link)}" target="_blank" rel="noopener noreferrer" class="link-destaque">${escapeHtml(reuniao.local_link)}</a>`;
        } else {
          localEl.textContent = reuniao.local_link;
        }
      } else {
        localEl.textContent = 'Não informado';
      }
    }

    const pautaEl = document.getElementById('detalheReuniaoPauta');
    if (pautaEl) {
      pautaEl.textContent = reuniao.pauta || 'Nenhuma pauta ou deliberação registrada.';
    }

    const quorumSection = document.getElementById('detalheReuniaoQuorumSection');
    const anexosEl = document.getElementById('detalheReuniaoAnexos');

    const totalPresentes = reuniao.total_presentes !== undefined ? Number(reuniao.total_presentes) : null;
    const totalConvocados = reuniao.total_convocados !== undefined ? Number(reuniao.total_convocados) : null;
    const totalFaltas = (totalConvocados !== null && totalPresentes !== null) 
      ? Math.max(0, totalConvocados - totalPresentes)
      : 0;

    if (quorumSection && (reuniao.status === 'CONCLUIDA' || (reuniao.presencas && reuniao.presencas.length > 0))) {
      quorumSection.classList.remove('hidden');
      document.getElementById('detalheQuorumPresentes').textContent = totalPresentes ?? 0;
      document.getElementById('detalheQuorumFaltas').textContent = totalFaltas;
      document.getElementById('detalheQuorumTotal').textContent = totalConvocados ?? 0;

      if (anexosEl) {
        let anexosHtml = '';
        if (reuniao.folha_frequencia_url || reuniao.imagem_ata_url) {
          anexosHtml += `
            <a href="${formatarUrlUpload(reuniao.folha_frequencia_url || reuniao.imagem_ata_url)}" target="_blank" rel="noopener noreferrer" class="btn-secondary btn-mini-action">
              Ver Folha de Presença
            </a>
          `;
        }
        if (reuniao.ata_url) {
          anexosHtml += `
            <a href="${formatarUrlUpload(reuniao.ata_url)}" target="_blank" rel="noopener noreferrer" class="btn-secondary btn-mini-action">
              Ver Arquivo da Ata
            </a>
          `;
        }
        anexosEl.innerHTML = anexosHtml;
      }
    } else if (quorumSection) {
      quorumSection.classList.add('hidden');
      if (anexosEl) anexosEl.innerHTML = '';
    }

    abrirModal('modalDetalhesReuniao');
  } catch (err) {
    alert(`Erro ao abrir detalhes da reunião: ${err.message}`);
  }
}

/**
 * Abre o Modal 3 para Editar Reunião Existente
 */
export function abrirModalEditarReuniao(reuniao) {
  if (!reuniao) return;

  document.getElementById('modalEditarReuniaoId').value = reuniao.id;

  const selectCol = document.getElementById('modalEditarReuniaoColegiado');
  if (selectCol) {
    let optionsHtml = '';
    state.colegiadosList.forEach((col) => {
      const isSelected = String(col.id) === String(reuniao.colegiado_id);
      optionsHtml += `<option value="${col.id}" ${isSelected ? 'selected' : ''}>${escapeHtml(col.nome)}</option>`;
    });
    selectCol.innerHTML = optionsHtml;
  }

  document.getElementById('modalEditarReuniaoNumero').value = reuniao.numero || '';
  document.getElementById('modalEditarReuniaoTipo').value = reuniao.tipo || 'ORDINARIA';
  document.getElementById('modalEditarReuniaoData').value = normalizarDataParaIso(reuniao.data);
  document.getElementById('modalEditarReuniaoHorario').value = reuniao.horario ? reuniao.horario.toString().slice(0, 5) : '';
  document.getElementById('modalEditarReuniaoStatus').value = reuniao.status || 'AGENDADA';
  document.getElementById('modalEditarReuniaoLocalLink').value = reuniao.local_link || '';
  document.getElementById('modalEditarReuniaoPauta').value = reuniao.pauta || '';

  abrirModal('modalEditarReuniao');
}

/**
 * Envia PUT /api/reunioes/:id para atualizar reunião
 */
export async function salvarEdicaoReuniao(e) {
  e.preventDefault();

  const id = document.getElementById('modalEditarReuniaoId')?.value;
  if (!id) return;

  const colegiadoId = document.getElementById('modalEditarReuniaoColegiado')?.value;
  const numero = document.getElementById('modalEditarReuniaoNumero')?.value;
  const tipo = document.getElementById('modalEditarReuniaoTipo')?.value;
  const data = document.getElementById('modalEditarReuniaoData')?.value;
  const horario = document.getElementById('modalEditarReuniaoHorario')?.value;
  const status = document.getElementById('modalEditarReuniaoStatus')?.value;
  const localLink = document.getElementById('modalEditarReuniaoLocalLink')?.value?.trim();
  const pauta = document.getElementById('modalEditarReuniaoPauta')?.value?.trim();

  const btnSalvar = document.getElementById('btnSalvarEdicaoReuniao');
  if (btnSalvar) {
    btnSalvar.disabled = true;
    btnSalvar.textContent = 'Salvando...';
  }

  try {
    const payload = {
      colegiado_id: Number(colegiadoId),
      numero: Number(numero),
      tipo,
      data,
      horario,
      status,
      local_link: localLink || null,
      pauta: pauta || null,
    };

    const res = await authFetch(`${API_BASE}/reunioes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Falha ao atualizar dados da reunião.');
    }

    fecharModal('modalEditarReuniao');
    await carregarReunioesAgenda();
    carregarEstatisticas();
    if (typeof carregarHistoricoReunioes === 'function') {
      carregarHistoricoReunioes();
    }
  } catch (err) {
    alert(`Erro ao atualizar reunião: ${err.message}`);
  } finally {
    if (btnSalvar) {
      btnSalvar.disabled = false;
      btnSalvar.textContent = 'Salvar Alterações';
    }
  }
}

/**
 * Remove a reunião selecionada via DELETE /api/reunioes/:id
 */
export async function excluirReuniaoSelecionada() {
  const reuniao = state.agendaReuniaoSelecionada;
  if (!reuniao) return;

  const confirmou = confirm(`Deseja realmente excluir a Reunião #${reuniao.numero}? Esta ação não poderá ser desfeita.`);
  if (!confirmou) return;

  try {
    const res = await authFetch(`${API_BASE}/reunioes/${reuniao.id}`, {
      method: 'DELETE',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Falha ao excluir reunião.');
    }

    fecharModal('modalDetalhesReuniao');
    state.agendaReuniaoSelecionada = null;
    await carregarReunioesAgenda();
    carregarEstatisticas();
    if (typeof carregarHistoricoReunioes === 'function') {
      carregarHistoricoReunioes();
    }
  } catch (err) {
    alert(`Erro ao excluir reunião: ${err.message}`);
  }
}

/**
 * Prepara a conferência de frequência para a reunião selecionada
 */
export function lancarPresencasReuniao(reuniao) {
  if (!reuniao) return;
  fecharModal('modalDetalhesReuniao');

  const btnFrequencia = document.getElementById('btnNavFrequencia');
  if (btnFrequencia) {
    btnFrequencia.click();
  }

  const numInput = document.getElementById('ocrReuniaoNumero');
  if (numInput) numInput.value = reuniao.numero;

  const tipoSelect = document.getElementById('ocrReuniaoTipo');
  if (tipoSelect) tipoSelect.value = reuniao.tipo;

  const dataInput = document.getElementById('ocrReuniaoData');
  if (dataInput) {
    const dataIso = normalizarDataParaIso(reuniao.data);
    const partes = dataIso.split('-');
    if (partes.length === 3) {
      dataInput.value = `${partes[2]}/${partes[1]}/${partes[0]}`;
    } else {
      dataInput.value = dataIso;
    }
  }

  const horaInput = document.getElementById('ocrReuniaoHorario');
  if (horaInput && reuniao.horario) {
    horaInput.value = reuniao.horario.toString().slice(0, 5);
  }

  const colSelect = document.getElementById('ocrReuniaoColegiado');
  if (colSelect && reuniao.colegiado_id) {
    colSelect.value = reuniao.colegiado_id;
  }
}

/**
 * Abre o Modal 4 para Visualizar e Alterar a Lista de Presença da Reunião
 */
export async function abrirModalPresencasReuniao(reuniaoId) {
  try {
    const res = await authFetch(`${API_BASE}/reunioes/${reuniaoId}`);
    if (!res.ok) throw new Error('Não foi possível obter dados da reunião.');
    const reuniao = await res.json();
    state.agendaReuniaoSelecionada = reuniao;

    // Atualiza cabeçalho do modal
    const infoBadge = document.getElementById('badgeModalPresencasReuniaoInfo');
    if (infoBadge) {
      const tipoFmt = reuniao.tipo === 'EXTRAORDINARIA' ? 'Extraordinária' : 'Ordinária';
      infoBadge.textContent = `Reunião #${reuniao.numero} (${tipoFmt})`;
    }

    const colNomeEl = document.getElementById('modalPresencasColegiadoNome');
    if (colNomeEl) colNomeEl.textContent = reuniao.colegiado_nome || '-';

    const dataHoraEl = document.getElementById('modalPresencasDataHora');
    if (dataHoraEl) {
      const horaStr = reuniao.horario ? ` às ${reuniao.horario.toString().slice(0, 5)}` : '';
      dataHoraEl.textContent = `${formatarData(reuniao.data)}${horaStr}`;
    }

    const statusAtualEl = document.getElementById('modalPresencasStatusAtual');
    if (statusAtualEl) {
      statusAtualEl.textContent = reuniao.status || 'AGENDADA';
      statusAtualEl.className = 'badge-text ' + (reuniao.status === 'CONCLUIDA' ? 'badge-presente' : (reuniao.status === 'CANCELADA' ? 'badge-falta' : 'badge-justificada'));
    }

    const tbody = document.getElementById('tbodyModalPresencas');
    if (tbody) tbody.innerHTML = '<tr><td colspan="4" class="table-state-cell">Carregando lista de chamada...</td></tr>';

    // Busca todos os docentes do colegiado para garantir listagem completa
    let todosDocentesColegiado = [];
    if (reuniao.colegiado_id) {
      const docRes = await authFetch(`${API_BASE}/docentes?colegiado_id=${reuniao.colegiado_id}`);
      if (docRes.ok) todosDocentesColegiado = await docRes.json();
    }

    // Mapeia presenças já registradas
    const presencasMap = new Map();
    (reuniao.presencas || []).forEach((p) => {
      presencasMap.set(p.docente_id, p);
    });

    // Constrói lista unificada
    const listaPresencas = [];
    const idsProcessados = new Set();

    todosDocentesColegiado.forEach((doc) => {
      idsProcessados.add(doc.id);
      const reg = presencasMap.get(doc.id);
      listaPresencas.push({
        docente_id: doc.id,
        nome: doc.nome,
        siape: doc.siape,
        status: reg ? reg.status : 'FALTA',
        justificativa: reg ? (reg.justificativa || '') : '',
      });
    });

    // Inclui docentes que estejam nas presenças mas não vieram na listagem padrão do colegiado
    (reuniao.presencas || []).forEach((p) => {
      if (!idsProcessados.has(p.docente_id)) {
        listaPresencas.push({
          docente_id: p.docente_id,
          nome: p.docente_nome,
          siape: p.siape,
          status: p.status,
          justificativa: p.justificativa || '',
        });
      }
    });

    // Ordena alfabeticamente
    listaPresencas.sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));

    state.presencasEmEdicao = {
      reuniaoId,
      lista: listaPresencas,
    };

    renderizarLinhasModalPresencas(listaPresencas);
    atualizarContadoresModalPresencas();
    abrirModal('modalPresencasReuniao');
  } catch (err) {
    alert(`Erro ao abrir lista de presenças: ${err.message}`);
  }
}

/**
 * Renderiza a grade de docentes e presenças dentro do Modal 4
 */
export function renderizarLinhasModalPresencas(lista) {
  const tbody = document.getElementById('tbodyModalPresencas');
  if (!tbody) return;

  if (lista.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="table-state-cell">Nenhum docente vinculado a este colegiado.</td></tr>';
    return;
  }

  tbody.innerHTML = lista.map((doc, idx) => `
    <tr data-docente-id="${doc.docente_id}">
      <td>
        <strong>${escapeHtml(doc.nome || '-')}</strong>
      </td>
      <td>
        <span class="table-cell-mono">${escapeHtml(doc.siape || '-')}</span>
      </td>
      <td>
        <select class="table-input-cell select-presenca-status" data-idx="${idx}">
          <option value="PRESENTE" ${doc.status === 'PRESENTE' ? 'selected' : ''}>PRESENTE</option>
          <option value="FALTA" ${doc.status === 'FALTA' ? 'selected' : ''}>FALTA</option>
          <option value="JUSTIFICADA" ${doc.status === 'JUSTIFICADA' ? 'selected' : ''}>JUSTIFICADA</option>
        </select>
      </td>
      <td>
        <input type="text" class="table-input-cell input-presenca-justificativa" data-idx="${idx}" 
               value="${escapeHtml(doc.justificativa || '')}" 
               placeholder="Motivo da falta (opcional)..." />
      </td>
    </tr>
  `).join('');

  // Adiciona listeners para atualizar contadores e estado em tempo real
  tbody.querySelectorAll('.select-presenca-status').forEach((select) => {
    select.addEventListener('change', (e) => {
      const idx = Number(e.target.getAttribute('data-idx'));
      if (state.presencasEmEdicao?.lista?.[idx]) {
        state.presencasEmEdicao.lista[idx].status = e.target.value;
      }
      atualizarContadoresModalPresencas();
    });
  });

  tbody.querySelectorAll('.input-presenca-justificativa').forEach((input) => {
    input.addEventListener('input', (e) => {
      const idx = Number(e.target.getAttribute('data-idx'));
      if (state.presencasEmEdicao?.lista?.[idx]) {
        state.presencasEmEdicao.lista[idx].justificativa = e.target.value;
      }
    });
  });
}

/**
 * Atualiza os contadores de quórum em tempo real do Modal 4
 */
export function atualizarContadoresModalPresencas() {
  const lista = state.presencasEmEdicao?.lista || [];
  let presentes = 0;
  let faltas = 0;
  let justificadas = 0;

  lista.forEach((d) => {
    if (d.status === 'PRESENTE') presentes++;
    else if (d.status === 'JUSTIFICADA') justificadas++;
    else faltas++;
  });

  const elTotal = document.getElementById('statPresencasTotal');
  const elPres = document.getElementById('statPresencasPresentes');
  const elFaltas = document.getElementById('statPresencasFaltas');
  const elJust = document.getElementById('statPresencasJustificadas');

  if (elTotal) elTotal.textContent = lista.length;
  if (elPres) elPres.textContent = presentes;
  if (elFaltas) elFaltas.textContent = faltas;
  if (elJust) elJust.textContent = justificadas;
}

/**
 * Marca todos os docentes com o mesmo status em lote no Modal 4
 */
export function marcarTodosPresencasModal(statusAlvo) {
  if (!state.presencasEmEdicao?.lista) return;

  state.presencasEmEdicao.lista.forEach((item) => {
    item.status = statusAlvo;
  });

  const selects = document.querySelectorAll('#tbodyModalPresencas .select-presenca-status');
  selects.forEach((s) => {
    s.value = statusAlvo;
  });

  atualizarContadoresModalPresencas();
}

/**
 * Salva a alteração da lista de presenças via PUT /api/reunioes/:id/presencas
 */
export async function salvarPresencasReuniao() {
  if (!state.presencasEmEdicao?.reuniaoId) return;

  const reuniaoId = state.presencasEmEdicao.reuniaoId;
  const lista = state.presencasEmEdicao.lista || [];

  const btnSalvar = document.getElementById('btnSalvarPresencasReuniao');
  if (btnSalvar) {
    btnSalvar.disabled = true;
    btnSalvar.textContent = 'Gravando alterações...';
  }

  try {
    const payload = {
      presencas: lista.map((item) => ({
        docente_id: item.docente_id,
        status: item.status,
        justificativa: item.justificativa ? item.justificativa.trim() : null,
      })),
    };

    const res = await authFetch(`${API_BASE}/reunioes/${reuniaoId}/presencas`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Falha ao atualizar presenças da reunião.');
    }

    fecharModal('modalPresencasReuniao');
    state.presencasEmEdicao = null;

    carregarEstatisticas();
    if (typeof carregarHistoricoReunioes === 'function') {
      carregarHistoricoReunioes();
    }
    await carregarReunioesAgenda();

    alert('Lista de presença atualizada com sucesso!');
  } catch (err) {
    alert(`Erro ao salvar presenças: ${err.message}`);
  } finally {
    if (btnSalvar) {
      btnSalvar.disabled = false;
      btnSalvar.textContent = 'Salvar Alterações de Presença';
    }
  }
}
