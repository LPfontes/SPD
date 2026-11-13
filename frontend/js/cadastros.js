/**
 * SPD - Gestão de Colegiados, Docentes e Edição em Massa
 */

import { API_BASE, escapeHtml } from './config.js';
import { state } from './state.js';
import { authFetch } from './auth.js';
import { carregarEstatisticas } from './stats.js';

let moduloCadastrosIniciado = false;
let buscaDocenteTimeout = null;

export async function carregarColegiados() {
  try {
    const res = await authFetch(`${API_BASE}/colegiados`);
    if (res.ok) {
      const data = await res.json();
      state.colegiadosList = data;
    }
  } catch (err) {
    console.warn('Erro ao carregar colegiados:', err.message);
  }
}

export function initModuloCadastros() {
  if (moduloCadastrosIniciado) return;
  moduloCadastrosIniciado = true;

  const formColegiado = document.getElementById('formNovoColegiado');
  if (formColegiado) {
    formColegiado.addEventListener('submit', salvarNovoColegiado);
  }

  const formDocente = document.getElementById('formDocenteGestao');
  if (formDocente) {
    formDocente.addEventListener('submit', salvarDocenteGestao);
  }

  const btnGerarSenha = document.getElementById('btnGerarSenhaDocente');
  if (btnGerarSenha) {
    btnGerarSenha.addEventListener('click', gerarSenhaAleatoriaDocente);
  }

  const btnCopiarSenha = document.getElementById('btnCopiarSenhaDocente');
  if (btnCopiarSenha) {
    btnCopiarSenha.addEventListener('click', copiarSenhaDocente);
  }

  const btnFecharAlerta = document.getElementById('btnFecharAlertaCredenciais');
  if (btnFecharAlerta) {
    btnFecharAlerta.addEventListener('click', fecharAlertaCredenciaisDocente);
  }

  const btnToggleDocente = document.getElementById('btnToggleFormDocente');
  if (btnToggleDocente) {
    btnToggleDocente.addEventListener('click', () => {
      const card = document.getElementById('cardFormDocente');
      if (card && card.classList.contains('hidden')) {
        abrirFormDocente(null);
      } else {
        fecharFormDocente();
      }
    });
  }

  const btnFecharDocente = document.getElementById('btnFecharFormDocente');
  if (btnFecharDocente) {
    btnFecharDocente.addEventListener('click', fecharFormDocente);
  }

  const btnCancelarDocente = document.getElementById('btnCancelarDocente');
  if (btnCancelarDocente) {
    btnCancelarDocente.addEventListener('click', fecharFormDocente);
  }

  const inputBusca = document.getElementById('filtroDocenteBusca');
  if (inputBusca) {
    inputBusca.addEventListener('input', () => {
      if (buscaDocenteTimeout) clearTimeout(buscaDocenteTimeout);
      buscaDocenteTimeout = setTimeout(() => {
        carregarDocentesCadastrados();
      }, 300);
    });
  }

  const selectFiltroCol = document.getElementById('filtroDocenteColegiado');
  if (selectFiltroCol) {
    selectFiltroCol.addEventListener('change', () => {
      carregarDocentesCadastrados();
    });
  }

  const checkTodos = document.getElementById('checkTodosDocentesGestao');
  if (checkTodos) {
    checkTodos.addEventListener('change', (e) => {
      toggleTodosDocentesGestao(e.target.checked);
    });
  }

  const btnAplicarMassa = document.getElementById('btnAplicarMassaColegiado');
  if (btnAplicarMassa) {
    btnAplicarMassa.addEventListener('click', aplicarMassaColegiadoDocentes);
  }

  const btnExcluirMassa = document.getElementById('btnExcluirMassaDocentes');
  if (btnExcluirMassa) {
    btnExcluirMassa.addEventListener('click', excluirMassaDocentes);
  }

  const btnDesmarcarMassa = document.getElementById('btnDesmarcarMassaDocentes');
  if (btnDesmarcarMassa) {
    btnDesmarcarMassa.addEventListener('click', desmarcarTodosDocentesGestao);
  }
}

