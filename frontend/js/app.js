/**
 * SPD - Sistema de Gestão e Assiduidade de Colegiado
 * Frontend Script
 * Diretrizes: Minimalista, Sem Ícones, Sólido (Sem Glassmorphism), Dark/White Mode
 */

// Configuração da URL da API: aponta para a porta 3000 quando em ambiente local desacoplado (ex: porta 5000)
const BACKEND_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && window.location.port !== '3000'
  ? 'http://localhost:3000'
  : '';

const API_BASE = BACKEND_BASE ? `${BACKEND_BASE}/api` : '/api';

/**
 * Converte qualquer caminho de arquivo de upload para a URL completa acessível no servidor
 * Evita erros de 404 quando o frontend está na porta 5000 e o backend na 3000
 * @param {string} url - Caminho relativo ou absoluto da imagem/documento
 * @returns {string} URL devidamente formatada e acessível
 */
function formatarUrlUpload(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  let pathLimpo = url.trim();
  if (!pathLimpo.startsWith('/')) {
    pathLimpo = `/${pathLimpo}`;
  }
  if (!pathLimpo.startsWith('/uploads/')) {
    pathLimpo = `/uploads${pathLimpo}`;
  }
  return `${BACKEND_BASE}${pathLimpo}`;
}

// Estado global da aplicação na sessão
const state = {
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
};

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
      btnId: 'btnNavAgenda',
      secId: 'sectionAgenda',
      onActivate: carregarModuloAgenda
    },
    {
      btnId: 'btnNavRelatorios',
      secId: 'sectionRelatorios',
      onActivate: carregarRelatorios
    },
    {
      btnId: 'btnNavCadastros',
      secId: 'sectionCadastros',
      onActivate: carregarModuloCadastros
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
      }

      if (isActive && typeof onActivate === 'function') {
        onActivate();
      }
    });
  }

  tabs.forEach(({ btnId }) => {
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.addEventListener('click', () => {
        activateTab(btnId);
      });
    }
  });

  // Ativa a primeira aba (Cadastrar Frequência) por padrão ao iniciar
  activateTab('btnNavFrequencia');
}

// ============================================================================
// 3. CARREGAMENTO DE ESTATÍSTICAS DO PAINEL DE ABERTURA
// ============================================================================
async function carregarEstatisticas() {
  try {
    // 1. Docentes
    const resDocentes = await fetch(`${API_BASE}/docentes`);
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
    const resReunioes = await fetch(`${API_BASE}/reunioes?status=CONCLUIDA`);
    if (resReunioes.ok) {
      const reunioes = await resReunioes.json();
      const el = document.getElementById('statReunioesConcluidas');
      if (el) el.textContent = reunioes.length;
    }

    // 3. Docentes em Risco (US4)
    const resRisco = await fetch(`${API_BASE}/indices/risco`);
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
  const btnCancelar = document.getElementById('btnCancelarOcr');
  const btnConfirmarAta = document.getElementById('btnConfirmarAtaOcr');
  const ocrStatusMsg = document.getElementById('ocrStatusMsg');
  const cardDrop = document.getElementById('cardDropOcr');
  const inputDataReuniao = document.getElementById('ocrReuniaoData');

  if (inputDataReuniao) {
    aplicarMascaraData(inputDataReuniao);
  }

  let inputFile = document.getElementById('inputOcrFile');
  if (!inputFile) {
    inputFile = document.createElement('input');
    inputFile.type = 'file';
    inputFile.id = 'inputOcrFile';
    inputFile.accept = 'image/*,.pdf';
    inputFile.className = 'visually-hidden';
    document.body.appendChild(inputFile);
  }

  // Controles de Zoom da Imagem Escaneada
  let currentZoom = 1.0;
  const imgPrevia = document.getElementById('imgPreviaOcr');
  const labelZoom = document.getElementById('labelZoomOcr');
  const btnZoomIn = document.getElementById('btnZoomInOcr');
  const btnZoomOut = document.getElementById('btnZoomOutOcr');
  const btnResetZoom = document.getElementById('btnResetZoomOcr');

  function aplicarZoom(novoZoom) {
    currentZoom = Math.min(Math.max(novoZoom, 0.4), 3.0);
    if (imgPrevia) {
      imgPrevia.style.setProperty('--zoom-scale', currentZoom);
    }
    if (labelZoom) {
      labelZoom.textContent = `${Math.round(currentZoom * 100)}%`;
    }
  }

  if (btnZoomIn) {
    btnZoomIn.addEventListener('click', () => aplicarZoom(currentZoom + 0.2));
  }
  if (btnZoomOut) {
    btnZoomOut.addEventListener('click', () => aplicarZoom(currentZoom - 0.2));
  }
  if (btnResetZoom) {
    btnResetZoom.addEventListener('click', () => aplicarZoom(1.0));
  }
  if (imgPrevia) {
    imgPrevia.addEventListener('click', () => {
      // Alterna entre 100% e 160% de zoom com clique direto na imagem (lupa)
      aplicarZoom(currentZoom > 1.1 ? 1.0 : 1.6);
    });
  }

  // Função central para processar o arquivo de imagem / PDF
  async function processarArquivo(file) {
    if (!file) return;

    // Atualiza a imagem de prévia ao lado da conferência
    if (state.ocrImagemUrl && state.ocrImagemUrl.startsWith('blob:')) {
      URL.revokeObjectURL(state.ocrImagemUrl);
    }
    state.ocrImagemUrl = URL.createObjectURL(file);
    if (imgPrevia) {
      imgPrevia.src = state.ocrImagemUrl;
      aplicarZoom(1.0);
    }

    if (btnProcessar) {
      btnProcessar.disabled = true;
      btnProcessar.textContent = 'Processando OCR...';
    }
    if (ocrStatusMsg) {
      ocrStatusMsg.textContent = 'Analisando cabeçalho e docentes na ata...';
    }

    const formData = new FormData();
    formData.append('imagem', file);
    if (state.colegiadoId) {
      formData.append('colegiado_id', state.colegiadoId);
    }

    try {
      const response = await fetch(`${API_BASE}/reunioes/ocr-frequencia`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Falha no processamento da imagem');
      }

      const data = await response.json();
      state.ocrResultado = data;
      if (data.imagem_url) {
        state.ocrImagemBackendUrl = data.imagem_url;
      }
      await renderizarConferenciaOcr(data);
      if (ocrStatusMsg) {
        ocrStatusMsg.textContent = 'Leitura concluída e imagem salva no servidor! Revise os dados abaixo.';
      }
    } catch (err) {
      alert(`Erro ao processar imagem via OCR: ${err.message}`);
      if (ocrStatusMsg) {
        ocrStatusMsg.textContent = `Erro: ${err.message}`;
      }
    } finally {
      if (btnProcessar) {
        btnProcessar.disabled = false;
        btnProcessar.textContent = 'Selecionar e Processar Imagem';
      }
    }
  }

  // Clique no botão abre o seletor de arquivos
  if (btnProcessar) {
    btnProcessar.addEventListener('click', () => {
      inputFile.value = '';
      inputFile.click();
    });
  }

  // Ao selecionar um arquivo, processa automaticamente
  inputFile.addEventListener('change', () => {
    if (inputFile.files && inputFile.files.length > 0) {
      processarArquivo(inputFile.files[0]);
    }
  });

  // Suporte adicional a Arrastar e Soltar (Drag & Drop)
  if (cardDrop) {
    cardDrop.addEventListener('dragover', (e) => {
      e.preventDefault();
      cardDrop.classList.add('drag-over');
    });
    cardDrop.addEventListener('dragleave', () => {
      cardDrop.classList.remove('drag-over');
    });
    cardDrop.addEventListener('drop', (e) => {
      e.preventDefault();
      cardDrop.classList.remove('drag-over');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        processarArquivo(e.dataTransfer.files[0]);
      }
    });
  }

  if (btnCancelar) {
    btnCancelar.addEventListener('click', () => {
      const painel = document.getElementById('painelConferenciaOcr');
      if (painel) painel.classList.add('hidden');
      state.ocrResultado = null;
      if (state.ocrImagemUrl && state.ocrImagemUrl.startsWith('blob:')) {
        URL.revokeObjectURL(state.ocrImagemUrl);
      }
      state.ocrImagemUrl = null;
      if (imgPrevia) {
        imgPrevia.src = '';
        aplicarZoom(1.0);
      }
      if (ocrStatusMsg) {
        ocrStatusMsg.textContent = '';
      }
    });
  }

  if (btnConfirmarAta) {
    btnConfirmarAta.addEventListener('click', confirmarEGravarAta);
  }

  // Vincula evento de adicionar colegiado detectado pelo OCR
  const btnAddCol = document.getElementById('btnAdicionarColegiadoOcr');
  if (btnAddCol) {
    btnAddCol.addEventListener('click', adicionarColegiadoOcr);
  }

  // Vincula evento do botão de adicionar docentes em lote
  const btnLote = document.getElementById('btnAdicionarDocentesLote');
  if (btnLote) {
    btnLote.addEventListener('click', adicionarDocentesEmLote);
  }

  // Ao alterar o colegiado selecionado manualmente, atualiza o status
  const selectCol = document.getElementById('ocrReuniaoColegiado');
  if (selectCol) {
    selectCol.addEventListener('change', (e) => {
      state.colegiadoId = e.target.value ? parseInt(e.target.value, 10) : null;
      atualizarStatusColegiadoOcr();
    });
  }
}

