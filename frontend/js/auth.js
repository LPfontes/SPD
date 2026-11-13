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
  const modal = document.getElementById('modalLogin');
  const msgBox = document.getElementById('msgErroLogin');
  if (modal) {
    modal.style.display = 'flex';
    if (msgBox) {
      if (msgErro) {
        msgBox.textContent = msgErro;
        msgBox.style.display = 'block';
      } else {
        msgBox.style.display = 'none';
      }
    }
    const inputEmail = document.getElementById('inputLoginEmail');
    if (inputEmail) setTimeout(() => inputEmail.focus(), 100);
  }
}

export function fecharModalLogin() {
  const modal = document.getElementById('modalLogin');
  if (modal) modal.style.display = 'none';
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

  if (state.usuario && state.token) {
    // Usuário autenticado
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

      visitanteTabs.forEach(el => el.style.display = 'flex');
      visitanteViews.forEach(el => el.style.display = 'none');

      if (typeof window.activateTab === 'function') {
        window.activateTab('btnNavMinhaFrequencia');
      }
    } else {
      // Visão do ADMINISTRADOR (Acesso Completo)
      adminTabs.forEach(el => el.style.display = 'flex');
      if (sectionStats) sectionStats.style.display = 'grid';

      visitanteTabs.forEach(el => el.style.display = 'none');
      visitanteViews.forEach(el => el.style.display = 'none');

      if (typeof window.activateTab === 'function') {
        window.activateTab('btnNavFrequencia');
      }
      carregarEstatisticas();
    }
  } else {
    // Usuário não autenticado
    if (userBadge) userBadge.style.display = 'none';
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

  initUsuariosEvents();
}

/**
 * Painel Exclusivo do Visitante: Consulta de Faltas
 */
export async function carregarMinhasFaltas() {
  const tbody = document.getElementById('tbodyMinhasPresencas');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Carregando suas presenças e faltas...</td></tr>';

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
      tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Nenhum registro de reunião ou presença associado ao seu perfil.</td></tr>';
      return;
    }

    tbody.innerHTML = historico.map((p) => {
      let badgeStatus = '<span class="badge-text badge-presente">PRESENTE</span>';
      if (p.status === 'FALTA') {
        badgeStatus = '<span class="badge-text badge-falta">FALTA NÃO JUSTIFICADA</span>';
      } else if (p.status === 'JUSTIFICADA') {
        badgeStatus = '<span class="badge-text badge-justificada">FALTA JUSTIFICADA</span>';
      }

      return `
        <tr>
          <td><strong>Reunião #${escapeHtml(p.reuniao_numero || '-')}</strong></td>
          <td>${formatarData(p.reuniao_data)} às ${escapeHtml(p.reuniao_horario ? p.reuniao_horario.slice(0, 5) : '-')}</td>
          <td><span class="badge-text ${p.reuniao_tipo === 'EXTRAORDINARIA' ? 'badge-risco' : 'badge-presente'}">${escapeHtml(p.reuniao_tipo)}</span></td>
          <td>${escapeHtml(p.reuniao_pauta || 'Pauta regular')}</td>
          <td>${badgeStatus}</td>
          <td><em>${escapeHtml(p.justificativa || '-')}</em></td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="color: var(--accent-amber); text-align: center; padding: 1.5rem;">${escapeHtml(err.message)}</td></tr>`;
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
