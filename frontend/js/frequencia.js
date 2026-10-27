/**
 * SPD - Fluxo de Frequência, OCR e Prevenção de Falsos Positivos
 */

import { API_BASE, escapeHtml } from './config.js';
import { state } from './state.js';
import { carregarEstatisticas } from './stats.js';
import { carregarHistoricoReunioes } from './historico.js';
import { carregarColegiados } from './cadastros.js';

export function initFrequenciaOcr() {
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
        throw new Error(err.error || 'Falha ao processar arquivo OCR.');
      }

      const data = await response.json();
      state.ocrResultado = data;

      // Salva a imagem no servidor em segundo plano para persistir a URL
      salvarImagemDocumento(file).then((uploadRes) => {
        if (uploadRes && uploadRes.imagem_url) {
          state.ocrImagemBackendUrl = uploadRes.imagem_url;
        }
      }).catch((e) => console.warn('Aviso ao persistir upload da imagem:', e));

      // Se o OCR detectou o colegiado, atualiza o estado
      if (data.colegiado_id) {
        state.colegiadoId = data.colegiado_id;
      }
      if (data.colegiado_detectado) {
        state.colegiadoDetectadoNome = data.colegiado_detectado;
      }

      if (ocrStatusMsg) {
        ocrStatusMsg.textContent = 'Leitura concluída com sucesso!';
      }

      renderizarConferenciaOcr(data);
    } catch (err) {
      alert(`Erro no OCR: ${err.message}`);
      if (ocrStatusMsg) {
        ocrStatusMsg.textContent = 'Falha no processamento.';
      }
    } finally {
      if (btnProcessar) {
        btnProcessar.disabled = false;
        btnProcessar.textContent = 'Selecionar e Processar Imagem';
      }
    }
  }

  // 1. Seleção manual via botão de arquivo
  inputFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      processarArquivo(file);
    }
  });

  // 2. Drag & Drop sobre o card de OCR
  if (cardDrop) {
    cardDrop.addEventListener('dragover', (e) => {
      e.preventDefault();
      cardDrop.classList.add('drag-over');
    });

    cardDrop.addEventListener('dragleave', (e) => {
      e.preventDefault();
      cardDrop.classList.remove('drag-over');
    });

    cardDrop.addEventListener('drop', (e) => {
      e.preventDefault();
      cardDrop.classList.remove('drag-over');
      const file = e.dataTransfer.files[0];
      if (file) {
        processarArquivo(file);
      }
    });
  }

  // Descartar conferência
  if (btnCancelar) {
    btnCancelar.addEventListener('click', () => {
      const painel = document.getElementById('painelConferenciaOcr');
      if (painel) painel.classList.add('hidden');
      state.ocrResultado = null;
      if (inputFile) inputFile.value = '';
      if (ocrStatusMsg) ocrStatusMsg.textContent = '';
      if (imgPrevia) imgPrevia.src = '';
    });
  }

  // Confirmar Ata e Gravar Presenças
  if (btnConfirmarAta) {
    btnConfirmarAta.addEventListener('click', confirmarAtaOcr);
  }
}

/**
 * Aplica máscara e validação estrita DD/MM/AAAA no campo de data da reunião
 */
function aplicarMascaraData(input) {
  input.addEventListener('input', (e) => {
    let v = e.target.value.replace(/\D/g, '');
    if (v.length > 8) v = v.slice(0, 8);

    if (v.length > 4) {
      v = `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4)}`;
    } else if (v.length > 2) {
      v = `${v.slice(0, 2)}/${v.slice(2)}`;
    }
    e.target.value = v;
  });
}