// Remove pipes (|), numeração de ordem residual e artefatos verticais de tabela do nome extraído por OCR
function limparNomeOcr(str) {
  if (!str) return '';
  return str
    .replace(/[|│┃¦]/g, ' ')
    // Remove infecção de números de ordem residuais no início do nome (ex: "Ol Andréa", "O8 Flavia", "01 Andréa", "14 Juliana")
    .replace(/^\s*(?:[0-9]{1,2}|[Oo0][0-9lIbB]|[Oo][0-9]|[0-9][lI]|N[oº°.]?|\d{1,2}[ªº°]?)\s+/i, '')
    .replace(/^\s*[-–—_.:,;]+\s*/, '')
    .replace(/\s*[-–—_.:,;]+\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Renderiza a conferência com separação entre Reconhecidos e Não Encontrados (Prevenção de Falsos Positivos)
// Todos os campos são inputs editáveis que podem ser modificados diretamente pelo usuário
async function renderizarConferenciaOcr(dados) {
  const painel = document.getElementById('painelConferenciaOcr');
  const tbody = document.getElementById('tbodyOcrConferencia');
  const alertaNaoEnc = document.getElementById('alertaNaoEncontrados');

  if (!painel || !tbody) return;

  painel.classList.remove('hidden');
  tbody.innerHTML = '';

  // Popula os campos de metadados da reunião a partir do cabeçalho detectado pelo OCR
  const cab = dados.cabecalho || {};
  const inputNumero = document.getElementById('ocrReuniaoNumero');
  const selectTipo = document.getElementById('ocrReuniaoTipo');
  const inputData = document.getElementById('ocrReuniaoData');
  const inputHorario = document.getElementById('ocrReuniaoHorario');
  const selectColegiado = document.getElementById('ocrReuniaoColegiado');

  if (inputNumero && cab.numero) inputNumero.value = cab.numero;
  if (selectTipo && cab.tipo) selectTipo.value = cab.tipo;
  if (inputData) inputData.value = formatarDataParaBr(cab.data || new Date().toISOString().slice(0, 10));
  if (inputHorario) inputHorario.value = cab.horario || '14:00';

  // Garante que a lista de colegiados foi carregada do backend
  if (!state.colegiadosList || state.colegiadosList.length === 0) {
    await carregarColegiados();
  }

  // Verifica se o colegiado lido na ata está cadastrado no banco de dados e exibe no select
  state.colegiadoDetectadoNome = cab.colegiado_detectado ? cab.colegiado_detectado.trim() : null;
  verificarEColegiadoOcr(state.colegiadoDetectadoNome);

  const reconhecidos = dados.reconhecidos || [];
  const naoEncontrados = dados.nao_encontrados || [];

  // Exibe alertas caso haja docentes ou colegiado pendentes de cadastro
  const colegiadoPendente = state.colegiadoDetectadoNome && document.getElementById('badgeStatusColegiado')?.textContent === 'Não Cadastrado';
  const mensagensAlerta = [];

  if (colegiadoPendente) {
    mensagensAlerta.push(`O colegiado detectado na ata ("${escapeHtml(state.colegiadoDetectadoNome)}") não consta no cadastro. Clique em "+ Adicionar Colegiado" para registrá-lo.`);
  }
  if (naoEncontrados.length > 0) {
    mensagensAlerta.push(`Detectamos ${naoEncontrados.length} servidor(es)/docente(s) não cadastrado(s). Marque as caixas de seleção e clique em "+ Adicionar Docentes" para incluí-los no cadastro.`);
  }

  if (mensagensAlerta.length > 0) {
    if (alertaNaoEnc) {
      alertaNaoEnc.classList.remove('hidden');
      alertaNaoEnc.innerHTML = `<strong>Atenção:</strong><br>&bull; ${mensagensAlerta.join('<br>&bull; ')}`;
    }
  } else {
    if (alertaNaoEnc) alertaNaoEnc.classList.add('hidden');
  }

  // Atualiza barra de ações em lote de docentes
  const barraDocentesLote = document.getElementById('barraAcoesDocentesOcr');
  const badgeContador = document.getElementById('badgeContadorNaoCadastrados');
  if (barraDocentesLote) {
    if (naoEncontrados.length > 0) {
      barraDocentesLote.classList.remove('hidden');
      if (badgeContador) badgeContador.textContent = `${naoEncontrados.length} pendente(s)`;
    } else {
      barraDocentesLote.classList.add('hidden');
    }
  }

  // 1. Renderiza os Não Encontrados Primeiro (com checkbox de inclusão e botão excluir)
  naoEncontrados.forEach((item, index) => {
    const nomeLimpo = limparNomeOcr(item.nome_lido || item.nome);
    const siapeVal = item.siape_lido || item.siape || '';
    const statusVal = item.status_sugerido || 'FALTA';
    const justVal = item.justificativa || '';

    const tr = document.createElement('tr');
    tr.className = 'tr-docente-novo';
    tr.setAttribute('data-tipo', 'nao_encontrado');
    tr.setAttribute('data-index', index);
    tr.innerHTML = `
      <td>
        <input type="text" class="table-input-cell input-ocr-nome input-ocr-nome-novo" value="${escapeHtml(nomeLimpo)}" placeholder="Nome do Servidor/Docente" />
        <span class="badge-text badge-falta badge-tag-status">Não Cadastrado</span>
      </td>
      <td>
        <input type="text" class="table-input-cell table-input-mono input-ocr-siape" value="${escapeHtml(siapeVal === '-' ? '' : siapeVal)}" placeholder="Sem SIAPE" />
      </td>
      <td>
        <select class="table-input-cell select-ocr-status">
          <option value="PRESENTE" ${statusVal === 'PRESENTE' ? 'selected' : ''}>PRESENTE</option>
          <option value="FALTA" ${statusVal === 'FALTA' ? 'selected' : ''}>FALTA</option>
          <option value="JUSTIFICADA" ${statusVal === 'JUSTIFICADA' ? 'selected' : ''}>JUSTIFICADA</option>
        </select>
      </td>
      <td>
        <input type="text" class="table-input-cell input-ocr-justificativa" value="${escapeHtml(justVal)}" placeholder="Ex: Pendente, Atestado..." />
      </td>
      <td class="text-center">
        <div class="action-cell-container">
          <label class="chk-docente-label" title="Marcar para adicionar este docente ao cadastro">
            <input type="checkbox" class="chk-docente-adicionar" data-index="${index}" checked />
            <span>Adicionar</span>
          </label>
          <button type="button" class="btn-excluir-docente-ocr" data-tipo="nao_encontrado" data-index="${index}" title="Excluir docente da lista">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
            Excluir
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // 2. Renderiza os Reconhecidos (com tag Vinculado e botão excluir)
  reconhecidos.forEach((item, index) => {
    const nomeLimpo = limparNomeOcr(item.nome || item.docente_nome || item.nome_lido);
    const siapeVal = item.siape || item.siape_lido || '';
    const statusVal = item.status_sugerido || 'FALTA';
    const justVal = item.justificativa || '';

    const tr = document.createElement('tr');
    tr.setAttribute('data-tipo', 'reconhecido');
    tr.setAttribute('data-index', index);
    const badgeClass = statusVal === 'PRESENTE' 
      ? 'badge-presente' 
      : statusVal === 'JUSTIFICADA' 
        ? 'badge-justificada' 
        : 'badge-falta';

    tr.innerHTML = `
      <td>
        <input type="text" class="table-input-cell input-ocr-nome input-ocr-nome-registrado" value="${escapeHtml(nomeLimpo)}" placeholder="Nome do Docente" />
        <span class="badge-text ${badgeClass} badge-tag-status">Reconhecido</span>
      </td>
      <td>
        <input type="text" class="table-input-cell table-input-mono input-ocr-siape" value="${escapeHtml(siapeVal === '-' ? '' : siapeVal)}" placeholder="Sem SIAPE" />
      </td>
      <td>
        <select class="table-input-cell select-ocr-status">
          <option value="PRESENTE" ${statusVal === 'PRESENTE' ? 'selected' : ''}>PRESENTE</option>
          <option value="FALTA" ${statusVal === 'FALTA' ? 'selected' : ''}>FALTA</option>
          <option value="JUSTIFICADA" ${statusVal === 'JUSTIFICADA' ? 'selected' : ''}>JUSTIFICADA</option>
        </select>
      </td>
      <td>
        <input type="text" class="table-input-cell input-ocr-justificativa" value="${escapeHtml(justVal)}" placeholder="Opcional..." />
      </td>
      <td class="text-center">
        <div class="action-cell-container">
          <span class="badge-text badge-presente badge-reconhecido-tag">
            Vinculado
          </span>
          <button type="button" class="btn-excluir-docente-ocr" data-tipo="reconhecido" data-index="${index}" title="Excluir docente da lista">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
            Excluir
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // Sincroniza em tempo real as edições de texto nos dados em memória
  tbody.querySelectorAll('tr[data-tipo="nao_encontrado"]').forEach((tr) => {
    const idx = parseInt(tr.getAttribute('data-index'), 10);
    const item = naoEncontrados[idx];
    if (!item) return;

    tr.querySelector('.input-ocr-nome')?.addEventListener('input', (e) => {
      item.nome_lido = e.target.value;
      item.nome = e.target.value;
    });
    tr.querySelector('.input-ocr-siape')?.addEventListener('input', (e) => {
      item.siape_lido = e.target.value;
      item.siape = e.target.value;
    });
    tr.querySelector('.select-ocr-status')?.addEventListener('change', (e) => {
      item.status_sugerido = e.target.value;
    });
    tr.querySelector('.input-ocr-justificativa')?.addEventListener('input', (e) => {
      item.justificativa = e.target.value;
    });
  });

  tbody.querySelectorAll('tr[data-tipo="reconhecido"]').forEach((tr) => {
    const idx = parseInt(tr.getAttribute('data-index'), 10);
    const item = reconhecidos[idx];
    if (!item) return;

    tr.querySelector('.input-ocr-nome')?.addEventListener('input', (e) => {
      item.nome = e.target.value;
      item.docente_nome = e.target.value;
    });
    tr.querySelector('.input-ocr-siape')?.addEventListener('input', (e) => {
      item.siape = e.target.value;
    });
    tr.querySelector('.select-ocr-status')?.addEventListener('change', (e) => {
      item.status_sugerido = e.target.value;
    });
    tr.querySelector('.input-ocr-justificativa')?.addEventListener('input', (e) => {
      item.justificativa = e.target.value;
    });
  });

  // Sincroniza checkbox "Marcar todos"
  const chkMarcarTodos = document.getElementById('chkMarcarTodosOcr');
  if (chkMarcarTodos) {
    chkMarcarTodos.checked = true;
    chkMarcarTodos.onchange = (e) => {
      document.querySelectorAll('.chk-docente-adicionar').forEach((chk) => {
        chk.checked = e.target.checked;
      });
    };
  }

  document.querySelectorAll('.chk-docente-adicionar').forEach((chk) => {
    chk.onchange = () => {
      const todos = document.querySelectorAll('.chk-docente-adicionar');
      const marcados = document.querySelectorAll('.chk-docente-adicionar:checked');
      if (chkMarcarTodos) {
        chkMarcarTodos.checked = todos.length > 0 && todos.length === marcados.length;
      }
    };
  });

  // Vincula evento dos botões de exclusão de docente
  document.querySelectorAll('.btn-excluir-docente-ocr').forEach((btn) => {
    btn.onclick = (e) => {
      const tipo = e.currentTarget.getAttribute('data-tipo');
      const idx = parseInt(e.currentTarget.getAttribute('data-index'), 10);
      excluirDocenteOcr(tipo, idx);
    };
  });
}

// Exclui um docente da lista da ata atual
function excluirDocenteOcr(tipo, idx) {
  if (!state.ocrResultado) return;

  const item = tipo === 'nao_encontrado'
    ? state.ocrResultado.nao_encontrados[idx]
    : state.ocrResultado.reconhecidos[idx];

  const nomeDoc = item
    ? (item.nome_lido || item.nome || item.docente_nome || 'Docente')
    : 'Docente';

  if (!confirm(`Deseja remover "${nomeDoc}" da lista desta ata?`)) {
    return;
  }

  if (tipo === 'nao_encontrado') {
    state.ocrResultado.nao_encontrados.splice(idx, 1);
  } else {
    state.ocrResultado.reconhecidos.splice(idx, 1);
  }

  renderizarConferenciaOcr(state.ocrResultado);
}

// Adiciona em lote todos os docentes marcados nos checkboxes
async function adicionarDocentesEmLote() {
  if (!state.ocrResultado || !state.ocrResultado.nao_encontrados || state.ocrResultado.nao_encontrados.length === 0) {
    alert('Nenhum docente pendente de cadastro.');
    return;
  }

  const chks = Array.from(document.querySelectorAll('.chk-docente-adicionar:checked'));
  if (chks.length === 0) {
    alert('Nenhum docente marcado. Marque as caixas de seleção dos docentes que deseja adicionar.');
    return;
  }

  // Ordena os índices de forma decrescente para que o splice não mude a posição dos itens anteriores
  const indicesParaAdicionar = chks
    .map((chk) => parseInt(chk.getAttribute('data-index'), 10))
    .filter((idx) => !isNaN(idx) && state.ocrResultado.nao_encontrados[idx])
    .sort((a, b) => b - a);

  const btnLote = document.getElementById('btnAdicionarDocentesLote');
  if (btnLote) {
    btnLote.disabled = true;
    btnLote.textContent = 'Adicionando docentes...';
  }

  let adicionados = 0;
  const erros = [];

  for (const idx of indicesParaAdicionar) {
    const item = state.ocrResultado.nao_encontrados[idx];
    if (!item) continue;

    const tr = document.querySelector(`tr[data-tipo="nao_encontrado"][data-index="${idx}"]`);
    const inputNome = tr ? tr.querySelector('.input-ocr-nome') : null;
    const inputSiape = tr ? tr.querySelector('.input-ocr-siape') : null;
    const selectStatus = tr ? tr.querySelector('.select-ocr-status') : null;
    const inputJust = tr ? tr.querySelector('.input-ocr-justificativa') : null;

    const nomeFinal = (inputNome ? inputNome.value.trim() : '') || limparNomeOcr(item.nome_lido || item.nome);
    if (!nomeFinal) {
      erros.push(`Linha ${idx + 1}: Nome do docente não preenchido.`);
      continue;
    }

    const siapeTexto = inputSiape ? inputSiape.value.trim() : (item.siape_lido || item.siape || '');
    const siapeFinal = siapeTexto && siapeTexto !== '-' ? siapeTexto : null;
    const statusFinal = selectStatus ? selectStatus.value : (item.status_sugerido || 'FALTA');
    const justificativaFinal = inputJust ? inputJust.value.trim() : (item.justificativa || '');

    try {
      const payload = {
        nome: nomeFinal,
        siape: siapeFinal,
        colegiado_id: (state.colegiadoId && state.colegiadoId !== '__novo__') ? state.colegiadoId : null,
        cargo: 'Membro Colegiado',
      };

      const res = await fetch(`${API_BASE}/docentes/confirmar-ocr`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Erro ao cadastrar docente');
      }

      const resData = await res.json();
      const docenteObj = resData.docente || resData;
      const docenteNome = docenteObj.nome || nomeFinal;
      const docenteId = docenteObj.id;
      const docenteSiape = docenteObj.siape !== undefined ? docenteObj.siape : siapeFinal;

      state.ocrResultado.nao_encontrados.splice(idx, 1);
      state.ocrResultado.reconhecidos.push({
        docente_id: docenteId,
        nome: docenteNome,
        siape: docenteSiape,
        status_sugerido: statusFinal,
        justificativa: justificativaFinal || null,
        cadastrado_no_sistema: true,
      });

      adicionados++;
    } catch (err) {
      erros.push(`${nomeFinal}: ${err.message}`);
    }
  }

  if (btnLote) {
    btnLote.disabled = false;
    btnLote.textContent = '+ Adicionar Docentes';
  }

  await renderizarConferenciaOcr(state.ocrResultado);
  carregarEstatisticas();

  if (erros.length > 0) {
    alert(`${adicionados} docente(s) adicionado(s) com sucesso.\nErros:\n${erros.join('\n')}`);
  } else {
    alert(`${adicionados} docente(s) adicionado(s) e vinculado(s) com sucesso!`);
  }
}

// Grava a Reunião e a Folha de Presenças Atomicamente
async function confirmarEGravarAta() {
  if (!state.ocrResultado || !state.ocrResultado.reconhecidos || state.ocrResultado.reconhecidos.length === 0) {
    alert('Nenhum docente reconhecido para gravar na ata.');
    return;
  }

  // Obtém os valores dos campos de metadados da reunião no painel OCR
  const inputNumero = document.getElementById('ocrReuniaoNumero');
  const selectTipo = document.getElementById('ocrReuniaoTipo');
  const inputData = document.getElementById('ocrReuniaoData');
  const inputHorario = document.getElementById('ocrReuniaoHorario');
  const selectColegiado = document.getElementById('ocrReuniaoColegiado');

  const numeroVal = inputNumero && inputNumero.value ? parseInt(inputNumero.value, 10) : null;
  const tipoVal = selectTipo ? selectTipo.value : 'ORDINARIA';
  const dataVal = inputData ? inputData.value.trim() : null;
  const horarioVal = inputHorario ? inputHorario.value.trim() : null;
  let colegiadoIdVal = selectColegiado ? selectColegiado.value : null;

  if (colegiadoIdVal === '__novo__') {
    // Cadastra o colegiado lido automaticamente antes de criar a reunião
    const nomeCol = state.colegiadoDetectadoNome ? state.colegiadoDetectadoNome.trim() : 'Novo Colegiado';
    try {
      const resCol = await fetch(`${API_BASE}/colegiados`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome: nomeCol }),
      });
      let colObj = null;
      if (resCol.status === 201) {
        colObj = await resCol.json();
      } else if (resCol.status === 409) {
        const d = await resCol.json();
        colObj = d.colegiado;
      }
      if (colObj && colObj.id) {
        colegiadoIdVal = colObj.id;
        state.colegiadoId = colObj.id;
      }
    } catch (e) {
      console.warn('Erro ao auto-cadastrar colegiado lido:', e);
    }
  } else if (colegiadoIdVal) {
    colegiadoIdVal = parseInt(colegiadoIdVal, 10);
  } else {
    colegiadoIdVal = state.colegiadoId || null;
  }

  if (!numeroVal || isNaN(numeroVal)) {
    alert('Por favor, informe o Número da Reunião no campo correspondente.');
    inputNumero?.focus();
    return;
  }
  if (!dataVal) {
    alert('Por favor, informe a Data da Reunião no formato dia/mês/ano (DD/MM/AAAA).');
    inputData?.focus();
    return;
  }

  const dataIso = converterBrParaIso(dataVal);
  if (!dataIso || !/^\d{4}-\d{2}-\d{2}$/.test(dataIso)) {
    alert('Formato de data inválido. Por favor, use dia/mês/ano (ex: 16/10/2026).');
    inputData?.focus();
    return;
  }

  if (!horarioVal) {
    alert('Por favor, informe o Horário da Reunião no campo correspondente.');
    inputHorario?.focus();
    return;
  }
  if (!colegiadoIdVal || isNaN(colegiadoIdVal)) {
    alert('Por favor, selecione ou cadastre o Colegiado da Reunião no campo correspondente.');
    selectColegiado?.focus();
    return;
  }

  try {
    const folhaFrequenciaSalva = (state.ocrResultado && (state.ocrResultado.folha_frequencia_url || state.ocrResultado.imagem_url)) || state.ocrImagemBackendUrl || null;

    // 1. Cria a reunião com os campos preenchidos na interface e anexa a folha de presença/frequência
    const resReuniao = await fetch(`${API_BASE}/reunioes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        colegiado_id: colegiadoIdVal,
        numero: numeroVal,
        tipo: tipoVal,
        data: dataIso,
        horario: horarioVal,
        pauta: `Reunião ${tipoVal.toLowerCase()} com registro de presenças por chamada/OCR.`,
        folha_frequencia_url: folhaFrequenciaSalva,
      }),
    });

    if (!resReuniao.ok) {
      const err = await resReuniao.json();
      throw new Error(err.error || 'Erro ao criar a reunião.');
    }

    const reuniaoCriada = await resReuniao.json();
    const reuniaoId = reuniaoCriada.id;

    // 2. Coleta os status e dados atualizados diretamente dos inputs da tabela
    const rowsReconhecidos = document.querySelectorAll('#tbodyOcrConferencia tr[data-tipo="reconhecido"]');

    const presencasPayload = state.ocrResultado.reconhecidos.map((rec, i) => {
      const tr = rowsReconhecidos[i];
      const statusSelect = tr ? tr.querySelector('.select-ocr-status')?.value : rec.status_sugerido;
      const justInput = tr ? tr.querySelector('.input-ocr-justificativa')?.value.trim() : rec.justificativa;

      return {
        docente_id: rec.docente_id,
        status: statusSelect || rec.status_sugerido || 'FALTA',
        justificativa: statusSelect === 'JUSTIFICADA' ? (justInput || 'Afastamento/Licença') : null,
      };
    });

    // 3. Grava presenças em lote no backend vinculando a folha de frequência da reunião
    const resPresencas = await fetch(`${API_BASE}/reunioes/${reuniaoId}/presencas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        presencas: presencasPayload,
        folha_frequencia_url: folhaFrequenciaSalva,
      }),
    });

    if (!resPresencas.ok) {
      const err = await resPresencas.json();
      throw new Error(err.error || 'Erro ao registrar presenças.');
    }

    alert('✅ Presenças e Folha de Frequência registradas com sucesso no sistema!');
    document.getElementById('painelConferenciaOcr').classList.add('hidden');
    state.ocrResultado = null;
    if (state.ocrImagemUrl && state.ocrImagemUrl.startsWith('blob:')) {
      URL.revokeObjectURL(state.ocrImagemUrl);
    }
    state.ocrImagemUrl = null;
    state.ocrImagemBackendUrl = null;
    const imgPrevia = document.getElementById('imgPreviaOcr');
    if (imgPrevia) imgPrevia.src = '';

    carregarEstatisticas();
    carregarHistoricoReunioes();
  } catch (err) {
    alert(`Erro ao confirmar presenças: ${err.message}`);
  }
}

