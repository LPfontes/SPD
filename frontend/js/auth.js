/**
 * SPD - Módulo de Autenticação e Perfis (ADMIN e VISITANTE/Docente)
 */

import { API_BASE, escapeHtml, formatarData } from './config.js';
import { state } from './state.js';
import { carregarEstatisticas } from './stats.js';

/**
 * Utilitário para requisições autenticadas à API com token JWT
 */
export async function authFetch(url, options = {}) {
  const headers = { ...options.headers };
  if (state.token) {
    headers['Authorization'] = `Bearer ${state.token}`;
  }
  if (!headers['Content-Type'] && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, { ...options, headers });

  if (response.status === 401) {
    console.warn('Sessão expirada. Redirecionando para login.');
    fazerLogout(false);
    abrirModalLogin('Sua sessão expirou. Por favor, autentique-se novamente.');
  }

  return response;
}

export function abrirModalLogin(msgErro = null) {
  const loginScreen = document.getElementById('modalLogin');
  const mainContent = document.querySelector('.main-content');
  const msgBox = document.getElementById('msgErroLogin');

  if (mainContent) {
    mainContent.style.display = 'none';
  }

  if (loginScreen) {
    loginScreen.style.display = 'flex';
    if (msgBox) {
      if (msgErro) {
        msgBox.textContent = msgErro;
        msgBox.style.display = 'block';
      } else {
        msgBox.style.display = 'none';
      }
    }
    const inputSenha = document.getElementById('inputLoginSenha');
    if (inputSenha) inputSenha.value = '';
    const inputEmail = document.getElementById('inputLoginEmail');
    if (inputEmail) setTimeout(() => inputEmail.focus(), 100);
  }
}

export function fecharModalLogin() {
  const loginScreen = document.getElementById('modalLogin');
  const mainContent = document.querySelector('.main-content');
  if (loginScreen) loginScreen.style.display = 'none';
  if (mainContent) mainContent.style.display = 'block';
  const msgBox = document.getElementById('msgErroLogin');
  if (msgBox) msgBox.style.display = 'none';
}

export function fazerLogout(solicitarConfirmacao = true) {
  if (solicitarConfirmacao && !confirm('Deseja realmente sair da sua sessão?')) {
    return;
  }
  state.token = null;
  state.usuario = null;
  localStorage.removeItem('spd_token');
  localStorage.removeItem('spd_usuario');
  updateAuthUI();
  abrirModalLogin('Você foi desconectado com sucesso.');
}

export async function realizarLogin(email, senha) {
  const msgBox = document.getElementById('msgErroLogin');
  const btnSubmit = document.getElementById('btnSubmeterLogin');

  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.textContent = 'Autenticando...';
  }

  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, senha }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Credenciais inválidas.');
    }

    state.token = data.token;
    state.usuario = data.usuario;
    localStorage.setItem('spd_token', data.token);
    localStorage.setItem('spd_usuario', JSON.stringify(data.usuario));

    fecharModalLogin();
    updateAuthUI();
  } catch (err) {
    if (msgBox) {
      msgBox.textContent = err.message;
      msgBox.style.display = 'block';
    }
  } finally {
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.textContent = 'Entrar';
    }
  }
}

