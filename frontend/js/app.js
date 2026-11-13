/**
 * SPD - Sistema de Gestão e Assiduidade de Colegiado
 * Frontend Script
 * Diretrizes: Minimalista, Sem Ícones, Sólido (Sem Glassmorphism), Dark/White Mode
 */

// Configuração da URL da API: aponta para a porta 3000 quando em ambiente local desacoplado (ex: porta 5000)
const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && window.location.port !== '3000'
  ? 'http://localhost:3000/api'
  : '/api';

// Estado global da aplicação na sessão
const state = {
  colegiadoId: null,
  ocrResultado: null,
  docentesList: [],
  reunioesList: [],
  indicesList: [],
  token: localStorage.getItem('spd_token') || null,
  usuario: JSON.parse(localStorage.getItem('spd_usuario') || 'null'),
};

/**
 * Utilitário para requisições autenticadas à API com token JWT
 */
async function authFetch(url, options = {}) {
  const headers = { ...options.headers };
  if (state.token) {
    headers['Authorization'] = `Bearer ${state.token}`;
  }
  if (!headers['Content-Type'] && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, { ...options, headers });

  if (response.status === 401) {
    // Sessão expirada ou token revogado
    console.warn('Sessão expirada. Redirecionando para login.');
    fazerLogout(false);
    abrirModalLogin('Sua sessão expirou. Por favor, autentique-se novamente.');
  }

  return response;
}

// ============================================================================
// 1. GERENCIADOR DE TEMAS (DARK / WHITE MODE)
// ============================================================================
function initTheme() {
  const btnToggle = document.getElementById('btnThemeToggle');
  const savedTheme = localStorage.getItem('spd_theme') || 'light';
  
  applyTheme(savedTheme);

  if (btnToggle) {
    btnToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      const next = current === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      localStorage.setItem('spd_theme', next);
    });
  }
}

function applyTheme(theme) {
  const btnToggle = document.getElementById('btnThemeToggle');
  if (theme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
    if (btnToggle) btnToggle.textContent = 'Modo Claro';
  } else {
    document.documentElement.removeAttribute('data-theme');
    if (btnToggle) btnToggle.textContent = 'Modo Escuro';
  }
}

// ============================================================================
// 2. NAVEGAÇÃO ENTRE AS TABS (CABEÇALHO DE TABS)
// ============================================================================
function initNavigation() {
  const tabs = [
    {
      btnId: 'btnNavFrequencia',
      secId: 'sectionFrequencia',
      onActivate: null
    },
    {
      btnId: 'btnNavPresencas',
      secId: 'sectionPresencas',
      onActivate: carregarHistoricoReunioes
    },
    {
      btnId: 'btnNavRelatorios',
      secId: 'sectionRelatorios',
      onActivate: carregarRelatorios
    },
    {
      btnId: 'btnNavUsuarios',
      secId: 'sectionUsuarios',
      onActivate: () => {
        carregarSelectDocentes();
        carregarListaUsuarios();
      }
    },
    {
      btnId: 'btnNavMinhaFrequencia',
      secId: 'sectionMinhaFrequencia',
      onActivate: carregarMinhasFaltas
    },
    {
      btnId: 'btnNavReunioesAgendadas',
      secId: 'sectionReunioesAgendadas',
      onActivate: carregarReunioesAgendadasDocente
    }
  ];

  function activateTab(tabBtnId) {
    tabs.forEach(({ btnId, secId, onActivate }) => {
      const btn = document.getElementById(btnId);
      const sec = document.getElementById(secId);
      const isActive = (btnId === tabBtnId);

      if (btn) {
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      }

      if (sec) {
        sec.classList.toggle('active', isActive);
        sec.style.display = isActive ? 'block' : 'none';
      }

      if (isActive && typeof onActivate === 'function') {
        onActivate();
      }
    });
  }

  window.activateTab = activateTab;

  tabs.forEach(({ btnId }) => {
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.addEventListener('click', () => {
        activateTab(btnId);
      });
    }
  });
}