export async function carregarModuloCadastros() {
  await carregarColegiados();
  preencherFiltrosColegiadosGestao();
  await Promise.all([
    carregarColegiadosCadastrados(),
    carregarDocentesCadastrados()
  ]);
}

export function preencherFiltrosColegiadosGestao() {
  const selectFiltro = document.getElementById('filtroDocenteColegiado');
  const selectForm = document.getElementById('selectDocenteColegiado');
  const selectMassa = document.getElementById('selectMassaColegiado');

  const optionsHtml = state.colegiadosList.map((c) => `
    <option value="${c.id}">${escapeHtml(c.nome)}</option>
  `).join('');

  if (selectFiltro) {
    const valAtual = selectFiltro.value;
    selectFiltro.innerHTML = '<option value="">Todos os colegiados</option>' + optionsHtml;
    if (valAtual) selectFiltro.value = valAtual;
  }

  if (selectForm) {
    const valAtual = selectForm.value;
    selectForm.innerHTML = '<option value="">(Sem colegiado vinculado)</option>' + optionsHtml;
    if (valAtual) selectForm.value = valAtual;
  }

  if (selectMassa) {
    const valAtual = selectMassa.value;
    selectMassa.innerHTML = '<option value="">Alterar Colegiado para...</option><option value="__REMOVER__">(Sem colegiado vinculado)</option>' + optionsHtml;
    if (valAtual) selectMassa.value = valAtual;
  }
}

export async function carregarColegiadosCadastrados() {
  const tbody = document.getElementById('tbodyListaColegiados');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="4" class="table-state-cell">Carregando colegiados...</td></tr>';

  try {
    const [resCols, resDocs] = await Promise.all([
      authFetch(`${API_BASE}/colegiados`),
      authFetch(`${API_BASE}/docentes`)
    ]);

    if (!resCols.ok) throw new Error('Falha ao listar colegiados.');
    const cols = await resCols.json();
    state.colegiadosList = cols;

    let docs = [];
    if (resDocs.ok) {
      docs = await resDocs.json();
    }

    const contagemPorColegiado = {};
    docs.forEach((d) => {
      if (d.colegiado_id) {
        contagemPorColegiado[d.colegiado_id] = (contagemPorColegiado[d.colegiado_id] || 0) + 1;
      }
    });

    if (cols.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="table-state-cell">Nenhum colegiado cadastrado no sistema.</td></tr>';
      return;
    }

    tbody.innerHTML = cols.map((c) => {
      const totalDocs = contagemPorColegiado[c.id] || 0;
      return `
        <tr>
          <td><code>#${c.id}</code></td>
          <td><strong>${escapeHtml(c.nome)}</strong></td>
          <td>${totalDocs} docente(s) vinculado(s)</td>
          <td>
            <button type="button" class="btn-table-action btn-table-edit" onclick="editarColegiado(${c.id}, '${escapeHtml(c.nome).replace(/'/g, "\\'")}')">
              Editar
            </button>
            <button type="button" class="btn-table-action btn-table-delete" onclick="excluirColegiado(${c.id}, '${escapeHtml(c.nome).replace(/'/g, "\\'")}')">
              Excluir
            </button>
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="4" class="table-error-cell">${escapeHtml(err.message)}</td></tr>`;
  }
}

export async function salvarNovoColegiado(e) {
  e.preventDefault();
  const input = document.getElementById('inputNomeColegiado');
  if (!input || !input.value.trim()) return;

  const nome = input.value.trim();
  const btn = document.getElementById('btnSalvarColegiado');
  if (btn) btn.disabled = true;

  try {
    const res = await authFetch(`${API_BASE}/colegiados`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome }),
    });

    if (res.status === 201) {
      input.value = '';
      alert(`Colegiado "${nome}" cadastrado com sucesso!`);
      await carregarColegiados();
      preencherFiltrosColegiadosGestao();
      await carregarColegiadosCadastrados();
    } else if (res.status === 409) {
      alert(`Já existe um colegiado com o nome "${nome}".`);
    } else {
      const err = await res.json();
      throw new Error(err.error || 'Erro ao cadastrar colegiado.');
    }
  } catch (err) {
    alert(`Erro ao cadastrar colegiado: ${err.message}`);
  } finally {
    if (btn) btn.disabled = false;
  }
}