function renderizarConferenciaOcr(dados) {
  const painel = document.getElementById('painelConferenciaOcr');
  const tbody = document.getElementById('tbodyOcrConferencia');
  const alertaNaoEncontrados = document.getElementById('alertaNaoEncontrados');
  const barraAcoesLote = document.getElementById('barraAcoesDocentesOcr');

  if (!painel || !tbody) return;

  painel.classList.remove('hidden');

  // Normalização do cabeçalho
  const cab = dados.cabecalho || {};
  const numeroVal = dados.numero_reuniao || cab.numero || '';
  const tipoVal = dados.tipo_reuniao || cab.tipo || 'ORDINARIA';
  let dataVal = dados.data_reuniao || cab.data || '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dataVal)) {
    const [ano, mes, dia] = dataVal.split('-');
    dataVal = `${dia}/${mes}/${ano}`;
  }
  const horarioVal = dados.horario || cab.horario || '';
  const colegiadoDetectado = dados.colegiado_detectado || cab.colegiado_detectado || '';
  const listaDocentes = dados.docentes || dados.presencas || [];

  // Preenche dados do cabeçalho da reunião
  const inputNumero = document.getElementById('ocrReuniaoNumero');
  const selectTipo = document.getElementById('ocrReuniaoTipo');
  const inputData = document.getElementById('ocrReuniaoData');
  const inputHorario = document.getElementById('ocrReuniaoHorario');
  const badgeColegiado = document.getElementById('badgeStatusColegiado');
  const btnAddCol = document.getElementById('btnAdicionarColegiadoOcr');

  if (inputNumero) inputNumero.value = numeroVal;
  if (selectTipo) selectTipo.value = tipoVal;
  if (inputData) inputData.value = dataVal;
  if (inputHorario) inputHorario.value = horarioVal;

  // Colegiado: tenta casar colegiado detectado com a lista existente
  let colegiadoIdFinal = dados.colegiado_id;
  if (!colegiadoIdFinal && colegiadoDetectado) {
    const matchCol = state.colegiadosList.find((c) =>
      c.nome.toLowerCase().includes(colegiadoDetectado.toLowerCase()) ||
      colegiadoDetectado.toLowerCase().includes(c.nome.toLowerCase())
    );
    if (matchCol) colegiadoIdFinal = matchCol.id;
  }

  preencherSelectColegiadoOcr(colegiadoIdFinal, colegiadoDetectado);

  const colegiadoEncontrado = Boolean(colegiadoIdFinal);
  if (colegiadoEncontrado) {
    if (badgeColegiado) badgeColegiado.classList.add('hidden');
    if (btnAddCol) btnAddCol.classList.add('hidden');
  } else {
    if (badgeColegiado) {
      badgeColegiado.textContent = colegiadoDetectado ? `Não Cadastrado: "${colegiadoDetectado}"` : 'Não Cadastrado';
      badgeColegiado.classList.remove('hidden');
    }
    if (btnAddCol) {
      btnAddCol.classList.remove('hidden');
      btnAddCol.onclick = () => adicionarNovoColegiadoOcr(colegiadoDetectado);
    }
  }

  // Prevenção de Falsos Positivos
  const temNaoCadastrados = listaDocentes.some((d) => d.encontrado === false || d.cadastrado_no_sistema === false);
  if (alertaNaoEncontrados) {
    alertaNaoEncontrados.classList.toggle('hidden', !temNaoCadastrados);
  }

  // Barra de ações em lote para docentes não cadastrados
  const totalNaoCadastrados = listaDocentes.filter((d) => d.encontrado === false || d.cadastrado_no_sistema === false).length;
  if (barraAcoesLote) {
    barraAcoesLote.classList.toggle('hidden', totalNaoCadastrados === 0);
    const contador = document.getElementById('badgeContadorNaoCadastrados');
    if (contador) {
      contador.textContent = `${totalNaoCadastrados} pendente${totalNaoCadastrados > 1 ? 's' : ''}`;
    }
    const chkTodos = document.getElementById('chkMarcarTodosOcr');
    if (chkTodos) {
      chkTodos.checked = true;
      chkTodos.onchange = (e) => marcarTodosDocentesOcr(e.target.checked);
    }
    const btnLote = document.getElementById('btnAdicionarDocentesLote');
    if (btnLote) {
      btnLote.onclick = () => adicionarDocentesLoteOcr();
    }
  }

  // Renderiza as linhas dos docentes
  renderizarDocentesOcr(listaDocentes);
}