// ============================================================================
// 3. CARREGAMENTO DE ESTATÍSTICAS DO PAINEL DE ABERTURA
// ============================================================================
async function carregarEstatisticas() {
  try {
    // 1. Docentes
    const resDocentes = await authFetch(`${API_BASE}/docentes`);
    if (resDocentes.ok) {
      const docs = await resDocentes.json();
      state.docentesList = docs;
      const el = document.getElementById('statTotalDocentes');
      if (el) el.textContent = docs.length;
      if (docs.length > 0 && docs[0].colegiado_id) {
        state.colegiadoId = docs[0].colegiado_id;
      }
    }

    // 2. Reuniões Concluídas
    const resReunioes = await authFetch(`${API_BASE}/reunioes?status=CONCLUIDA`);
    if (resReunioes.ok) {
      const reunioes = await resReunioes.json();
      const el = document.getElementById('statReunioesConcluidas');
      if (el) el.textContent = reunioes.length;
    }

    // 3. Docentes em Risco (US4)
    const resRisco = await authFetch(`${API_BASE}/indices/risco`);
    if (resRisco.ok) {
      const emRisco = await resRisco.json();
      const el = document.getElementById('statDocentesRisco');
      if (el) el.textContent = emRisco.length;
    }
  } catch (err) {
    console.warn('Erro ao carregar estatísticas do backend:', err.message);
  }
}

// ============================================================================
// 4. FLUXO DE FREQUÊNCIA: OCR E PREVENÇÃO DE FALSOS POSITIVOS
// ============================================================================
function initFrequenciaOcr() {
  const btnProcessar = document.getElementById('btnProcessarOcr');
  const btnExemplo = document.getElementById('btnTestarImagemExemplo');
  const inputFile = document.getElementById('inputOcrFile');
  const btnCancelar = document.getElementById('btnCancelarOcr');
  const btnConfirmarAta = document.getElementById('btnConfirmarAtaOcr');

  // Envio de arquivo de imagem real
  if (btnProcessar) {
    btnProcessar.addEventListener('click', async () => {
      if (!inputFile.files || inputFile.files.length === 0) {
        alert('Por favor, selecione uma imagem ou arquivo de frequência antes de processar.');
        return;
      }

      const file = inputFile.files[0];
      const formData = new FormData();
      formData.append('imagem', file);
      if (state.colegiadoId) {
        formData.append('colegiado_id', state.colegiadoId);
      }

      btnProcessar.disabled = true;
      btnProcessar.textContent = 'Processando OCR (Aguarde)...';

      try {
        const response = await authFetch(`${API_BASE}/reunioes/ocr-frequencia`, {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          const err = await response.json();
          throw new Error(err.error || 'Falha no processamento da imagem');
        }

        const data = await response.json();
        state.ocrResultado = data;
        renderizarConferenciaOcr(data);
      } catch (err) {
        alert(`Erro ao processar imagem via OCR: ${err.message}`);
      } finally {
        btnProcessar.disabled = false;
        btnProcessar.textContent = 'Processar Imagem OCR';
      }
    });
  }

  // Envio de exemplo da folha oficial UFPB (teste1.png)
  if (btnExemplo) {
    btnExemplo.addEventListener('click', async () => {
      btnExemplo.disabled = true;
      btnExemplo.textContent = 'Carregando Amostra...';

      const textoAmostraUfpb = `
UNIVERSIDADE FEDERAL DA PARAÍBA
COLEGIADO DO DEPARTAMENTO DE REGISTRO, PROMOÇÃO E ASSISTÊNCIA À SAÚDE (DRPAS)
FOLHA DE FREQUÊNCIA - 31ª Reunião Ordinária
Dia 16/10/2026 às 14h

N. NOME SIAPE ASSINATURA
01 Andréa Mendes Araújo 17467132
02 Ângela Amorim de Araújo 25260118
03 Anna Cláudia Freire de Araújo Patrício 1048500
04 Anne Karoline Cândido Araújo 1063380
05 Betânia Maria Pereira dos Santos 23007873 AFASTAMENTO
06 Eugênio de Carvalho Saraiva 1226923
07 Fernanda Maria Chianca da Silva 22226989
08 Flavia Danielli Martins Lima 1356768
09 Gracimary Alves Teixeira 1839262
10 Ivanilda Lacerda Pedrosa 14205471
11 Ismênia Mangueira Soares 2675125
12 Jairo de Pontes Gomes 2638277
13 Joana Darc Lyra Batista 1135972
14 Juliana Nunes Abath Cananéa -
15 Kalina Costa de Oliveira Dias 1562296
16 Marcella Costa Souto Duarte 30466608
17 Márcia Rique Carício 17342046
18 Márcia Virgínia Di Lorenzo Florêncio 24727926
19 Maria Aparecida Tavares Fialho Bezerra 50269
20 Mariza de Oliveira Pinheiro 707226
21 Marisa Demarzo 1303611
22 Nathalia Costa Gonzaga Saraiva 1173648
23 Sandra Cristina Moraes de Souza 1748281
24 Silvana Maria de Medeiros 2645851
25 Simone Helena dos Santos Oliveira 1438964
TÉCNICO EM ENFERMAGEM Aline Paiva Feitosa 1109012
TÉCNICO EM ENFERMAGEM Maria do Socorro Cordeiro 1289114
      `;

      try {
        const response = await authFetch(`${API_BASE}/reunioes/ocr-texto`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            texto: textoAmostraUfpb,
            colegiado_id: state.colegiadoId,
          }),
        });

        if (!response.ok) {
          throw new Error('Erro ao processar texto OCR de teste');
        }

        const data = await response.json();
        state.ocrResultado = data;
        renderizarConferenciaOcr(data);
      } catch (err) {
        alert(err.message);
      } finally {
        btnExemplo.disabled = false;
        btnExemplo.textContent = 'Carregar Exemplo UFPB (teste1.png)';
      }
    });
  }

  if (btnCancelar) {
    btnCancelar.addEventListener('click', () => {
      const painel = document.getElementById('painelConferenciaOcr');
      if (painel) painel.style.display = 'none';
      state.ocrResultado = null;
    });
  }

  if (btnConfirmarAta) {
    btnConfirmarAta.addEventListener('click', confirmarEGravarAta);
  }
}