// ============================================================================
// 5. HISTÓRICO DE REUNIÕES E PRESENÇAS
// ============================================================================
async function carregarHistoricoReunioes() {
  const tbody = document.getElementById('tbodyListaReunioes');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="6" class="table-state-cell">Carregando reuniões...</td></tr>';

  try {
    const res = await fetch(`${API_BASE}/reunioes`);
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
            ${(r.folha_frequencia_url || r.imagem_ata_url) ? `
              <a href="${formatarUrlUpload(r.folha_frequencia_url || r.imagem_ata_url)}" target="_blank" rel="noopener noreferrer" class="btn-table-action btn-table-edit" title="Ver Folha de Presença escaneada">
                Folha de Presença
              </a>
            ` : ''}
            ${r.ata_url ? `
              <a href="${formatarUrlUpload(r.ata_url)}" target="_blank" rel="noopener noreferrer" class="btn-table-action btn-table-doc" title="Ver Arquivo da Ata">
                Ata (.pdf)
              </a>
            ` : `
              <button class="btn-secondary btn-mini-action" onclick="alert('Ata da Reunião #${r.numero}:\\n\\nPauta/Deliberações:\\n${escapeHtml(r.pauta || 'Ata ainda não lavrada.').replace(/'/g, "\\'")}');" title="Ver Ata da Reunião">
                Ver Ata
              </button>
            `}
          </div>
        </td>
      </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="table-error-cell">${err.message}</td></tr>`;
  }
}

// ============================================================================
// 5.1. AGENDA DE REUNIÕES E CALENDÁRIO MENSAL
// ============================================================================
const MESES_NOMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

function initAgenda() {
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

async function carregarModuloAgenda() {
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

async function carregarReunioesAgenda() {
  try {
    const url = state.agendaColegiadoId 
      ? `${API_BASE}/reunioes?colegiado_id=${state.agendaColegiadoId}`
      : `${API_BASE}/reunioes`;

    const res = await fetch(url);
    if (!res.ok) throw new Error('Falha ao listar reuniões para a agenda');

    const reunioes = await res.json();
    state.reunioesList = reunioes;
    renderizarCalendario();
  } catch (err) {
    console.error('Erro ao carregar reuniões da agenda:', err);
    renderizarCalendario();
  }
}

function mudarMesAgenda(delta) {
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

function irParaHojeAgenda() {
  const hoje = new Date();
  state.agendaMes = hoje.getMonth();
  state.agendaAno = hoje.getFullYear();
  renderizarCalendario();
}

/**
 * Normaliza qualquer formato de data retornado pelo backend para YYYY-MM-DD
 */
function normalizarDataParaIso(dataVal) {
  if (!dataVal) return '';
  const str = dataVal.toString().trim();
  // Se for YYYY-MM-DD ou ISO com timestamp (YYYY-MM-DDTHH:mm:ss...)
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  // Se for DD/MM/AAAA
  const matchBr = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (matchBr) {
    const [, dia, mes, ano] = matchBr;
    return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
  }
  return str;
}

function renderizarCalendario() {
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

function vincularEventosCalendario(gridEl) {
  // 1. Clique em uma reunião específica (Acessar detalhes)
  const pills = gridEl.querySelectorAll('.calendar-meeting-pill');
  pills.forEach((pill) => {
    pill.addEventListener('click', (e) => {
      e.stopPropagation(); // Evita acionar o clique da célula
      const reuniaoId = pill.getAttribute('data-reuniao-id');
      if (typeof window.abrirModalDetalhesReuniao === 'function') {
        window.abrirModalDetalhesReuniao(reuniaoId);
      }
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

// ============================================================================
// 5.2. CONTROLADORES DOS MODAIS DE REUNIÃO (CRIAR, ACESSAR, EDITAR)
// ============================================================================

function abrirModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('hidden');
    // Foco no primeiro campo interativo do modal
    const primeiroCampo = modal.querySelector('input, select, textarea, button');
    if (primeiroCampo) primeiroCampo.focus();
  }
}

function fecharModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('hidden');
  }
}

function initModaisReuniao() {
  // 1. Fechar modais ao clicar no backdrop (fora da caixa de diálogo)
  ['modalNovaReuniao', 'modalDetalhesReuniao', 'modalEditarReuniao'].forEach((modalId) => {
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

  // 5. Botões de Ação na Toolbar da Agenda e na Tela Inicial
  const btnAgendaNova = document.getElementById('btnAgendaNovaReuniao');
  if (btnAgendaNova) {
    btnAgendaNova.addEventListener('click', () => abrirModalNovaReuniao());
  }

  const btnNovaManual = document.getElementById('btnNovaReuniaoManual');
  if (btnNovaManual) {
    btnNovaManual.addEventListener('click', () => abrirModalNovaReuniao());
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
        lancarPresencasReuniao(state.agendaReuniaoSelecionada);
      }
    });
  }
}

/**
 * Abre o Modal 1 para Criar/Agendar Reunião
 * @param {string|null} dataPreSelecionada Data ISO (YYYY-MM-DD) opcional
 */
function abrirModalNovaReuniao(dataPreSelecionada = null) {
  const form = document.getElementById('formNovaReuniao');
  if (form) form.reset();

  // Popula o select de colegiado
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

  // Data: usa data pré-selecionada ou hoje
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

  // Horário sugerido: 09:00
  const inputHorario = document.getElementById('modalNovaReuniaoHorario');
  if (inputHorario && !inputHorario.value) {
    inputHorario.value = '09:00';
  }

  // Sugere próximo número de reunião se houver reuniões cadastradas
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
async function salvarNovaReuniao(e) {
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

    const res = await fetch(`${API_BASE}/reunioes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Falha ao agendar nova reunião.');
    }

    fecharModal('modalNovaReuniao');
    await carregarReunioesAgenda();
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
 * @param {number|string} reuniaoId ID da reunião
 */
async function abrirModalDetalhesReuniao(reuniaoId) {
  try {
    const res = await fetch(`${API_BASE}/reunioes/${reuniaoId}`);
    if (!res.ok) throw new Error('Não foi possível obter os dados da reunião.');

    const reuniao = await res.json();
    state.agendaReuniaoSelecionada = reuniao;

    // Popula cabeçalho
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

    // Metadados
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

    // Pauta
    const pautaEl = document.getElementById('detalheReuniaoPauta');
    if (pautaEl) {
      pautaEl.textContent = reuniao.pauta || 'Nenhuma pauta ou deliberação registrada.';
    }

    // Seção de Quórum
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

      // Anexos (folha de presença ou ata)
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
 * @param {object} reuniao Dados da reunião
 */
function abrirModalEditarReuniao(reuniao) {
  if (!reuniao) return;

  document.getElementById('modalEditarReuniaoId').value = reuniao.id;

  // Popula colegiados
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
async function salvarEdicaoReuniao(e) {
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

    const res = await fetch(`${API_BASE}/reunioes/${id}`, {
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
async function excluirReuniaoSelecionada() {
  const reuniao = state.agendaReuniaoSelecionada;
  if (!reuniao) return;

  const confirmou = confirm(`Deseja realmente excluir a Reunião #${reuniao.numero}? Esta ação não poderá ser desfeita.`);
  if (!confirmou) return;

  try {
    const res = await fetch(`${API_BASE}/reunioes/${reuniao.id}`, {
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
function lancarPresencasReuniao(reuniao) {
  if (!reuniao) return;
  fecharModal('modalDetalhesReuniao');

  // Ativa a aba "Cadastrar Frequência"
  const btnFrequencia = document.getElementById('btnNavFrequencia');
  if (btnFrequencia) {
    btnFrequencia.click();
  }

  // Preenche dados da reunião no painel de conferência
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

// ============================================================================
// 6. RELATÓRIOS E INDICADORES DE ASSIDUIDADE
// ============================================================================
function initRelatorios() {
  const btnFiltrar = document.getElementById('btnFiltrarRelatorio');
  if (btnFiltrar) {
    btnFiltrar.addEventListener('click', () => carregarRelatorios(true));
  }
}

async function carregarRelatorios(filtrarPeriodo = false) {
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
        url = `${API_BASE}/relatorios/periodo?data_inicio=${encodeURIComponent(dataInicio)}&data_fim=${encodeURIComponent(dataFim)}`;
      }
    }

    const res = await fetch(url);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Erro ao buscar dados analíticos.');
    }

    const indices = await res.json();
    state.indicesList = indices;

    if (!Array.isArray(indices) || indices.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" class="table-state-cell">Nenhum dado de assiduidade computado para a consulta.</td></tr>';
      return;
    }

    tbody.innerHTML = indices.map((item) => {
      const nome = item.docente_nome || item.nome || 'Docente sem nome';
      const siape = (item.docente_siape || item.siape || '-');
      const colegiado = item.colegiado_nome || 'Sem colegiado vinculado';
      const totalReunioes = item.total_reunioes_periodo ?? item.total_reunioes_convocadas ?? item.total_reunioes ?? 0;
      const totalPresencas = item.total_presencas_periodo ?? item.total_presencas ?? 0;
      const totalFaltas = item.total_faltas_periodo ?? item.total_faltas ?? 0;
      const faltasConsecutivas = item.faltas_consecutivas_atuais ?? item.faltas_consecutivas ?? 0;
      const taxaVal = item.taxa_assiduidade_periodo ?? item.taxa_assiduidade_geral ?? item.percentual_presenca ?? 0;
      const taxaGeral = parseFloat(taxaVal).toFixed(1);

      const atingiuInfracao = Boolean(item.atingiu_tres_faltas_historico || item.historico_infracao || faltasConsecutivas >= 3);
      const emRisco = Boolean(item.em_situacao_risco || item.em_risco || faltasConsecutivas >= 2);

      let badgeSituacao = '<span class="badge-text badge-presente">REGULAR</span>';
      if (atingiuInfracao) {
        badgeSituacao = '<span class="badge-text badge-falta">INFRAÇÃO REGISTRADA (US5)</span>';
      } else if (emRisco) {
        badgeSituacao = '<span class="badge-text badge-risco">EM RISCO (2 FALTAS)</span>';
      }

      return `
        <tr>
          <td><strong>${escapeHtml(nome)}</strong></td>
          <td><code>${escapeHtml(siape)}</code></td>
          <td>${escapeHtml(colegiado)}</td>
          <td>${totalReunioes}</td>
          <td>${totalPresencas}</td>
          <td>${totalFaltas}</td>
          <td class="${faltasConsecutivas >= 2 ? 'td-critica-risco' : 'td-consecutivas'}">
            ${faltasConsecutivas}
          </td>
          <td><strong>${taxaGeral}%</strong></td>
          <td>${badgeSituacao}</td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="9" class="table-error-cell">${escapeHtml(err.message)}</td></tr>`;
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
  return formatarDataParaBr(dataIso);
}

// Formata data ISO (YYYY-MM-DD) para padrão brasileiro dia/mês/ano (DD/MM/AAAA)
function formatarDataParaBr(isoOuBr) {
  if (!isoOuBr) return '';
  const trimmed = String(isoOuBr).trim();
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) {
    const [d, m, y] = trimmed.split('/');
    return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
  }
  const match = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    const [, ano, mes, dia] = match;
    return `${dia.padStart(2, '0')}/${mes.padStart(2, '0')}/${ano}`;
  }
  const d = new Date(isoOuBr);
  if (!isNaN(d.getTime())) {
    const dia = String(d.getUTCDate()).padStart(2, '0');
    const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
    const ano = d.getUTCFullYear();
    return `${dia}/${mes}/${ano}`;
  }
  return trimmed;
}

// Converte data no formato dia/mês/ano (DD/MM/AAAA) para formato ISO (YYYY-MM-DD)
function converterBrParaIso(dataStr) {
  if (!dataStr) return null;
  const trimmed = String(dataStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (match) {
    const [, dia, mes, ano] = match;
    return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
  }
  return trimmed;
}

// Máscara dinâmica para campos de data DD/MM/AAAA
function aplicarMascaraData(input) {
  if (!input) return;
  input.addEventListener('input', (e) => {
    let v = e.target.value.replace(/\D/g, '').slice(0, 8);
    if (v.length > 4) {
      e.target.value = `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4)}`;
    } else if (v.length > 2) {
      e.target.value = `${v.slice(0, 2)}/${v.slice(2)}`;
    } else {
      e.target.value = v;
    }
  });
}

// Verifica se o colegiado lido pelo OCR existe no banco de dados e exibe no <select>
function verificarEColegiadoOcr(nomeDetectado) {
  const select = document.getElementById('ocrReuniaoColegiado');
  const badge = document.getElementById('badgeStatusColegiado');
  const btnAdd = document.getElementById('btnAdicionarColegiadoOcr');

  if (!select) return;

  function normalizar(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, ' ')
      .trim();
  }

  function extrairSigla(str) {
    const m = (str || '').match(/\(([A-Z0-9\-]+)\)/i);
    return m ? m[1].toUpperCase() : null;
  }

  let encontrado = null;

  if (nomeDetectado && state.colegiadosList && state.colegiadosList.length > 0) {
    const normDetectado = normalizar(nomeDetectado);
    const siglaDetectado = extrairSigla(nomeDetectado);
    const palavrasDetectado = new Set(normDetectado.split(/\s+/).filter((w) => w.length > 2));

    let maiorScore = 0;

    for (const c of state.colegiadosList) {
      const normC = normalizar(c.nome);
      const siglaC = extrairSigla(c.nome);

      // 1. Igualdade exata ou contenção direta sem espaços
      const semEspacoLido = normDetectado.replace(/\s+/g, '');
      const semEspacoC = normC.replace(/\s+/g, '');
      if (semEspacoLido === semEspacoC || semEspacoLido.includes(semEspacoC) || semEspacoC.includes(semEspacoLido)) {
        encontrado = c;
        break;
      }

      // 2. Coincidência de sigla entre parênteses (ex: DRPAS)
      if (siglaDetectado && siglaC && siglaDetectado === siglaC) {
        encontrado = c;
        break;
      }

      // 3. Similaridade por palavras significativas compartilhadas
      const palavrasC = new Set(normC.split(/\s+/).filter((w) => w.length > 2));
      let intersecao = 0;
      for (const w of palavrasC) {
        if (palavrasDetectado.has(w)) {
          intersecao++;
        } else {
          for (const wl of palavrasDetectado) {
            if (wl.length >= 5 && (wl.includes(w) || w.includes(wl))) {
              intersecao++;
              break;
            }
          }
        }
      }

      const score = intersecao / Math.min(palavrasC.size, palavrasDetectado.size);
      if (score > maiorScore && score >= 0.5) {
        maiorScore = score;
        encontrado = c;
      }
    }
  }

  // Remove opções temporárias anteriores se existirem
  select.querySelectorAll('option[data-ocr-temp="true"]').forEach((opt) => opt.remove());

  // Restaura textos originais e remove selected das opções existentes
  select.querySelectorAll('option').forEach((opt) => {
    opt.removeAttribute('selected');
    const original = opt.getAttribute('data-nome-original');
    if (original) opt.textContent = original;
  });

  if (encontrado) {
    const optEncontrada = select.querySelector(`option[value="${encontrado.id}"]`);
    if (optEncontrada) {
      if (!optEncontrada.getAttribute('data-nome-original')) {
        optEncontrada.setAttribute('data-nome-original', encontrado.nome);
      }
      optEncontrada.textContent = `${encontrado.nome} (Lido no OCR)`;
      optEncontrada.setAttribute('selected', 'selected');
      optEncontrada.selected = true;
    }
    select.value = String(encontrado.id);
    state.colegiadoId = encontrado.id;

    if (badge) {
      badge.className = 'badge-text badge-presente';
      badge.textContent = 'Reconhecido';
      badge.classList.remove('hidden');
    }
    if (btnAdd) btnAdd.classList.add('hidden');
  } else if (nomeDetectado && nomeDetectado.trim()) {
    // Insere e seleciona diretamente o nome lido pelo OCR no <select>!
    const novaOpcao = document.createElement('option');
    novaOpcao.value = '__novo__';
    novaOpcao.setAttribute('data-ocr-temp', 'true');
    novaOpcao.setAttribute('selected', 'selected');
    novaOpcao.textContent = `${nomeDetectado.trim()} (Lido no OCR - Não Cadastrado)`;
    novaOpcao.selected = true;

    select.prepend(novaOpcao);
    select.value = '__novo__';
    state.colegiadoId = '__novo__';

    if (badge) {
      badge.className = 'badge-text badge-falta';
      badge.textContent = 'Não Cadastrado';
      badge.classList.remove('hidden');
    }
    if (btnAdd) {
      btnAdd.classList.remove('hidden');
      btnAdd.textContent = '+ Adicionar Colegiado';
      btnAdd.title = `Cadastrar "${nomeDetectado.trim()}" no banco`;
    }
  } else {
    // Caso não detectado especificamente no OCR
    const optIndet = document.createElement('option');
    optIndet.value = '';
    optIndet.setAttribute('data-ocr-temp', 'true');
    optIndet.setAttribute('selected', 'selected');
    optIndet.textContent = '-- Colegiado não identificado no OCR (Selecione) --';
    optIndet.selected = true;
    select.prepend(optIndet);
    select.value = '';
    state.colegiadoId = null;

    if (badge) {
      badge.className = 'badge-text badge-falta';
      badge.textContent = 'Não Identificado';
      badge.classList.remove('hidden');
    }
    if (btnAdd) btnAdd.classList.add('hidden');
  }
}

// Atualiza status do badge de colegiado caso alterado no select
function atualizarStatusColegiadoOcr() {
  const select = document.getElementById('ocrReuniaoColegiado');
  const badge = document.getElementById('badgeStatusColegiado');
  const btnAdd = document.getElementById('btnAdicionarColegiadoOcr');

  if (select && select.value) {
    if (select.value === '__novo__') {
      if (badge) {
        badge.className = 'badge-text badge-falta';
        badge.textContent = 'Não Cadastrado';
        badge.classList.remove('hidden');
      }
      if (btnAdd) btnAdd.classList.remove('hidden');
    } else {
      if (badge) {
        badge.className = 'badge-text badge-presente';
        badge.textContent = 'Selecionado';
        badge.classList.remove('hidden');
      }
      if (btnAdd) btnAdd.classList.add('hidden');
    }
  } else if (state.colegiadoDetectadoNome) {
    verificarEColegiadoOcr(state.colegiadoDetectadoNome);
  } else {
    if (badge) badge.classList.add('hidden');
    if (btnAdd) btnAdd.classList.add('hidden');
  }
}

// Cadastra um novo colegiado diretamente a partir do OCR assistido
async function adicionarColegiadoOcr() {
  const nomeSugerido = state.colegiadoDetectadoNome ? state.colegiadoDetectadoNome.trim() : '';
  const nomeFinal = prompt('Confirme o nome do Colegiado a ser cadastrado:', nomeSugerido);
  if (!nomeFinal || !nomeFinal.trim()) return;

  try {
    const res = await fetch(`${API_BASE}/colegiados`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: nomeFinal.trim() }),
    });

    let colegiado = null;
    if (res.status === 201) {
      colegiado = await res.json();
    } else if (res.status === 409) {
      const data = await res.json();
      colegiado = data.colegiado;
    } else {
      const err = await res.json();
      throw new Error(err.error || 'Erro ao cadastrar colegiado.');
    }

    if (colegiado && colegiado.id) {
      const jaExiste = state.colegiadosList.some((c) => c.id === colegiado.id);
      if (!jaExiste) {
        state.colegiadosList.push(colegiado);
        state.colegiadosList.sort((a, b) => a.nome.localeCompare(b.nome));
      }

      await carregarColegiados();
      const select = document.getElementById('ocrReuniaoColegiado');
      if (select) {
        select.querySelectorAll('option[data-ocr-temp="true"]').forEach((opt) => opt.remove());
        select.value = String(colegiado.id);
        const optNova = select.querySelector(`option[value="${colegiado.id}"]`);
        if (optNova) {
          optNova.setAttribute('selected', 'selected');
          optNova.selected = true;
          optNova.textContent = `${colegiado.nome} (Cadastrado)`;
        }
      }
      state.colegiadoId = colegiado.id;

      const badge = document.getElementById('badgeStatusColegiado');
      if (badge) {
        badge.className = 'badge-text badge-presente';
        badge.textContent = 'Cadastrado';
        badge.classList.remove('hidden');
      }

      const btnAdd = document.getElementById('btnAdicionarColegiadoOcr');
      if (btnAdd) btnAdd.classList.add('hidden');

      // Atualiza o alerta de não cadastrados se houver
      const alertaNaoEnc = document.getElementById('alertaNaoEncontrados');
      const naoEncCount = (state.ocrResultado && state.ocrResultado.nao_encontrados) ? state.ocrResultado.nao_encontrados.length : 0;
      if (naoEncCount > 0 && alertaNaoEnc) {
        alertaNaoEnc.innerHTML = `<strong>Atenção:</strong> Detectamos ${naoEncCount} servidor(es)/docente(s) não cadastrado(s). Você pode editar os dados na tabela e clicar em "+ Adicionar Docente" para vinculá-los antes de gravar.`;
      } else if (alertaNaoEnc) {
        alertaNaoEnc.classList.add('hidden');
      }

      alert(`Colegiado "${colegiado.nome}" cadastrado e selecionado com sucesso!`);
    }
  } catch (err) {
    alert(`Falha ao adicionar colegiado: ${err.message}`);
  }
}

// Carrega lista de colegiados para preencher os seletores
async function carregarColegiados() {
  const select = document.getElementById('ocrReuniaoColegiado');
  try {
    const res = await fetch(`${API_BASE}/colegiados`);
    if (!res.ok) throw new Error('Falha ao listar colegiados');
    const cols = await res.json();
    state.colegiadosList = cols;

    if (select) {
      const valorAtual = select.value;
      const optTemp = select.querySelector('option[data-ocr-temp="true"]');
      const tempHtml = optTemp ? optTemp.outerHTML : '';

      if (cols.length === 0 && !tempHtml) {
        select.innerHTML = '<option value="">Nenhum colegiado cadastrado</option>';
      } else {
        select.innerHTML = tempHtml + cols.map((c) => `
          <option value="${c.id}" data-nome-original="${escapeHtml(c.nome)}">${escapeHtml(c.nome)}</option>
        `).join('');

        if (valorAtual) {
          select.value = valorAtual;
        } else if (!state.colegiadoId && cols.length > 0) {
          state.colegiadoId = cols[0].id;
          select.value = state.colegiadoId;
        } else if (state.colegiadoId) {
          select.value = state.colegiadoId;
        }
      }

      // Se houver detecção ativa de OCR, re-executa a exibição no select
      if (state.colegiadoDetectadoNome) {
        verificarEColegiadoOcr(state.colegiadoDetectadoNome);
      }
    }
  } catch (err) {
    console.warn('Erro ao carregar colegiados:', err.message);
  }
}

// ============================================================================
// 7. GESTÃO DE COLEGIADOS E DOCENTES
// ============================================================================
let moduloCadastrosIniciado = false;
let buscaDocenteTimeout = null;

function initModuloCadastros() {
  if (moduloCadastrosIniciado) return;
  moduloCadastrosIniciado = true;

  // Form Colegiado
  const formColegiado = document.getElementById('formNovoColegiado');
  if (formColegiado) {
    formColegiado.addEventListener('submit', salvarNovoColegiado);
  }

  // Form Docente
  const formDocente = document.getElementById('formDocenteGestao');
  if (formDocente) {
    formDocente.addEventListener('submit', salvarDocenteGestao);
  }

  // Botões de controle do formulário de Docente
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

  // Filtros de busca de Docente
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

  // Controles de Ações em Massa nos Docentes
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

async function carregarModuloCadastros() {
  await carregarColegiados();
  preencherFiltrosColegiadosGestao();
  await Promise.all([
    carregarColegiadosCadastrados(),
    carregarDocentesCadastrados()
  ]);
}

function preencherFiltrosColegiadosGestao() {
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

async function carregarColegiadosCadastrados() {
  const tbody = document.getElementById('tbodyListaColegiados');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="4" class="table-state-cell">Carregando colegiados...</td></tr>';

  try {
    const [resCols, resDocs] = await Promise.all([
      fetch(`${API_BASE}/colegiados`),
      fetch(`${API_BASE}/docentes`)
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

async function salvarNovoColegiado(e) {
  e.preventDefault();
  const input = document.getElementById('inputNomeColegiado');
  if (!input || !input.value.trim()) return;

  const nome = input.value.trim();
  const btn = document.getElementById('btnSalvarColegiado');
  if (btn) btn.disabled = true;

  try {
    const res = await fetch(`${API_BASE}/colegiados`, {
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

async function editarColegiado(id, nomeAtual) {
  const novoNome = prompt('Editar nome do Colegiado:', nomeAtual);
  if (!novoNome || !novoNome.trim() || novoNome.trim() === nomeAtual.trim()) return;

  try {
    const res = await fetch(`${API_BASE}/colegiados/${id}`, {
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

async function excluirColegiado(id, nome) {
  const confirma = confirm(`Deseja realmente excluir o colegiado "${nome}"?\n\nDocentes vinculados a ele terão o vínculo removido.`);
  if (!confirma) return;

  try {
    const res = await fetch(`${API_BASE}/colegiados/${id}`, {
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

async function carregarDocentesCadastrados() {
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
    const res = await fetch(url);
    if (!res.ok) throw new Error('Falha ao buscar docentes.');
    const docs = await res.json();
    state.docentesCadastradosList = docs;

    // Remove da seleção docentes que não existam mais na listagem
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

// ============================================================================
// FUNÇÕES DE CONTROLE DE EDIÇÃO EM MASSA (DOCENTES)
// ============================================================================
function toggleSelecaoDocente(id) {
  const numId = Number(id);
  if (state.docentesSelecionados.has(numId)) {
    state.docentesSelecionados.delete(numId);
  } else {
    state.docentesSelecionados.add(numId);
  }

  // Atualiza a linha visualmente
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

function toggleTodosDocentesGestao(marcar) {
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

function desmarcarTodosDocentesGestao() {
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

function atualizarBarraMassaDocentes() {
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

async function aplicarMassaColegiadoDocentes() {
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
    const res = await fetch(`${API_BASE}/docentes/em-massa/colegiado`, {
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

async function excluirMassaDocentes() {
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
    const res = await fetch(`${API_BASE}/docentes/em-massa/excluir`, {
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

function abrirFormDocente(dados = null) {
  const card = document.getElementById('cardFormDocente');
  const titulo = document.getElementById('tituloFormDocente');
  const inputId = document.getElementById('inputDocenteId');
  const inputNome = document.getElementById('inputDocenteNome');
  const inputSiape = document.getElementById('inputDocenteSiape');
  const selectCol = document.getElementById('selectDocenteColegiado');

  if (!card) return;

  preencherFiltrosColegiadosGestao();

  if (dados) {
    if (titulo) titulo.textContent = 'Editar Dados do Docente';
    if (inputId) inputId.value = dados.id;
    if (inputNome) inputNome.value = dados.nome || '';
    if (inputSiape) inputSiape.value = (dados.siape && dados.siape !== '-') ? dados.siape : '';
    if (selectCol) selectCol.value = dados.colegiado_id || '';
  } else {
    if (titulo) titulo.textContent = 'Cadastrar Novo Docente';
    if (inputId) inputId.value = '';
    if (inputNome) inputNome.value = '';
    if (inputSiape) inputSiape.value = '';
    if (selectCol) selectCol.value = '';
  }

  card.classList.remove('hidden');
  inputNome?.focus();
}

function fecharFormDocente() {
  const card = document.getElementById('cardFormDocente');
  const form = document.getElementById('formDocenteGestao');
  if (card) card.classList.add('hidden');
  if (form) form.reset();
  const inputId = document.getElementById('inputDocenteId');
  if (inputId) inputId.value = '';
}

async function abrirEdicaoDocente(id) {
  try {
    const res = await fetch(`${API_BASE}/docentes/${id}`);
    if (!res.ok) throw new Error('Não foi possível carregar os dados do docente.');
    const docente = await res.json();
    abrirFormDocente(docente);
  } catch (err) {
    alert(`Erro: ${err.message}`);
  }
}

async function salvarDocenteGestao(e) {
  e.preventDefault();

  const inputId = document.getElementById('inputDocenteId');
  const inputNome = document.getElementById('inputDocenteNome');
  const inputSiape = document.getElementById('inputDocenteSiape');
  const selectCol = document.getElementById('selectDocenteColegiado');
  const btnSalvar = document.getElementById('btnSalvarDocente');

  const id = inputId ? inputId.value.trim() : '';
  const nome = inputNome ? inputNome.value.trim() : '';
  const siape = inputSiape ? inputSiape.value.trim() : '';
  const colegiado_id = selectCol && selectCol.value ? Number(selectCol.value) : null;

  if (!nome) {
    alert('O nome do docente é obrigatório.');
    inputNome?.focus();
    return;
  }

  if (btnSalvar) btnSalvar.disabled = true;

  try {
    let res;
    if (id) {
      res = await fetch(`${API_BASE}/docentes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, siape: siape || null, colegiado_id }),
      });
    } else {
      res = await fetch(`${API_BASE}/docentes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, siape: siape || null, colegiado_id }),
      });
    }

    if (res.ok) {
      alert(`Docente "${nome}" ${id ? 'atualizado' : 'cadastrado'} com sucesso!`);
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

async function excluirDocenteGestao(id, nome) {
  const confirma = confirm(`Deseja realmente remover o(a) docente "${nome}" do sistema?\n\nOs registros de presença anteriores e indicadores associados serão excluídos.`);
  if (!confirma) return;

  try {
    const res = await fetch(`${API_BASE}/docentes/${id}`, {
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

// ============================================================================
// 8. SERVIÇO DE UPLOAD DE DOCUMENTOS (FOLHA DE FREQUÊNCIA / ATA)
// ============================================================================
/**
 * Salva um arquivo de imagem no backend (folha de frequência da reunião)
 * @param {File} file - Arquivo de imagem selecionado pelo usuário
 * @returns {Promise<{sucesso: boolean, imagem_url: string, folha_frequencia_url: string}>}
 */
async function salvarImagemDocumento(file) {
  if (!file) throw new Error('Nenhum arquivo de imagem fornecido.');

  const formData = new FormData();
  formData.append('imagem', file);

  const res = await fetch(`${API_BASE}/reunioes/upload-imagem`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Falha ao salvar imagem no servidor.');
  }

  const data = await res.json();
  return data;
}

// Vincula funções ao window para que botões onclick funcionem globalmente
window.editarColegiado = editarColegiado;
window.excluirColegiado = excluirColegiado;
window.abrirEdicaoDocente = abrirEdicaoDocente;
window.excluirDocenteGestao = excluirDocenteGestao;
window.toggleSelecaoDocente = toggleSelecaoDocente;
window.salvarImagemDocumento = salvarImagemDocumento;
window.salvarImagemPresenca = salvarImagemDocumento;
window.carregarModuloAgenda = carregarModuloAgenda;
window.mudarMesAgenda = mudarMesAgenda;
window.irParaHojeAgenda = irParaHojeAgenda;
window.renderizarCalendario = renderizarCalendario;
window.normalizarDataParaIso = normalizarDataParaIso;
window.abrirModal = abrirModal;
window.fecharModal = fecharModal;
window.abrirModalNovaReuniao = abrirModalNovaReuniao;
window.abrirModalDetalhesReuniao = abrirModalDetalhesReuniao;
window.abrirModalEditarReuniao = abrirModalEditarReuniao;

// ============================================================================
// INICIALIZAÇÃO
// ============================================================================
function initApp() {
  initTheme();
  initNavigation();
  initFrequenciaOcr();
  initRelatorios();
  initModuloCadastros();
  initAgenda();
  initModaisReuniao();
  carregarColegiados();
  carregarEstatisticas();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