export async function editarColegiado(id, nomeAtual) {
  const novoNome = prompt('Editar nome do Colegiado:', nomeAtual);
  if (!novoNome || !novoNome.trim() || novoNome.trim() === nomeAtual.trim()) return;

  try {
    const res = await authFetch(`${API_BASE}/colegiados/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: novoNome.trim() }),
    });

    if (res.ok) {
      alert('Nome do colegiado atualizado com sucesso!');
      await carregarColegiados();
      preencherFiltrosColegiadosGestao();
      await Promise.all([
        carregarColegiadosCadastrados(),
        carregarDocentesCadastrados()
      ]);
    } else {
      const err = await res.json();
      alert(`Erro ao atualizar colegiado: ${err.error || 'Falha na operação.'}`);
    }
  } catch (err) {
    alert(`Erro ao atualizar colegiado: ${err.message}`);
  }
}

export async function excluirColegiado(id, nome) {
  const confirma = confirm(`Deseja realmente excluir o colegiado "${nome}"?\n\nDocentes vinculados a ele terão o vínculo removido.`);
  if (!confirma) return;

  try {
    const res = await authFetch(`${API_BASE}/colegiados/${id}`, {
      method: 'DELETE',
    });

    if (res.ok) {
      alert(`Colegiado "${nome}" excluído com sucesso.`);
      await carregarColegiados();
      preencherFiltrosColegiadosGestao();
      await Promise.all([
        carregarColegiadosCadastrados(),
        carregarDocentesCadastrados()
      ]);
    } else {
      const err = await res.json();
      alert(`Não foi possível excluir: ${err.error || 'Erro interno.'}`);
    }
  } catch (err) {
    alert(`Erro ao excluir colegiado: ${err.message}`);
  }
}

export async function carregarDocentesCadastrados() {
  const tbody = document.getElementById('tbodyListaDocentes');
  const badgeTotal = document.getElementById('badgeTotalDocentesGestao');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="5" class="table-state-cell">Carregando docentes...</td></tr>';

  const inputBusca = document.getElementById('filtroDocenteBusca');
  const selectCol = document.getElementById('filtroDocenteColegiado');

  const busca = inputBusca ? inputBusca.value.trim() : '';
  const colId = selectCol ? selectCol.value : '';

  const params = new URLSearchParams();
  if (busca) params.append('search', busca);
  if (colId) params.append('colegiado_id', colId);

  const url = `${API_BASE}/docentes${params.toString() ? '?' + params.toString() : ''}`;

  try {
    const res = await authFetch(url);
    if (!res.ok) throw new Error('Falha ao buscar docentes.');
    const docs = await res.json();
    state.docentesCadastradosList = docs;

    const idsExistentes = new Set(docs.map((d) => d.id));
    for (const selId of state.docentesSelecionados) {
      if (!idsExistentes.has(selId)) {
        state.docentesSelecionados.delete(selId);
      }
    }

    if (badgeTotal) {
      badgeTotal.textContent = `${docs.length} docente${docs.length === 1 ? '' : 's'}`;
    }

    if (docs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="table-state-cell">Nenhum docente encontrado com os filtros aplicados.</td></tr>';
      atualizarBarraMassaDocentes();
      return;
    }

    tbody.innerHTML = docs.map((d) => {
      const isChecked = state.docentesSelecionados.has(d.id);
      return `
        <tr class="${isChecked ? 'row-selected' : ''}" data-docente-id="${d.id}">
          <td class="td-checkbox-col">
            <input type="checkbox" class="check-docente-gestao" value="${d.id}" ${isChecked ? 'checked' : ''} onchange="toggleSelecaoDocente(${d.id})">
          </td>
          <td><strong>${escapeHtml(d.nome)}</strong></td>
          <td><code>${escapeHtml(d.siape || '-')}</code></td>
          <td>${escapeHtml(d.colegiado_nome || 'Sem colegiado vinculado')}</td>
          <td>
            <button type="button" class="btn-table-action btn-table-edit" onclick="abrirEdicaoDocente(${d.id})">
              Editar
            </button>
            <button type="button" class="btn-table-action btn-table-delete" onclick="excluirDocenteGestao(${d.id}, '${escapeHtml(d.nome).replace(/'/g, "\\'")}')">
              Excluir
            </button>
          </td>
        </tr>
      `;
    }).join('');

    atualizarBarraMassaDocentes();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" class="table-error-cell">${escapeHtml(err.message)}</td></tr>`;
  }
}