// Renderiza a conferência com separação entre Reconhecidos e Não Encontrados (Prevenção de Falsos Positivos)
function renderizarConferenciaOcr(dados) {
  const painel = document.getElementById('painelConferenciaOcr');
  const tbody = document.getElementById('tbodyOcrConferencia');
  const alertaNaoEnc = document.getElementById('alertaNaoEncontrados');

  if (!painel || !tbody) return;

  painel.style.display = 'block';
  tbody.innerHTML = '';

  const reconhecidos = dados.reconhecidos || [];
  const naoEncontrados = dados.nao_encontrados || [];

  if (naoEncontrados.length > 0) {
    if (alertaNaoEnc) {
      alertaNaoEnc.style.display = 'block';
      alertaNaoEnc.innerHTML = `<strong>Atenção:</strong> Detectamos ${naoEncontrados.length} nome(s) que ainda não constam no banco de dados. Use a opção "+ Adicionar Docente" para vinculá-los com segurança e evitar falsos positivos antes de gravar a ata.`;
    }
  } else {
    if (alertaNaoEnc) alertaNaoEnc.style.display = 'none';
  }

  // 1. Renderiza os Não Encontrados Primeiro (para revisão do usuário)
  naoEncontrados.forEach((item, index) => {
    const tr = document.createElement('tr');
    tr.style.backgroundColor = 'var(--bg-surface-alt)';
    tr.innerHTML = `
      <td>
        <strong style="color: var(--accent-amber);">${escapeHtml(item.nome_lido || item.nome)}</strong>
        <span class="badge-text badge-falta" style="margin-left: 0.5rem;">Não Cadastrado</span>
      </td>
      <td><code>${escapeHtml(item.siape_lido || item.siape || '-')}</code></td>
      <td><span class="badge-text badge-falta">${escapeHtml(item.status_sugerido || 'FALTA')}</span></td>
      <td>${escapeHtml(item.justificativa || 'Pendente de validação')}</td>
      <td>
        <button class="btn-secondary btn-adicionar-docente-ocr" data-index="${index}" type="button" style="padding: 0.35rem 0.65rem; font-size: 0.8rem; border-color: var(--accent-amber); color: var(--accent-amber);">
          + Adicionar Docente
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // 2. Renderiza os Reconhecidos
  reconhecidos.forEach((item, index) => {
    const tr = document.createElement('tr');
    const badgeClass = item.status_sugerido === 'PRESENTE' 
      ? 'badge-presente' 
      : item.status_sugerido === 'JUSTIFICADA' 
        ? 'badge-justificada' 
        : 'badge-falta';

    tr.innerHTML = `
      <td>
        <strong>${escapeHtml(item.nome)}</strong>
      </td>
      <td><code>${escapeHtml(item.siape || '-')}</code></td>
      <td>
        <select class="select-status-docente" data-index="${index}" style="padding: 0.3rem 0.5rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); font-size: 0.85rem; background: var(--bg-surface); color: var(--text-main);">
          <option value="PRESENTE" ${item.status_sugerido === 'PRESENTE' ? 'selected' : ''}>PRESENTE</option>
          <option value="FALTA" ${item.status_sugerido === 'FALTA' ? 'selected' : ''}>FALTA</option>
          <option value="JUSTIFICADA" ${item.status_sugerido === 'JUSTIFICADA' ? 'selected' : ''}>JUSTIFICADA</option>
        </select>
      </td>
      <td>
        <input type="text" class="input-justificativa-docente" data-index="${index}" value="${escapeHtml(item.justificativa || '')}" placeholder="Opcional..." style="padding: 0.3rem 0.5rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); font-size: 0.85rem; width: 100%; max-width: 200px; background: var(--bg-surface); color: var(--text-main);">
      </td>
      <td>
        <span class="badge-text ${badgeClass}">Reconhecido</span>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // Vincula evento dos botões de adicionar docente
  document.querySelectorAll('.btn-adicionar-docente-ocr').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const idx = e.target.getAttribute('data-index');
      await adicionarDocenteOcr(idx);
    });
  });
}