export function updateAuthUI() {
  const userBadge = document.getElementById('userBadge');
  const userBadgeName = document.getElementById('userBadgeName');
  const userBadgeRole = document.getElementById('userBadgeRole');
  const btnAuthAction = document.getElementById('btnAuthAction');
  const sectionStats = document.getElementById('sectionStatsGrid');

  const adminTabs = document.querySelectorAll('.tab-admin');
  const adminViews = document.querySelectorAll('.tab-admin-view');
  const visitanteTabs = document.querySelectorAll('.tab-visitante');
  const visitanteViews = document.querySelectorAll('.tab-visitante-view');

  const mainContent = document.querySelector('.main-content');
  const loginScreen = document.getElementById('modalLogin');

  if (state.usuario && state.token) {
    // Usuário autenticado
    if (loginScreen) loginScreen.style.display = 'none';
    if (mainContent) mainContent.style.display = 'block';
    if (userBadge) userBadge.style.display = 'inline-flex';
    if (userBadgeName) userBadgeName.textContent = state.usuario.nome || state.usuario.email;
    if (userBadgeRole) {
      userBadgeRole.textContent = state.usuario.role === 'ADMIN' ? 'Administrador' : 'Docente';
      userBadgeRole.style.color = state.usuario.role === 'ADMIN' ? 'var(--primary-blue)' : 'var(--badge-presente-text)';
    }

    if (btnAuthAction) {
      btnAuthAction.textContent = 'Sair';
      btnAuthAction.onclick = () => fazerLogout(true);
    }

    if (state.usuario.role === 'VISITANTE') {
      // Visão exclusiva do VISITANTE (Docente)
      adminTabs.forEach(el => el.style.display = 'none');
      adminViews.forEach(el => el.style.display = 'none');
      if (sectionStats) sectionStats.style.display = 'none';
      document.getElementById('painelAvisosJustificativas')?.classList.add('hidden');

      visitanteTabs.forEach(el => el.style.display = 'flex');
      visitanteViews.forEach(el => el.style.display = 'none');

      if (typeof window.activateTab === 'function') {
        window.activateTab('btnNavMinhaFrequencia');
      }
    } else {
      // Visão do ADMINISTRADOR (Acesso Completo)
      adminTabs.forEach(el => el.style.display = 'flex');
      adminViews.forEach(el => el.style.display = '');
      if (sectionStats) sectionStats.style.display = 'grid';

      visitanteTabs.forEach(el => el.style.display = 'none');
      visitanteViews.forEach(el => el.style.display = 'none');

      if (typeof window.activateTab === 'function') {
        window.activateTab('btnNavFrequencia');
      }
      carregarEstatisticas();
      carregarAvisosJustificativas();
    }
  } else {
    // Usuário não autenticado
    if (mainContent) mainContent.style.display = 'none';
    if (loginScreen) loginScreen.style.display = 'flex';
    if (userBadge) userBadge.style.display = 'none';
    document.getElementById('painelAvisosJustificativas')?.classList.add('hidden');
    if (btnAuthAction) {
      btnAuthAction.textContent = 'Entrar';
      btnAuthAction.onclick = () => abrirModalLogin();
    }

    visitanteTabs.forEach(el => el.style.display = 'none');
    visitanteViews.forEach(el => el.style.display = 'none');
  }
}

export async function verificarSessao() {
  if (!state.token) {
    updateAuthUI();
    abrirModalLogin();
    return;
  }

  try {
    const res = await authFetch(`${API_BASE}/auth/me`);
    if (res.ok) {
      const usuario = await res.json();
      state.usuario = usuario;
      localStorage.setItem('spd_usuario', JSON.stringify(usuario));
      updateAuthUI();
    } else {
      fazerLogout(false);
      abrirModalLogin();
    }
  } catch (e) {
    console.error('Falha ao verificar sessão:', e);
    updateAuthUI();
  }
}

export function initAuth() {
  const btnAuthAction = document.getElementById('btnAuthAction');
  const btnFecharModal = document.getElementById('btnFecharLoginModal');
  const formLogin = document.getElementById('formLoginModal');

  if (btnFecharModal) {
    btnFecharModal.addEventListener('click', fecharModalLogin);
  }

  if (formLogin) {
    formLogin.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('inputLoginEmail').value.trim();
      const senha = document.getElementById('inputLoginSenha').value;
      realizarLogin(email, senha);
    });
  }

  const formJustificar = document.getElementById('formJustificarFalta');
  if (formJustificar) {
    formJustificar.addEventListener('submit', enviarSolicitacaoJustificativa);
  }
  document.getElementById('btnFecharModalJustificarFalta')?.addEventListener('click', fecharModalJustificarFalta);
  document.getElementById('btnCancelarJustificarFalta')?.addEventListener('click', fecharModalJustificarFalta);

  window.abrirModalJustificarFalta = abrirModalJustificarFalta;
  window.validarJustificativaAdmin = validarJustificativaAdmin;

  initUsuariosEvents();
}