function preencherSelectColegiadoOcr(colegiadoIdSelecionado, colegiadoNomeSugerido) {
  const select = document.getElementById('ocrReuniaoColegiado');
  if (!select) return;

  let options = '<option value="">-- Selecione o Colegiado --</option>';
  state.colegiadosList.forEach((col) => {
    const isSelected = (col.id === colegiadoIdSelecionado);
    options += `<option value="${col.id}" ${isSelected ? 'selected' : ''}>${escapeHtml(col.nome)}</option>`;
  });
  select.innerHTML = options;

  select.onchange = (e) => {
    state.colegiadoId = e.target.value ? Number(e.target.value) : null;
  };
}

async function adicionarNovoColegiadoOcr(nomeSugerido) {
  const nome = prompt('Nome do novo Colegiado/Departamento:', nomeSugerido || '');
  if (!nome || !nome.trim()) return;

  try {
    const res = await fetch(`${API_BASE}/colegiados`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: nome.trim() }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Falha ao cadastrar colegiado.');
    }

    const novo = await res.json();
    await carregarColegiados();
    state.colegiadoId = novo.id;
    preencherSelectColegiadoOcr(novo.id, novo.nome);

    const badgeColegiado = document.getElementById('badgeStatusColegiado');
    const btnAddCol = document.getElementById('btnAdicionarColegiadoOcr');
    if (badgeColegiado) badgeColegiado.classList.add('hidden');
    if (btnAddCol) btnAddCol.classList.add('hidden');

    alert(`Colegiado "${novo.nome}" cadastrado com sucesso!`);
  } catch (err) {
    alert(`Erro ao adicionar colegiado: ${err.message}`);
  }
}