export function toggleSelecaoDocente(id) {
  const numId = Number(id);
  if (state.docentesSelecionados.has(numId)) {
    state.docentesSelecionados.delete(numId);
  } else {
    state.docentesSelecionados.add(numId);
  }

  const tr = document.querySelector(`#tbodyListaDocentes tr[data-docente-id="${numId}"]`);
  if (tr) {
    if (state.docentesSelecionados.has(numId)) {
      tr.classList.add('row-selected');
    } else {
      tr.classList.remove('row-selected');
    }
  }

  atualizarBarraMassaDocentes();
}

export function toggleTodosDocentesGestao(marcar) {
  const visiveis = state.docentesCadastradosList || [];
  if (marcar) {
    visiveis.forEach((d) => state.docentesSelecionados.add(d.id));
  } else {
    visiveis.forEach((d) => state.docentesSelecionados.delete(d.id));
  }

  const checkboxes = document.querySelectorAll('.check-docente-gestao');
  checkboxes.forEach((cb) => {
    cb.checked = marcar;
    const tr = cb.closest('tr');
    if (tr) {
      if (marcar) tr.classList.add('row-selected');
      else tr.classList.remove('row-selected');
    }
  });

  atualizarBarraMassaDocentes();
}

export function desmarcarTodosDocentesGestao() {
  state.docentesSelecionados.clear();
  const checkboxes = document.querySelectorAll('.check-docente-gestao');
  checkboxes.forEach((cb) => {
    cb.checked = false;
    const tr = cb.closest('tr');
    if (tr) tr.classList.remove('row-selected');
  });

  const checkTodos = document.getElementById('checkTodosDocentesGestao');
  if (checkTodos) {
    checkTodos.checked = false;
    checkTodos.indeterminate = false;
  }

  atualizarBarraMassaDocentes();
}

export function atualizarBarraMassaDocentes() {
  const barra = document.getElementById('barraMassaDocentes');
  const badge = document.getElementById('badgeMassaSelecionados');
  const checkTodos = document.getElementById('checkTodosDocentesGestao');

  const totalSelecionados = state.docentesSelecionados.size;
  const totalVisiveis = (state.docentesCadastradosList || []).length;

  if (barra) {
    if (totalSelecionados > 0) {
      barra.classList.remove('hidden');
    } else {
      barra.classList.add('hidden');
    }
  }

  if (badge) {
    badge.textContent = `${totalSelecionados} docente${totalSelecionados === 1 ? '' : 's'} selecionado${totalSelecionados === 1 ? '' : 's'}`;
  }

  if (checkTodos) {
    if (totalVisiveis === 0) {
      checkTodos.checked = false;
      checkTodos.indeterminate = false;
    } else if (totalSelecionados === totalVisiveis) {
      checkTodos.checked = true;
      checkTodos.indeterminate = false;
    } else if (totalSelecionados > 0) {
      checkTodos.checked = false;
      checkTodos.indeterminate = true;
    } else {
      checkTodos.checked = false;
      checkTodos.indeterminate = false;
    }
  }
}