/**
 * Painel Exclusivo do Visitante: Consulta de Faltas
 */
export async function carregarMinhasFaltas() {
  const tbody = document.getElementById('tbodyMinhasPresencas');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Carregando suas presenças e faltas...</td></tr>';

  try {
    const res = await authFetch(`${API_BASE}/indices/me`);
    if (!res.ok) throw new Error('Falha ao carregar seus índices de frequência');

    const data = await res.json();

    const elPresencas = document.getElementById('statMinhasPresencas');
    const elFaltas = document.getElementById('statMinhasFaltas');
    const elFaltasConsecutivas = document.getElementById('statMinhasFaltasConsecutivas');
    const elTaxa = document.getElementById('statMinhaTaxa');
    const alertaRisco = document.getElementById('alertaPessoalRisco');

    if (elPresencas) elPresencas.textContent = data.total_presencas || 0;
    if (elFaltas) elFaltas.textContent = data.total_faltas || 0;
    if (elFaltasConsecutivas) elFaltasConsecutivas.textContent = data.faltas_consecutivas_atuais || 0;
    if (elTaxa) elTaxa.textContent = `${parseFloat(data.taxa_assiduidade_geral || 0).toFixed(1)}%`;

    if (alertaRisco) {
      alertaRisco.style.display = (data.faltas_consecutivas_atuais >= 2) ? 'block' : 'none';
    }

    const historico = data.historico_presencas || [];

    if (historico.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Nenhum registro de reunião ou presença associado ao seu perfil.</td></tr>';
      return;
    }

    tbody.innerHTML = historico.map((p) => {
      let badgeStatus = '<span class="badge-text badge-presente">PRESENTE</span>';
      if (p.status === 'FALTA') {
        badgeStatus = '<span class="badge-text badge-falta">FALTA NÃO JUSTIFICADA</span>';
      } else if (p.status === 'JUSTIFICADA') {
        badgeStatus = '<span class="badge-text badge-justificada">FALTA JUSTIFICADA</span>';
      }

      let textoJustificativa = `<em>${escapeHtml(p.justificativa || '-')}</em>`;
      if (p.status === 'FALTA' && p.justificativa_status === 'PENDENTE') {
        textoJustificativa = `<em><span class="badge-text badge-justificada">AGUARDANDO VALIDAÇÃO</span> ${escapeHtml(p.justificativa_solicitacao || '')}</em>`;
      } else if (p.status === 'FALTA' && p.justificativa_status === 'REJEITADA') {
        textoJustificativa = `<em><span class="badge-text badge-falta">REJEITADA</span> ${escapeHtml(p.justificativa_solicitacao || '')}</em>`;
      }

      let acaoHtml = '—';
      if (p.status === 'FALTA') {
        const labelBotao = p.justificativa_status === 'PENDENTE' ? 'Alterar Justificativa' : 'Justificar Falta';
        const numeroEscapado = escapeHtml(String(p.reuniao_numero || '-')).replace(/'/g, "\\'");
        const solEscapada = escapeHtml(p.justificativa_solicitacao || '').replace(/'/g, "\\'");
        acaoHtml = `<button type="button" class="btn-table-action btn-table-edit" onclick="abrirModalJustificarFalta(${Number(p.presenca_id)}, '${numeroEscapado}', '${solEscapada}')">${labelBotao}</button>`;
      }

      return `
        <tr>
          <td><strong>Reunião #${escapeHtml(p.reuniao_numero || '-')}</strong></td>
          <td>${formatarData(p.reuniao_data)} às ${escapeHtml(p.reuniao_horario ? p.reuniao_horario.slice(0, 5) : '-')}</td>
          <td><span class="badge-text ${p.reuniao_tipo === 'EXTRAORDINARIA' ? 'badge-risco' : 'badge-presente'}">${escapeHtml(p.reuniao_tipo)}</span></td>
          <td>${escapeHtml(p.reuniao_pauta || 'Pauta regular')}</td>
          <td>${badgeStatus}</td>
          <td>${textoJustificativa}</td>
          <td>${acaoHtml}</td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" style="color: var(--accent-amber); text-align: center; padding: 1.5rem;">${escapeHtml(err.message)}</td></tr>`;
  }
}

export function abrirModalJustificarFalta(presencaId, reuniaoNumero, justificativaAtual = '') {
  const modal = document.getElementById('modalJustificarFalta');
  const inputId = document.getElementById('inputJustificarPresencaId');
  const inputTexto = document.getElementById('inputTextoJustificativa');
  const textoReuniao = document.getElementById('textoReuniaoJustificar');

  if (!modal) return;
  if (inputId) inputId.value = String(presencaId);
  if (inputTexto) inputTexto.value = justificativaAtual || '';
  if (textoReuniao) textoReuniao.textContent = `Reunião #${reuniaoNumero || '-'}: informe o motivo para análise do administrador.`;

  modal.style.display = 'flex';
  inputTexto?.focus();
}

export function fecharModalJustificarFalta() {
  const modal = document.getElementById('modalJustificarFalta');
  const form = document.getElementById('formJustificarFalta');
  if (modal) modal.style.display = 'none';
  if (form) form.reset();
}

export async function enviarSolicitacaoJustificativa(e) {
  e.preventDefault();
  const presencaId = document.getElementById('inputJustificarPresencaId')?.value;
  const justificativa = document.getElementById('inputTextoJustificativa')?.value.trim();
  const btnEnviar = document.getElementById('btnEnviarJustificativa');

  if (!presencaId || !justificativa) {
    alert('Informe o motivo da justificativa.');
    return;
  }

  if (btnEnviar) btnEnviar.disabled = true;

  try {
    const res = await authFetch(`${API_BASE}/indices/me/presencas/${presencaId}/justificar`, {
      method: 'POST',
      body: JSON.stringify({ justificativa }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Falha ao enviar justificativa.');

    alert('Justificativa enviada para validação do administrador.');
    fecharModalJustificarFalta();
    await carregarMinhasFaltas();
  } catch (err) {
    alert(`Erro: ${err.message}`);
  } finally {
    if (btnEnviar) btnEnviar.disabled = false;
  }
}

/**
 * Painel de Avisos de Justificativa para o ADMIN validar
 */
export async function carregarAvisosJustificativas() {
  const painel = document.getElementById('painelAvisosJustificativas');
  const lista = document.getElementById('listaAvisosJustificativas');
  const badge = document.getElementById('badgeTotalAvisosJustificativas');

  if (!painel || !lista || state.usuario?.role !== 'ADMIN') return;

  try {
    const res = await authFetch(`${API_BASE}/reunioes/justificativas-pendentes`);
    if (!res.ok) return;

    const pendentes = await res.json();
    if (!Array.isArray(pendentes) || pendentes.length === 0) {
      painel.classList.add('hidden');
      lista.innerHTML = '';
      if (badge) badge.textContent = '0 pendentes';
      return;
    }

    painel.classList.remove('hidden');
    if (badge) {
      badge.textContent = `${pendentes.length} pendente${pendentes.length === 1 ? '' : 's'}`;
    }

    lista.innerHTML = pendentes.map((item) => `
      <div class="aviso-justificativa-item" data-presenca-id="${item.presenca_id}">
        <div class="aviso-justificativa-info">
          <div>
            <strong>${escapeHtml(item.docente_nome)}</strong>
            ${item.docente_siape ? `<span class="aviso-justificativa-meta">(SIAPE: ${escapeHtml(item.docente_siape)})</span>` : ''}
            &mdash; <strong>Reunião #${escapeHtml(item.reuniao_numero || '-')}</strong>
            <span class="aviso-justificativa-meta">(${formatarData(item.reuniao_data)})</span>
          </div>
          <div>Justificativa solicitada: <em>"${escapeHtml(item.justificativa_solicitacao || '')}"</em></div>
        </div>
        <div class="aviso-justificativa-actions">
          <button type="button" class="btn-table-action btn-table-edit" onclick="validarJustificativaAdmin(${Number(item.presenca_id)}, 'APROVAR')">
            Aprovar
          </button>
          <button type="button" class="btn-table-action btn-table-delete" onclick="validarJustificativaAdmin(${Number(item.presenca_id)}, 'REJEITAR')">
            Rejeitar
          </button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.warn('Erro ao carregar avisos de justificativa:', err.message);
  }
}

export async function validarJustificativaAdmin(presencaId, decisao) {
  try {
    const res = await authFetch(`${API_BASE}/reunioes/presencas/${presencaId}/validar-justificativa`, {
      method: 'PATCH',
      body: JSON.stringify({ decisao }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Falha ao validar justificativa.');

    await Promise.all([
      carregarAvisosJustificativas(),
      carregarEstatisticas(),
    ]);
  } catch (err) {
    alert(`Erro: ${err.message}`);
  }
}

/**
 * Painel Exclusivo do Visitante: Próximas Reuniões Agendadas
 */
export async function carregarReunioesAgendadasDocente() {
  const tbody = document.getElementById('tbodyReunioesAgendadasDocente');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Buscando reuniões agendadas...</td></tr>';

  try {
    const res = await authFetch(`${API_BASE}/reunioes?status=AGENDADA`);
    if (!res.ok) throw new Error('Falha ao listar próximas reuniões marcadas.');

    const reunioes = await res.json();

    if (reunioes.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Não há reuniões marcadas para o seu colegiado no momento.</td></tr>';
      return;
    }

    tbody.innerHTML = reunioes.map((r) => `
      <tr>
        <td><strong>#${escapeHtml(r.numero)}</strong></td>
        <td><span class="badge-text ${r.tipo === 'EXTRAORDINARIA' ? 'badge-risco' : 'badge-presente'}">${escapeHtml(r.tipo)}</span></td>
        <td>${formatarData(r.data)} às ${escapeHtml(r.horario ? r.horario.slice(0, 5) : '-')}</td>
        <td>${escapeHtml(r.pauta || 'A definir')}</td>
        <td>${r.local_link ? `<a href="${escapeHtml(r.local_link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.local_link)}</a>` : 'Sala de Reuniões Presencial'}</td>
        <td><span class="badge-text badge-risco">AGENDADA</span></td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="color: var(--accent-amber); text-align: center; padding: 1.5rem;">${escapeHtml(err.message)}</td></tr>`;
  }
}

/**
 * Gestão de Usuários (Apenas Admin)
 */
export async function carregarSelectDocentes() {
  const select = document.getElementById('inputUserDocente');
  if (!select) return;

  try {
    const res = await authFetch(`${API_BASE}/docentes`);
    if (!res.ok) throw new Error('Falha ao carregar lista de docentes.');

    const docentes = await res.json();
    state.docentesList = docentes;

    if (docentes.length === 0) {
      select.innerHTML = '<option value="">Nenhum docente cadastrado</option>';
      return;
    }

    select.innerHTML = '<option value="">-- Selecione o Docente --</option>' +
      docentes.map(d => `<option value="${d.id}">${escapeHtml(d.nome)} (SIAPE: ${escapeHtml(d.siape || '-')})</option>`).join('');

    select.onchange = () => {
      const selectedId = parseInt(select.value, 10);
      const doc = docentes.find(d => d.id === selectedId);
      const inputNome = document.getElementById('inputUserNome');
      if (doc && inputNome && !inputNome.value) {
        inputNome.value = doc.nome;
      }
    };
  } catch (e) {
    select.innerHTML = `<option value="">Erro ao carregar: ${escapeHtml(e.message)}</option>`;
  }
}

export async function carregarListaUsuarios() {
  const tbody = document.getElementById('tbodyListaUsuarios');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Carregando usuários...</td></tr>';

  try {
    const res = await authFetch(`${API_BASE}/usuarios`);
    if (!res.ok) throw new Error('Falha ao listar usuários.');

    const usuarios = await res.json();

    if (usuarios.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Nenhum usuário cadastrado.</td></tr>';
      return;
    }

    tbody.innerHTML = usuarios.map(u => `
      <tr>
        <td><strong>${escapeHtml(u.nome)}</strong></td>
        <td><code>${escapeHtml(u.email)}</code></td>
        <td>
          <span class="badge-text ${u.role === 'ADMIN' ? 'badge-presente' : 'badge-risco'}">
            ${u.role === 'ADMIN' ? 'ADMINISTRADOR' : 'VISITANTE (DOCENTE)'}
          </span>
        </td>
        <td>${u.docente_nome ? `${escapeHtml(u.docente_nome)} (SIAPE: ${escapeHtml(u.docente_siape || '-')})` : '<em>Não aplicável</em>'}</td>
        <td>
          <span style="color: ${u.ativo ? 'var(--badge-presente-text)' : 'var(--badge-falta-text)'}; font-weight: 600;">
            ${u.ativo ? 'Ativo' : 'Inativo'}
          </span>
        </td>
      </tr>
    `).join('');
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="5" style="color: var(--accent-amber); text-align: center; padding: 1.5rem;">${escapeHtml(e.message)}</td></tr>`;
  }
}

export function initUsuariosEvents() {
  const roleSelect = document.getElementById('inputUserRole');
  const campoDocente = document.getElementById('campoSelectDocente');
  const formCriar = document.getElementById('formCriarUsuario');
  const alertaBox = document.getElementById('alertaCriarUsuario');

  if (roleSelect && campoDocente) {
    roleSelect.addEventListener('change', () => {
      campoDocente.style.display = (roleSelect.value === 'VISITANTE') ? 'block' : 'none';
      const selectDocente = document.getElementById('inputUserDocente');
      if (selectDocente) {
        selectDocente.required = (roleSelect.value === 'VISITANTE');
      }
    });
  }

  if (formCriar) {
    formCriar.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (alertaBox) alertaBox.style.display = 'none';

      const role = document.getElementById('inputUserRole').value;
      const docenteId = document.getElementById('inputUserDocente').value;
      const nome = document.getElementById('inputUserNome').value.trim();
      const email = document.getElementById('inputUserEmail').value.trim();
      const senha = document.getElementById('inputUserSenha').value;

      if (role === 'VISITANTE' && !docenteId) {
        if (alertaBox) {
          alertaBox.textContent = 'Selecione um docente para vincular ao usuário visitante.';
          alertaBox.style.background = '#fee2e2';
          alertaBox.style.color = '#991b1b';
          alertaBox.style.display = 'block';
        }
        return;
      }

      try {
        const res = await authFetch(`${API_BASE}/usuarios`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nome,
            email,
            senha,
            role,
            docente_id: role === 'VISITANTE' ? parseInt(docenteId, 10) : null
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Falha ao cadastrar usuário');

        if (alertaBox) {
          alertaBox.textContent = `✅ Usuário ${data.nome} (${data.role}) criado com sucesso!`;
          alertaBox.style.background = 'var(--badge-presente-bg)';
          alertaBox.style.color = 'var(--badge-presente-text)';
          alertaBox.style.display = 'block';
        }

        formCriar.reset();
        carregarListaUsuarios();
      } catch (err) {
        if (alertaBox) {
          alertaBox.textContent = `❌ ${err.message}`;
          alertaBox.style.background = '#fee2e2';
          alertaBox.style.color = '#991b1b';
          alertaBox.style.display = 'block';
        }
      }
    });
  }
}