function renderizarDocentesOcr(docentes) {
  const tbody = document.getElementById('tbodyOcrConferencia');
  if (!tbody) return;

  if (docentes.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="table-state-cell">Nenhum docente identificado na ata escaneada.</td></tr>';
    return;
  }

  tbody.innerHTML = docentes.map((doc, idx) => {
    const isCadastrado = (doc.encontrado !== undefined) ? Boolean(doc.encontrado) : Boolean(doc.cadastrado_no_sistema);
    const isNovo = !isCadastrado;
    const nomeLido = doc.nome_lido_ocr || doc.nome_lido || doc.docente_nome || '';
    const siapeLido = doc.siape_lido_ocr || doc.siape_lido || doc.siape || doc.docente_siape || '';
    const nomeExibicao = isCadastrado ? (doc.docente_nome || nomeLido) : nomeLido;
    const siapeExibicao = isCadastrado ? (doc.docente_siape || siapeLido || '-') : (siapeLido || '');

    return `
      <tr id="linhaDocenteOcr_${idx}" class="${isNovo ? 'tr-docente-novo' : ''}">
        <td>
          <input type="text" class="table-input-cell ${isNovo ? 'input-ocr-nome-novo' : 'input-ocr-nome-registrado'}" 
                 id="inputNomeDocente_${idx}" 
                 value="${escapeHtml(nomeExibicao)}" 
                 placeholder="Nome do docente" />
          ${isNovo ? '<span class="badge-text badge-falta badge-tag-status">Não Cadastrado</span>' : ''}
        </td>
        <td>
          <input type="text" class="table-input-cell table-input-mono" 
                 id="inputSiapeDocente_${idx}" 
                 value="${escapeHtml(siapeExibicao)}" 
                 placeholder="SIAPE" />
        </td>
        <td>
          <select id="selectStatusDocente_${idx}" class="table-input-cell">
            <option value="PRESENTE" ${doc.status === 'PRESENTE' ? 'selected' : ''}>PRESENTE</option>
            <option value="FALTA" ${doc.status === 'FALTA' ? 'selected' : ''}>FALTA</option>
            <option value="JUSTIFICADA" ${doc.status === 'JUSTIFICADA' ? 'selected' : ''}>JUSTIFICADA</option>
          </select>
        </td>
        <td>
          <input type="text" class="table-input-cell" 
                 id="inputJustificativaDocente_${idx}" 
                 value="${escapeHtml(doc.justificativa || '')}" 
                 placeholder="Opcional..." />
        </td>
        <td>
          <div class="action-cell-container">
            ${isNovo ? `
              <label class="chk-docente-label" title="Marcar para cadastrar">
                <input type="checkbox" id="chkAdicionarDocente_${idx}" class="chk-docente-adicionar" checked />
                <span>Cadastrar</span>
              </label>
              <button type="button" class="btn-excluir-docente-ocr" onclick="removerLinhaOcr(${idx})" title="Ignorar esta linha">
                &times; Remover
              </button>
            ` : `
              <span class="badge-text badge-presente badge-reconhecido-tag">Reconhecido</span>
              <button type="button" class="btn-excluir-docente-ocr" onclick="removerLinhaOcr(${idx})" title="Remover da chamada">
                &times;
              </button>
            `}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function marcarTodosDocentesOcr(marcar) {
  const checkboxes = document.querySelectorAll('.chk-docente-adicionar');
  checkboxes.forEach((cb) => {
    cb.checked = marcar;
  });
}

async function adicionarDocentesLoteOcr() {
  const dados = state.ocrResultado;
  if (!dados) return;
  const listaDocentes = dados.docentes || dados.presencas || [];
  if (listaDocentes.length === 0) return;

  const colegiadoId = document.getElementById('ocrReuniaoColegiado')?.value;
  if (!colegiadoId) {
    alert('Por favor, selecione ou cadastre o Colegiado antes de adicionar os docentes.');
    document.getElementById('ocrReuniaoColegiado')?.focus();
    return;
  }

  const pendentes = [];
  listaDocentes.forEach((doc, idx) => {
    const isCadastrado = (doc.encontrado !== undefined) ? Boolean(doc.encontrado) : Boolean(doc.cadastrado_no_sistema);
    if (!isCadastrado) {
      const chk = document.getElementById(`chkAdicionarDocente_${idx}`);
      if (chk && chk.checked) {
        const nomeInput = document.getElementById(`inputNomeDocente_${idx}`);
        const siapeInput = document.getElementById(`inputSiapeDocente_${idx}`);
        pendentes.push({
          idx,
          nome: nomeInput ? nomeInput.value.trim() : (doc.nome_lido_ocr || doc.nome_lido || doc.docente_nome),
          siape: siapeInput ? siapeInput.value.trim() : (doc.siape_lido_ocr || doc.siape_lido || doc.siape),
        });
      }
    }
  });

  if (pendentes.length === 0) {
    alert('Nenhum docente marcado para inclusão.');
    return;
  }

  const btnLote = document.getElementById('btnAdicionarDocentesLote');
  if (btnLote) {
    btnLote.disabled = true;
    btnLote.textContent = 'Adicionando...';
  }

  let sucessos = 0;
  for (const p of pendentes) {
    try {
      const res = await fetch(`${API_BASE}/docentes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: p.nome,
          siape: p.siape || null,
          colegiado_id: Number(colegiadoId),
        }),
      });

      if (res.ok) {
        const novo = await res.json();
        sucessos++;
        // Atualiza o objeto no estado da conferência
        dados.docentes[p.idx].encontrado = true;
        dados.docentes[p.idx].docente_id = novo.id;
        dados.docentes[p.idx].docente_nome = novo.nome;
        dados.docentes[p.idx].docente_siape = novo.siape;
      }
    } catch (e) {
      console.warn(`Erro ao cadastrar ${p.nome}:`, e);
    }
  }

  alert(`${sucessos} docente(s) cadastrado(s) com sucesso no Colegiado!`);
  renderizarConferenciaOcr(dados);
  carregarEstatisticas();
}

export function removerLinhaOcr(idx) {
  if (!state.ocrResultado || !state.ocrResultado.docentes) return;
  state.ocrResultado.docentes.splice(idx, 1);
  renderizarConferenciaOcr(state.ocrResultado);
}