export async function aplicarMassaColegiadoDocentes() {
  const ids = Array.from(state.docentesSelecionados);
  if (ids.length === 0) {
    alert('Nenhum docente selecionado para edição em massa.');
    return;
  }

  const select = document.getElementById('selectMassaColegiado');
  if (!select || !select.value) {
    alert('Por favor, selecione qual colegiado deseja aplicar aos docentes marcados.');
    select?.focus();
    return;
  }

  const valorEscolhido = select.value;
  const finalColegiadoId = valorEscolhido === '__REMOVER__' ? null : Number(valorEscolhido);
  const textoColegiado = select.options[select.selectedIndex].text;

  const confirma = confirm(`Deseja alterar o colegiado de ${ids.length} docente(s) para:\n"${textoColegiado}"?`);
  if (!confirma) return;

  const btn = document.getElementById('btnAplicarMassaColegiado');
  if (btn) btn.disabled = true;

  try {
    const res = await authFetch(`${API_BASE}/docentes/em-massa/colegiado`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids, colegiado_id: finalColegiadoId }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Falha ao atualizar colegiado em massa.');
    }

    const data = await res.json();
    alert(`Sucesso: ${data.message}`);

    desmarcarTodosDocentesGestao();
    await Promise.all([
      carregarDocentesCadastrados(),
      carregarColegiadosCadastrados()
    ]);
  } catch (err) {
    alert(`Erro na alteração em massa: ${err.message}`);
  } finally {
    if (btn) btn.disabled = false;
  }
}

export async function excluirMassaDocentes() {
  const ids = Array.from(state.docentesSelecionados);
  if (ids.length === 0) {
    alert('Nenhum docente selecionado para exclusão.');
    return;
  }

  const confirma = confirm(`ATENÇÃO: Deseja realmente excluir os ${ids.length} docentes selecionados?\n\nEsta operação removerá permanentemente os registros de assiduidade e presenças vinculados a estes docentes.`);
  if (!confirma) return;

  const btn = document.getElementById('btnExcluirMassaDocentes');
  if (btn) btn.disabled = true;

  try {
    const res = await authFetch(`${API_BASE}/docentes/em-massa/excluir`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Falha ao excluir docentes em massa.');
    }

    const data = await res.json();
    alert(`Sucesso: ${data.message}`);

    desmarcarTodosDocentesGestao();
    await Promise.all([
      carregarDocentesCadastrados(),
      carregarColegiadosCadastrados(),
      carregarEstatisticas()
    ]);
  } catch (err) {
    alert(`Erro na exclusão em massa: ${err.message}`);
  } finally {
    if (btn) btn.disabled = false;
  }
}

export function abrirFormDocente(dados = null) {
  const card = document.getElementById('cardFormDocente');
  const titulo = document.getElementById('tituloFormDocente');
  const inputId = document.getElementById('inputDocenteId');
  const inputNome = document.getElementById('inputDocenteNome');
  const inputSiape = document.getElementById('inputDocenteSiape');
  const selectCol = document.getElementById('selectDocenteColegiado');
  const inputUsuarioEmail = document.getElementById('inputDocenteUsuarioEmail');
  const inputUsuarioSenha = document.getElementById('inputDocenteUsuarioSenha');
  const selectUsuarioRole = document.getElementById('selectDocenteUsuarioRole');
  const selectUsuarioAtivo = document.getElementById('selectDocenteUsuarioAtivo');

  if (!card) return;

  preencherFiltrosColegiadosGestao();

  if (dados) {
    if (titulo) titulo.textContent = 'Editar Dados do Docente';
    if (inputId) inputId.value = dados.id;
    if (inputNome) inputNome.value = dados.nome || '';
    if (inputSiape) inputSiape.value = (dados.siape && dados.siape !== '-') ? dados.siape : '';
    if (selectCol) selectCol.value = dados.colegiado_id || '';
    if (inputUsuarioEmail) inputUsuarioEmail.value = dados.usuario_email || '';
    if (inputUsuarioSenha) {
      inputUsuarioSenha.value = '';
      inputUsuarioSenha.placeholder = 'Deixe em branco para manter a atual';
    }
    if (selectUsuarioRole) selectUsuarioRole.value = dados.usuario_role || 'VISITANTE';
    if (selectUsuarioAtivo) {
      selectUsuarioAtivo.value = dados.usuario_ativo === false ? 'false' : 'true';
    }
  } else {
    if (titulo) titulo.textContent = 'Cadastrar Novo Docente';
    if (inputId) inputId.value = '';
    if (inputNome) inputNome.value = '';
    if (inputSiape) inputSiape.value = '';
    if (selectCol) selectCol.value = '';
    if (inputUsuarioEmail) inputUsuarioEmail.value = '';
    if (inputUsuarioSenha) {
      inputUsuarioSenha.value = '';
      inputUsuarioSenha.placeholder = 'Aleatória se vazio';
    }
    if (selectUsuarioRole) selectUsuarioRole.value = 'VISITANTE';
    if (selectUsuarioAtivo) selectUsuarioAtivo.value = 'true';
  }

  card.classList.remove('hidden');
  inputNome?.focus();
}