// Adiciona um docente diretamente a partir do OCR assistido
async function adicionarDocenteOcr(idx) {
  if (!state.ocrResultado || !state.ocrResultado.nao_encontrados[idx]) return;

  const item = state.ocrResultado.nao_encontrados[idx];
  const nomeConfirmado = prompt('Confirme ou ajuste o Nome do Docente:', item.nome_lido || item.nome);
  if (!nomeConfirmado) return;

  const siapeConfirmado = prompt('Confirme ou informe o SIAPE (deixe em branco se TAE ou sem SIAPE):', item.siape_lido || item.siape || '');

  try {
    const payload = {
      nome: nomeConfirmado.trim(),
      siape: siapeConfirmado ? siapeConfirmado.trim() : null,
      colegiado_id: state.colegiadoId || 1,
      cargo: 'Membro Colegiado',
    };

    const res = await authFetch(`${API_BASE}/docentes/confirmar-ocr`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Erro ao cadastrar docente');
    }

    const novoDocente = await res.json();

    // Move de nao_encontrados para reconhecidos
    state.ocrResultado.nao_encontrados.splice(idx, 1);
    state.ocrResultado.reconhecidos.push({
      docente_id: novoDocente.id,
      nome: novoDocente.nome,
      siape: novoDocente.siape,
      status_sugerido: item.status_sugerido || 'PRESENTE',
      justificativa: item.justificativa || null,
    });

    // Re-renderiza a lista
    renderizarConferenciaOcr(state.ocrResultado);
    carregarEstatisticas();
    alert(`Docente "${novoDocente.nome}" cadastrado com sucesso!`);
  } catch (err) {
    alert(`Falha ao adicionar docente: ${err.message}`);
  }
}

// Grava a Reunião e a Folha de Presenças Atomicamente
async function confirmarEGravarAta() {
  if (!state.ocrResultado || !state.ocrResultado.reconhecidos || state.ocrResultado.reconhecidos.length === 0) {
    alert('Nenhum docente reconhecido para gravar na ata.');
    return;
  }

  const cabecalho = state.ocrResultado.cabecalho || {};
  const numero = cabecalho.numero || prompt('Informe o Número da Reunião:', '31');
  const tipo = cabecalho.tipo || 'ORDINARIA';
  const dataReuniao = cabecalho.data || prompt('Informe a Data (YYYY-MM-DD):', new Date().toISOString().slice(0, 10));

  try {
    // 1. Cria a reunião
    const resReuniao = await authFetch(`${API_BASE}/reunioes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        colegiado_id: state.colegiadoId || 1,
        numero: parseInt(numero, 10),
        tipo: tipo,
        data: dataReuniao,
        pauta: `Reunião ${tipo.toLowerCase()} com registro por chamada/OCR.`,
      }),
    });

    if (!resReuniao.ok) {
      const err = await resReuniao.json();
      throw new Error(err.error || 'Erro ao criar a reunião.');
    }

    const reuniaoCriada = await resReuniao.json();
    const reuniaoId = reuniaoCriada.id;

    // 2. Coleta os status atualizados na tela
    const selectElements = document.querySelectorAll('.select-status-docente');
    const inputJustificativaElements = document.querySelectorAll('.input-justificativa-docente');

    const presencasPayload = state.ocrResultado.reconhecidos.map((rec, i) => {
      const statusSelect = selectElements[i] ? selectElements[i].value : rec.status_sugerido;
      const justInput = inputJustificativaElements[i] ? inputJustificativaElements[i].value.trim() : rec.justificativa;

      return {
        docente_id: rec.docente_id,
        status: statusSelect,
        justificativa: statusSelect === 'JUSTIFICADA' ? (justInput || 'Afastamento/Licença') : null,
      };
    });

    // 3. Grava presenças em lote no backend
    const resPresencas = await authFetch(`${API_BASE}/reunioes/${reuniaoId}/presencas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ presencas: presencasPayload }),
    });

    if (!resPresencas.ok) {
      const err = await resPresencas.json();
      throw new Error(err.error || 'Erro ao registrar presenças.');
    }

    alert('✅ Ata e presenças registradas com sucesso no sistema!');
    document.getElementById('painelConferenciaOcr').style.display = 'none';
    state.ocrResultado = null;

    carregarEstatisticas();
    carregarHistoricoReunioes();
  } catch (err) {
    alert(`Erro ao confirmar ata: ${err.message}`);
  }
}