async function confirmarAtaOcr() {
  const inputNumero = document.getElementById('ocrReuniaoNumero');
  const selectTipo = document.getElementById('ocrReuniaoTipo');
  const inputData = document.getElementById('ocrReuniaoData');
  const inputHorario = document.getElementById('ocrReuniaoHorario');
  const selectColegiado = document.getElementById('ocrReuniaoColegiado');

  const numero = inputNumero ? inputNumero.value.trim() : '';
  const tipo = selectTipo ? selectTipo.value : 'ORDINARIA';
  const data = inputData ? inputData.value.trim() : '';
  const horario = inputHorario ? inputHorario.value.trim() : '';
  const colegiadoId = selectColegiado ? selectColegiado.value : '';

  if (!numero || !data || !horario || !colegiadoId) {
    alert('Campos obrigatórios ausentes: Número, Data, Horário e Colegiado da reunião.');
    return;
  }

  // Prepara a lista de presenças lendo as linhas da tabela de conferência
  const dados = state.ocrResultado || {};
  const docentes = dados.docentes || dados.presencas || [];
  const presencas = [];

  for (let idx = 0; idx < docentes.length; idx++) {
    const doc = docentes[idx];
    const statusSelect = document.getElementById(`selectStatusDocente_${idx}`);
    const justInput = document.getElementById(`inputJustificativaDocente_${idx}`);
    const isCadastrado = (doc.encontrado !== undefined) ? Boolean(doc.encontrado) : Boolean(doc.cadastrado_no_sistema);

    if (isCadastrado && doc.docente_id) {
      presencas.push({
        docente_id: doc.docente_id,
        status: statusSelect ? statusSelect.value : 'PRESENTE',
        justificativa: justInput ? justInput.value.trim() : null,
      });
    }
  }

  if (presencas.length === 0) {
    alert('Nenhum docente válido associado para registrar presença.');
    return;
  }

  const btnConfirmar = document.getElementById('btnConfirmarAtaOcr');
  if (btnConfirmar) {
    btnConfirmar.disabled = true;
    btnConfirmar.textContent = 'Gravando reunião e presenças...';
  }

  try {
    // 1. Cria a reunião
    const resReuniao = await fetch(`${API_BASE}/reunioes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        numero: Number(numero),
        tipo,
        data,
        horario,
        status: 'CONCLUIDA',
        colegiado_id: Number(colegiadoId),
        folha_frequencia_url: state.ocrImagemBackendUrl || null,
        imagem_ata_url: state.ocrImagemBackendUrl || null,
      }),
    });

    if (!resReuniao.ok) {
      const err = await resReuniao.json();
      throw new Error(err.error || 'Falha ao salvar reunião.');
    }

    const novaReuniao = await resReuniao.json();

    // 2. Lança as presenças da reunião
    const resPresencas = await fetch(`${API_BASE}/reunioes/${novaReuniao.id}/presencas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ presencas }),
    });

    if (!resPresencas.ok) {
      const err = await resPresencas.json();
      throw new Error(err.error || 'Falha ao registrar lista de presenças.');
    }

    alert(`Reunião #${novaReuniao.numero} e assiduidade dos docentes gravadas com sucesso!`);

    // Limpa a tela de conferência
    const painel = document.getElementById('painelConferenciaOcr');
    if (painel) painel.classList.add('hidden');
    state.ocrResultado = null;
    state.ocrImagemBackendUrl = null;
    const imgPrevia = document.getElementById('imgPreviaOcr');
    if (imgPrevia) imgPrevia.src = '';

    carregarEstatisticas();
    carregarHistoricoReunioes();
  } catch (err) {
    alert(`Erro ao confirmar presenças: ${err.message}`);
  } finally {
    if (btnConfirmar) {
      btnConfirmar.disabled = false;
      btnConfirmar.textContent = 'Confirmar e Gravar presenças';
    }
  }
}

/**
 * Salva um arquivo de imagem no backend (folha de frequência da reunião)
 */
export async function salvarImagemDocumento(file) {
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