export function fecharFormDocente() {
  const card = document.getElementById('cardFormDocente');
  const form = document.getElementById('formDocenteGestao');
  if (card) card.classList.add('hidden');
  if (form) form.reset();
  const inputId = document.getElementById('inputDocenteId');
  if (inputId) inputId.value = '';
  const selectUsuarioRole = document.getElementById('selectDocenteUsuarioRole');
  if (selectUsuarioRole) selectUsuarioRole.value = 'VISITANTE';
  const selectUsuarioAtivo = document.getElementById('selectDocenteUsuarioAtivo');
  if (selectUsuarioAtivo) selectUsuarioAtivo.value = 'true';
}

export async function abrirEdicaoDocente(id) {
  try {
    const res = await authFetch(`${API_BASE}/docentes/${id}`);
    if (!res.ok) throw new Error('Não foi possível carregar os dados do docente.');
    const docente = await res.json();
    abrirFormDocente(docente);
  } catch (err) {
    alert(`Erro: ${err.message}`);
  }
}

export function gerarSenhaAleatoriaDocente() {
  const inputSenha = document.getElementById('inputDocenteUsuarioSenha');
  if (!inputSenha) return;
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(10);
  window.crypto.getRandomValues(bytes);
  let senha = '';
  for (let i = 0; i < bytes.length; i += 1) {
    senha += charset[bytes[i] % charset.length];
  }
  inputSenha.value = senha;
  inputSenha.focus();
}

export function exibirAlertaCredenciaisDocente({ titulo, login, senha }) {
  const alerta = document.getElementById('alertaCredenciaisDocente');
  const elTitulo = document.getElementById('alertaCredenciaisTitulo');
  const elLogin = document.getElementById('alertaCredenciaisLogin');
  const elSenha = document.getElementById('alertaCredenciaisSenha');
  const btnCopiar = document.getElementById('btnCopiarSenhaDocente');
  if (!alerta) return;

  if (elTitulo) elTitulo.textContent = titulo;
  if (elLogin) elLogin.textContent = login || '(sem SIAPE/e-mail)';
  if (elSenha) elSenha.textContent = senha || '-';
  if (btnCopiar) {
    btnCopiar.textContent = 'Copiar senha';
    btnCopiar.dataset.senha = senha || '';
  }
  alerta.classList.remove('hidden');
}

export function fecharAlertaCredenciaisDocente() {
  const alerta = document.getElementById('alertaCredenciaisDocente');
  if (alerta) alerta.classList.add('hidden');
}

export async function copiarSenhaDocente() {
  const btnCopiar = document.getElementById('btnCopiarSenhaDocente');
  const elSenha = document.getElementById('alertaCredenciaisSenha');
  const senha = btnCopiar?.dataset.senha || elSenha?.textContent || '';
  if (!senha || senha === '-') return;

  try {
    await navigator.clipboard.writeText(senha);
    if (btnCopiar) {
      btnCopiar.textContent = 'Copiado!';
      setTimeout(() => {
        btnCopiar.textContent = 'Copiar senha';
      }, 2000);
    }
  } catch (err) {
    alert(`Não foi possível copiar automaticamente. Senha: ${senha}`);
  }
}