// ============================================================================
// 5. HISTÓRICO DE REUNIÕES E PRESENÇAS
// ============================================================================
async function carregarHistoricoReunioes() {
  const tbody = document.getElementById('tbodyListaReunioes');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 1.5rem;">Carregando reuniões...</td></tr>';

  try {
    const res = await authFetch(`${API_BASE}/reunioes`);
    if (!res.ok) throw new Error('Falha ao listar reuniões');

    const reunioes = await res.json();
    state.reunioesList = reunioes;

    if (reunioes.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color: var(--text-muted); padding: 1.5rem;">Nenhuma reunião cadastrada até o momento.</td></tr>';
      return;
    }

    tbody.innerHTML = reunioes.map((r) => `
      <tr>
        <td><strong>#${r.numero}</strong></td>
        <td><span class="badge-text ${r.tipo === 'EXTRAORDINARIA' ? 'badge-risco' : 'badge-presente'}">${escapeHtml(r.tipo)}</span></td>
        <td>${formatarData(r.data)}</td>
        <td><span class="badge-text ${r.status === 'CONCLUIDA' ? 'badge-presente' : 'badge-justificada'}">${escapeHtml(r.status)}</span></td>
        <td>${r.total_presentes || 0} / ${r.total_convocados || 0}</td>
        <td>
          <button class="btn-secondary" onclick="alert('Visualização de ata da reunião #${r.numero}');" style="padding: 0.3rem 0.6rem; font-size: 0.8rem;">
            Ver Ata
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="color: var(--accent-amber); text-align: center; padding: 1rem;">${err.message}</td></tr>`;
  }
}

// ============================================================================
// 6. RELATÓRIOS E INDICADORES DE ASSIDUIDADE
// ============================================================================
async function carregarRelatorios() {
  const tbody = document.getElementById('tbodyRelatorioIndices');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding: 1.5rem;">Carregando dados analíticos...</td></tr>';

  try {
    const res = await authFetch(`${API_BASE}/indices`);
    if (!res.ok) throw new Error('Erro ao buscar índices');

    const indices = await res.json();
    state.indicesList = indices;

    if (indices.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; color: var(--text-muted); padding: 1.5rem;">Nenhum dado de assiduidade computado.</td></tr>';
      return;
    }

    tbody.innerHTML = indices.map((item) => {
      let badgeSituacao = '<span class="badge-text badge-presente">REGULAR</span>';
      if (item.historico_infracao) {
        badgeSituacao = '<span class="badge-text badge-falta">INFRAÇÃO REGISTRADA (US5)</span>';
      } else if (item.em_risco) {
        badgeSituacao = '<span class="badge-text badge-risco">EM RISCO (2 FALTAS)</span>';
      }

      return `
        <tr>
          <td><strong>${escapeHtml(item.docente_nome)}</strong></td>
          <td><code>${escapeHtml(item.docente_siape || '-')}</code></td>
          <td>${escapeHtml(item.colegiado_nome || 'DRPAS')}</td>
          <td>${item.total_reunioes}</td>
          <td>${item.total_presencas}</td>
          <td>${item.total_faltas}</td>
          <td style="font-weight: 700; color: ${item.faltas_consecutivas >= 2 ? 'var(--accent-amber)' : 'inherit'};">
            ${item.faltas_consecutivas}
          </td>
          <td><strong>${parseFloat(item.percentual_presenca || 0).toFixed(1)}%</strong></td>
          <td>${badgeSituacao}</td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="9" style="color: var(--accent-amber); text-align: center; padding: 1rem;">${err.message}</td></tr>`;
  }
}

// ============================================================================
// HELPERS
// ============================================================================
function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatarData(dataIso) {
  if (!dataIso) return '-';
  const d = new Date(dataIso);
  if (isNaN(d.getTime())) return dataIso;
  return d.toLocaleDateString('pt-BR');
}

// ============================================================================
// 7. SISTEMA DE AUTENTICAÇÃO E PERFIS (ADMIN E VISITANTE/DOCENTE)
// ============================================================================
function abrirModalLogin(msgErro = null) {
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

function fecharModalLogin() {
  const modal = document.getElementById('modalLogin');
  if (modal) modal.style.display = 'none';
  const msgBox = document.getElementById('msgErroLogin');
  if (msgBox) msgBox.style.display = 'none';
}

function fazerLogout(solicitarConfirmacao = true) {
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

async function realizarLogin(email, senha) {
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

function updateAuthUI() {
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

      // Ativa aba padrão do docente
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

    // Por padrão esconde visitante e mantém abas gerais ou pede login
    visitanteTabs.forEach(el => el.style.display = 'none');
    visitanteViews.forEach(el => el.style.display = 'none');
  }
}

async function verificarSessao() {
  if (!state.token) {
    updateAuthUI();
    // Exibe modal de login inicial para facilitar acesso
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

function initAuthEvents() {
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
}

// ============================================================================
// 8. PAINEL EXCLUSIVO DO DOCENTE VISITANTE (FALTAS, FREQUÊNCIA E REUNIÕES)
// ============================================================================
async function carregarMinhasFaltas() {
  const tbody = document.getElementById('tbodyMinhasPresencas');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Carregando suas presenças e faltas...</td></tr>';

  try {
    const res = await authFetch(`${API_BASE}/indices/me`);
    if (!res.ok) throw new Error('Falha ao carregar seus índices de frequência');

    const data = await res.json();

    // Atualiza cards de métricas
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

async function carregarReunioesAgendadasDocente() {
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

// ============================================================================
// 9. GESTÃO DE USUÁRIOS E ACESSOS (PAINEL DO ADMINISTRADOR)
// ============================================================================
async function carregarSelectDocentes() {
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
      docentes.map(d => `<option value="${d.id}">${escapeHtml(d.nome)} (SIAPE: ${escapeHtml(d.siape)})</option>`).join('');

    // Preenche automaticamente o nome se selecionado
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

async function carregarListaUsuarios() {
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

function initUsuariosEvents() {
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
      alertaBox.style.display = 'none';

      const role = document.getElementById('inputUserRole').value;
      const docenteId = document.getElementById('inputUserDocente').value;
      const nome = document.getElementById('inputUserNome').value.trim();
      const email = document.getElementById('inputUserEmail').value.trim();
      const senha = document.getElementById('inputUserSenha').value;

      if (role === 'VISITANTE' && !docenteId) {
        alertaBox.textContent = 'Selecione um docente para vincular ao usuário visitante.';
        alertaBox.style.background = '#fee2e2';
        alertaBox.style.color = '#991b1b';
        alertaBox.style.display = 'block';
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

        alertaBox.textContent = `✅ Usuário ${data.nome} (${data.role}) criado com sucesso!`;
        alertaBox.style.background = 'var(--badge-presente-bg)';
        alertaBox.style.color = 'var(--badge-presente-text)';
        alertaBox.style.display = 'block';

        formCriar.reset();
        carregarListaUsuarios();
      } catch (err) {
        alertaBox.textContent = `❌ ${err.message}`;
        alertaBox.style.background = '#fee2e2';
        alertaBox.style.color = '#991b1b';
        alertaBox.style.display = 'block';
      }
    });
  }
}

// ============================================================================
// INICIALIZAÇÃO
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initNavigation();
  initAuthEvents();
  initUsuariosEvents();
  initFrequenciaOcr();
  verificarSessao();
});