export async function salvarDocenteGestao(e) {
  e.preventDefault();

  const inputId = document.getElementById('inputDocenteId');
  const inputNome = document.getElementById('inputDocenteNome');
  const inputSiape = document.getElementById('inputDocenteSiape');
  const selectCol = document.getElementById('selectDocenteColegiado');
  const inputUsuarioEmail = document.getElementById('inputDocenteUsuarioEmail');
  const inputUsuarioSenha = document.getElementById('inputDocenteUsuarioSenha');
  const selectUsuarioRole = document.getElementById('selectDocenteUsuarioRole');
  const selectUsuarioAtivo = document.getElementById('selectDocenteUsuarioAtivo');
  const btnSalvar = document.getElementById('btnSalvarDocente');

  const id = inputId ? inputId.value.trim() : '';
  const nome = inputNome ? inputNome.value.trim() : '';
  const siape = inputSiape ? inputSiape.value.trim() : '';
  const colegiado_id = selectCol && selectCol.value ? Number(selectCol.value) : null;
  const email = inputUsuarioEmail ? inputUsuarioEmail.value.trim() : '';
  const senha = inputUsuarioSenha ? inputUsuarioSenha.value.trim() : '';
  const role = selectUsuarioRole ? selectUsuarioRole.value : 'VISITANTE';
  const ativo = selectUsuarioAtivo ? selectUsuarioAtivo.value === 'true' : true;

  if (!nome) {
    alert('O nome do docente é obrigatório.');
    inputNome?.focus();
    return;
  }

  if (btnSalvar) btnSalvar.disabled = true;

  const payload = {
    nome,
    siape: siape || null,
    colegiado_id,
    email: email || null,
    role,
    ativo,
  };
  if (senha) {
    payload.senha = senha;
  }

  try {
    let res;
    if (id) {
      res = await authFetch(`${API_BASE}/docentes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } else {
      res = await authFetch(`${API_BASE}/docentes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }

    if (res.ok) {
      const docenteSalvo = await res.json().catch(() => ({}));
      const titulo = `Docente "${nome}" ${id ? 'atualizado' : 'cadastrado'} com sucesso!`;
      const senhaExibir = docenteSalvo.senha_provisoria || senha;
      if (senhaExibir) {
        exibirAlertaCredenciaisDocente({
          titulo,
          login: siape || email || '(sem SIAPE/e-mail)',
          senha: senhaExibir,
        });
      } else {
        fecharAlertaCredenciaisDocente();
        alert(titulo);
      }
      fecharFormDocente();
      await Promise.all([
        carregarDocentesCadastrados(),
        carregarColegiadosCadastrados(),
        carregarEstatisticas()
      ]);
    } else {
      const err = await res.json();
      alert(`Erro: ${err.error || 'Falha ao salvar docente.'}`);
    }
  } catch (err) {
    alert(`Erro ao salvar docente: ${err.message}`);
  } finally {
    if (btnSalvar) btnSalvar.disabled = false;
  }
}

export async function excluirDocenteGestao(id, nome) {
  const confirma = confirm(`Deseja realmente remover o(a) docente "${nome}" do sistema?\n\nOs registros de presença anteriores e indicadores associados serão excluídos.`);
  if (!confirma) return;

  try {
    const res = await authFetch(`${API_BASE}/docentes/${id}`, {
      method: 'DELETE',
    });

    if (res.ok) {
      alert(`Docente "${nome}" removido com sucesso.`);
      await Promise.all([
        carregarDocentesCadastrados(),
        carregarColegiadosCadastrados(),
        carregarEstatisticas()
      ]);
    } else {
      const err = await res.json();
      alert(`Erro ao excluir docente: ${err.error || 'Falha na requisição.'}`);
    }
  } catch (err) {
    alert(`Erro ao excluir docente: ${err.message}`);
  }
}
