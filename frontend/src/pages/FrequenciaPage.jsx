import { useCallback, useEffect, useRef, useState } from 'react';
import {
  API_BASE,
  aplicarMascaraDataValor,
  aplicarMascaraHora24,
  authFetch,
  formatarDataParaBr,
  formatarHora24,
  normalizarDataParaIso,
} from '../services/api.js';

export default function FrequenciaPage({ reuniaoAgendada, onClearReuniaoAgendada, onDataChanged }) {
  const fileInputRef = useRef(null);
  const tbodyConferenciaRef = useRef(null);
  const [colegiados, setColegiados] = useState([]);
  const [docentes, setDocentes] = useState([]);

  const [ocrCarregando, setOcrCarregando] = useState(false);
  const [ocrStatusMsg, setOcrStatusMsg] = useState('');
  const [painelAberto, setPainelAberto] = useState(false);
  const [modoManual, setModoManual] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [backendImgUrl, setBackendImgUrl] = useState(null);
  const [zoom, setZoom] = useState(1.0);

  // Metadados da reunião
  const [reuniaoNumero, setReuniaoNumero] = useState('');
  const [reuniaoData, setReuniaoData] = useState('');
  const [reuniaoHorario, setReuniaoHorario] = useState('14:00');
  const [reuniaoTipo, setReuniaoTipo] = useState('ORDINARIA');
  const [colegiadoId, setColegiadoId] = useState('');
  const [reuniaoIdExistente, setReuniaoIdExistente] = useState(null);

  // Novo colegiado inline
  const [formNovoColAberto, setFormNovoColAberto] = useState(false);
  const [novoColNome, setNovoColNome] = useState('');

  // Lista de presenças extraídas/manuais
  const [linhasPresenca, setLinhasPresenca] = useState([]);
  const [ordemTabela, setOrdemTabela] = useState({ campo: 'nome', direcao: 'asc' });
  const [salvando, setSalvando] = useState(false);

  const ordenarPorNome = useCallback(
    (lista) =>
      [...lista].sort((a, b) =>
        String(a?.nome || '').localeCompare(String(b?.nome || ''), 'pt-BR', {
          sensitivity: 'base',
        })
      ),
    []
  );

  const obterNomeExibicaoLinha = useCallback(
    (linha, listaDocentes = docentes) => {
      if (linha?.docente_id) {
        const doc = listaDocentes.find((d) => String(d.id) === String(linha.docente_id));
        if (doc?.nome) return doc.nome;
      }
      return String(linha?.nome || '').trim();
    },
    [docentes]
  );

  const ordenarLinhasPresenca = useCallback(
    (lista, campo = 'nome', direcao = 'asc', listaDocentes = docentes) => {
      const fator = direcao === 'desc' ? -1 : 1;
      return [...lista].sort((a, b) => {
        if (campo === 'siape') {
          const siapeA = String(a?.siape || '').replace(/\D/g, '').trim();
          const siapeB = String(b?.siape || '').replace(/\D/g, '').trim();
          if (!siapeA && !siapeB) {
            const nomeA = obterNomeExibicaoLinha(a, listaDocentes);
            const nomeB = obterNomeExibicaoLinha(b, listaDocentes);
            return nomeA.localeCompare(nomeB, 'pt-BR', { sensitivity: 'base' });
          }
          if (!siapeA) return 1;
          if (!siapeB) return -1;
          const numA = Number(siapeA);
          const numB = Number(siapeB);
          if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
            return (numA - numB) * fator;
          }
          const cmpSiape = siapeA.localeCompare(siapeB, 'pt-BR', { numeric: true });
          if (cmpSiape !== 0) return cmpSiape * fator;
        }

        const nomeA = obterNomeExibicaoLinha(a, listaDocentes);
        const nomeB = obterNomeExibicaoLinha(b, listaDocentes);
        if (!nomeA && !nomeB) return 0;
        if (!nomeA) return 1;
        if (!nomeB) return -1;
        return nomeA.localeCompare(nomeB, 'pt-BR', { sensitivity: 'base' }) * fator;
      });
    },
    [docentes, obterNomeExibicaoLinha]
  );

  function alternarOrdenacao(campo) {
    const novaDirecao =
      ordemTabela.campo === campo && ordemTabela.direcao === 'asc' ? 'desc' : 'asc';
    setOrdemTabela({ campo, direcao: novaDirecao });
    setLinhasPresenca((prev) => ordenarLinhasPresenca(prev, campo, novaDirecao));
  }

  const carregarBases = useCallback(async () => {
    try {
      const [resCol, resDoc] = await Promise.all([
        authFetch(`${API_BASE}/colegiados`),
        authFetch(`${API_BASE}/docentes`),
      ]);
      if (resCol.ok) setColegiados(await resCol.json());
      if (resDoc.ok) setDocentes(ordenarPorNome(await resDoc.json()));
    } catch (err) {
      console.warn('Erro ao carregar colegiados/docentes:', err.message);
    }
  }, [ordenarPorNome]);

  useEffect(() => {
    carregarBases();
  }, [carregarBases]);

  // Se veio de "Lançar Presenças" de uma reunião agendada na Agenda
  useEffect(() => {
    if (!reuniaoAgendada) return;
    setModoManual(true);
    setPainelAberto(true);
    setPreviewUrl('');
    setBackendImgUrl(null);
    setReuniaoIdExistente(reuniaoAgendada.id || null);
    setReuniaoNumero(String(reuniaoAgendada.numero || ''));
    setReuniaoData(formatarDataParaBr(reuniaoAgendada.data));
    setReuniaoHorario(reuniaoAgendada.horario ? formatarHora24(reuniaoAgendada.horario) : '14:00');
    setReuniaoTipo(reuniaoAgendada.tipo || 'ORDINARIA');
    setColegiadoId(reuniaoAgendada.colegiado_id ? String(reuniaoAgendada.colegiado_id) : '');

    if (docentes.length > 0 && reuniaoAgendada.colegiado_id) {
      const docsCol = docentes.filter(
        (d) => String(d.colegiado_id) === String(reuniaoAgendada.colegiado_id)
      );
      setOrdemTabela({ campo: 'nome', direcao: 'asc' });
      setLinhasPresenca(
        ordenarLinhasPresenca(
          docsCol.map((d, idx) => ({
            key: `doc-${d.id}-${idx}`,
            docente_id: String(d.id),
            nome: d.nome,
            siape: d.siape || '',
            status: 'PRESENTE',
            justificativa: '',
            naoEncontrado: false,
          })),
          'nome',
          'asc'
        )
      );
    }
    if (onClearReuniaoAgendada) onClearReuniaoAgendada();
  }, [reuniaoAgendada, docentes, onClearReuniaoAgendada, ordenarLinhasPresenca]);

  async function salvarImagemDocumento(file) {
    const formData = new FormData();
    formData.append('imagem', file);
    const res = await authFetch(`${API_BASE}/reunioes/upload-imagem`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) return null;
    return res.json();
  }

  async function processarArquivoOcr(file) {
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    setPreviewUrl(objUrl);
    setZoom(1.0);
    setOcrCarregando(true);
    setOcrStatusMsg('Analisando cabeçalho e docentes na ata...');

    const formData = new FormData();
    formData.append('imagem', file);
    if (colegiadoId) formData.append('colegiado_id', colegiadoId);

    try {
      const response = await authFetch(`${API_BASE}/reunioes/ocr-frequencia`, {
        method: 'POST',
        body: formData,
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || 'Falha ao processar arquivo OCR.');
      }

      const data = await response.json();

      salvarImagemDocumento(file)
        .then((uploadRes) => {
          if (uploadRes?.imagem_url) setBackendImgUrl(uploadRes.imagem_url);
        })
        .catch(() => {});

      setModoManual(false);
      setPainelAberto(true);
      setReuniaoIdExistente(null);
      const cab = data.reuniao_sugerida || data.cabecalho || {};
      setReuniaoNumero(String(cab.numero ?? data.numero_reuniao ?? ''));
      setReuniaoData(formatarDataParaBr(cab.data || data.data_reuniao || ''));
      setReuniaoHorario(formatarHora24(cab.horario || data.horario) || '14:00');
      setReuniaoTipo(cab.tipo || data.tipo_reuniao || 'ORDINARIA');
      if (data.colegiado_id) setColegiadoId(String(data.colegiado_id));

      const extraidos = ordenarLinhasPresenca(
        (data.presencas || []).map((item, idx) => {
          const docId = item.docente_id ? String(item.docente_id) : '';
          const docOficial = docId ? docentes.find((d) => String(d.id) === docId) : null;
          return {
            key: `ocr-${idx}`,
            docente_id: docId,
            nome: docOficial?.nome || item.docente_nome || item.nome_lido || '',
            siape: item.siape_lido || item.siape || docOficial?.siape || '',
            status: item.status || item.status_sugerido || 'PRESENTE',
            justificativa: item.justificativa || '',
            naoEncontrado: !item.docente_id,
          };
        }),
        'nome',
        'asc'
      );
      setOrdemTabela({ campo: 'nome', direcao: 'asc' });
      setLinhasPresenca(extraidos);
      setOcrStatusMsg('OCR concluído! Confira os dados abaixo.');
    } catch (err) {
      alert(`Erro no OCR: ${err.message}`);
      setOcrStatusMsg('');
    } finally {
      setOcrCarregando(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function abrirLancamentoManual() {
    setModoManual(true);
    setPainelAberto(true);
    setPreviewUrl('');
    setBackendImgUrl(null);
    setReuniaoIdExistente(null);
    setReuniaoNumero('');
    setReuniaoData(formatarDataParaBr(new Date().toISOString().slice(0, 10)));
    setReuniaoHorario('14:00');
    setReuniaoTipo('ORDINARIA');
    setOcrStatusMsg('');

    const colAtual = colegiadoId || (colegiados[0]?.id ? String(colegiados[0].id) : '');
    setColegiadoId(colAtual);

    const docsFiltrados = colAtual
      ? docentes.filter((d) => String(d.colegiado_id) === String(colAtual))
      : docentes;

    setOrdemTabela({ campo: 'nome', direcao: 'asc' });
    setLinhasPresenca(
      ordenarLinhasPresenca(
        docsFiltrados.map((d, idx) => ({
          key: `manual-${d.id}-${idx}`,
          docente_id: String(d.id),
          nome: d.nome,
          siape: d.siape || '',
          status: 'PRESENTE',
          justificativa: '',
          naoEncontrado: false,
        })),
        'nome',
        'asc'
      )
    );
  }

  function handleChangeColegiado(novoColId) {
    setColegiadoId(novoColId);
    if (modoManual && novoColId) {
      const docsFiltrados = docentes.filter((d) => String(d.colegiado_id) === String(novoColId));
      setOrdemTabela({ campo: 'nome', direcao: 'asc' });
      setLinhasPresenca(
        ordenarLinhasPresenca(
          docsFiltrados.map((d, idx) => ({
            key: `manual-${d.id}-${idx}`,
            docente_id: String(d.id),
            nome: d.nome,
            siape: d.siape || '',
            status: 'PRESENTE',
            justificativa: '',
            naoEncontrado: false,
          })),
          'nome',
          'asc'
        )
      );
    }
  }

  async function criarColegiadoInline() {
    const nome = novoColNome.trim();
    if (!nome) return;
    try {
      const res = await authFetch(`${API_BASE}/colegiados`, {
        method: 'POST',
        body: JSON.stringify({ nome }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Falha ao criar colegiado.');
      }
      const novoCol = await res.json();
      await carregarBases();
      setColegiadoId(String(novoCol.id));
      setNovoColNome('');
      setFormNovoColAberto(false);
    } catch (err) {
      alert(`Erro: ${err.message}`);
    }
  }

  const [cadastrandoIdx, setCadastrandoIdx] = useState(null);

  async function cadastrarDocenteLinha(idx) {
    const linha = linhasPresenca[idx];
    if (!linha || !linha.nome.trim()) {
      alert('Digite o nome do novo docente antes de cadastrar.');
      return;
    }
    setCadastrandoIdx(idx);
    try {
      const res = await authFetch(`${API_BASE}/docentes`, {
        method: 'POST',
        body: JSON.stringify({
          nome: linha.nome.trim(),
          siape: linha.siape.trim() || null,
          colegiado_id: colegiadoId ? Number(colegiadoId) : null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Erro ao cadastrar docente.');
      }
      const novoDoc = await res.json();
      await carregarBases();
      if (onDataChanged) onDataChanged();
      setLinhasPresenca((prev) =>
        prev.map((item, i) =>
          i === idx
            ? {
                ...item,
                docente_id: String(novoDoc.id),
                nome: novoDoc.nome,
                siape: novoDoc.siape || item.siape || '',
                naoEncontrado: false,
              }
            : item
        )
      );
      alert(
        novoDoc.senha_provisoria
          ? `Docente "${novoDoc.nome}" cadastrado! Senha gerada: ${novoDoc.senha_provisoria}`
          : `Docente "${novoDoc.nome}" cadastrado!`
      );
    } catch (err) {
      alert(`Erro: ${err.message}`);
    } finally {
      setCadastrandoIdx(null);
    }
  }

  function adicionarLinhaManual() {
    setLinhasPresenca((prev) => [
      ...prev,
      {
        key: `extra-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        docente_id: '',
        nome: '',
        siape: '',
        status: 'PRESENTE',
        justificativa: '',
        naoEncontrado: true,
      },
    ]);
    requestAnimationFrame(() => {
      const ultimaLinha = tbodyConferenciaRef.current?.lastElementChild;
      if (ultimaLinha) {
        ultimaLinha.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const inputNome = ultimaLinha.querySelector('.input-ocr-nome-novo');
        if (inputNome) inputNome.focus();
      }
    });
  }

  function atualizarLinha(idx, campo, valor) {
    setLinhasPresenca((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (campo === 'docente_id' && valor === '__NOVO__') {
          return {
            ...item,
            docente_id: '',
            nome: '',
            siape: '',
            naoEncontrado: true,
          };
        }
        const atualizado = { ...item, [campo]: valor };
        if (campo === 'docente_id' && valor) {
          const docEnc = docentes.find((d) => String(d.id) === String(valor));
          if (docEnc) {
            atualizado.nome = docEnc.nome;
            atualizado.siape = docEnc.siape || '';
            atualizado.naoEncontrado = false;
          }
        }
        return atualizado;
      })
    );
  }

  async function confirmarESalvar() {
    const dataIso = normalizarDataParaIso(reuniaoData);
    if (!reuniaoNumero.trim() || !dataIso || !colegiadoId) {
      alert('Preencha Colegiado, Número e Data da reunião (DD/MM/AAAA).');
      return;
    }

    const linhasParaCadastrar = linhasPresenca.filter((l) => !l.docente_id && l.nome.trim());
    let linhasAtualizadas = [...linhasPresenca];

    if (linhasParaCadastrar.length > 0) {
      const confirmarCadastro = window.confirm(
        `Existem ${linhasParaCadastrar.length} docente(s) novo(s) digitado(s) ainda não cadastrado(s). Deseja cadastrá-lo(s) automaticamente agora e incluí-lo(s) na lista de presença?`
      );
      if (!confirmarCadastro) return;

      setSalvando(true);
      try {
        const senhasGeradas = [];
        for (let i = 0; i < linhasAtualizadas.length; i += 1) {
          const l = linhasAtualizadas[i];
          if (!l.docente_id && l.nome.trim()) {
            const resDoc = await authFetch(`${API_BASE}/docentes`, {
              method: 'POST',
              body: JSON.stringify({
                nome: l.nome.trim(),
                siape: l.siape.trim() || null,
                colegiado_id: Number(colegiadoId),
              }),
            });
            if (!resDoc.ok) {
              const err = await resDoc.json().catch(() => ({}));
              throw new Error(`Falha ao cadastrar "${l.nome.trim()}": ${err.error || 'Erro desconhecido'}`);
            }
            const novoDoc = await resDoc.json();
            linhasAtualizadas[i] = {
              ...l,
              docente_id: String(novoDoc.id),
              nome: novoDoc.nome,
              siape: novoDoc.siape || l.siape || '',
              naoEncontrado: false,
            };
            if (novoDoc.senha_provisoria) {
              senhasGeradas.push(`${novoDoc.nome}: ${novoDoc.senha_provisoria}`);
            }
          }
        }
        setLinhasPresenca(linhasAtualizadas);
        await carregarBases();
        if (senhasGeradas.length > 0) {
          alert(`Novos docentes cadastrados com sucesso!\nSenhas provisórias:\n${senhasGeradas.join('\n')}`);
        }
      } catch (err) {
        alert(`Erro ao cadastrar novos docentes: ${err.message}`);
        setSalvando(false);
        return;
      }
    }

    const presencas = linhasAtualizadas
      .filter((l) => l.docente_id)
      .map((l) => ({
        docente_id: Number(l.docente_id),
        status: l.status,
        justificativa: l.justificativa?.trim() || null,
      }));

    if (presencas.length === 0) {
      setSalvando(false);
      alert('Nenhum docente válido associado para registrar presença.');
      return;
    }

    setSalvando(true);
    try {
      let targetReuniaoId = reuniaoIdExistente;

      if (targetReuniaoId) {
        const resUpd = await authFetch(`${API_BASE}/reunioes/${targetReuniaoId}`, {
          method: 'PUT',
          body: JSON.stringify({
            numero: Number(reuniaoNumero),
            tipo: reuniaoTipo,
            data: dataIso,
            horario: reuniaoHorario || null,
            status: 'CONCLUIDA',
            colegiado_id: Number(colegiadoId),
          }),
        });
        if (!resUpd.ok) {
          const err = await resUpd.json().catch(() => ({}));
          throw new Error(err.error || 'Falha ao atualizar reunião.');
        }
      } else {
        const resReuniao = await authFetch(`${API_BASE}/reunioes`, {
          method: 'POST',
          body: JSON.stringify({
            numero: Number(reuniaoNumero),
            tipo: reuniaoTipo,
            data: dataIso,
            horario: reuniaoHorario || null,
            status: 'CONCLUIDA',
            colegiado_id: Number(colegiadoId),
            folha_frequencia_url: backendImgUrl || null,
            imagem_ata_url: backendImgUrl || null,
          }),
        });
        if (!resReuniao.ok) {
          const err = await resReuniao.json().catch(() => ({}));
          throw new Error(err.error || 'Falha ao salvar reunião.');
        }
        const novaReuniao = await resReuniao.json();
        targetReuniaoId = novaReuniao.id;
      }

      const resPresencas = await authFetch(`${API_BASE}/reunioes/${targetReuniaoId}/presencas`, {
        method: 'POST',
        body: JSON.stringify({ presencas }),
      });
      if (!resPresencas.ok) {
        const err = await resPresencas.json().catch(() => ({}));
        throw new Error(err.error || 'Falha ao registrar lista de presenças.');
      }

      alert(`Reunião #${reuniaoNumero} e assiduidade dos docentes gravadas com sucesso!`);
      setPainelAberto(false);
      setPreviewUrl('');
      setBackendImgUrl(null);
      setReuniaoIdExistente(null);
      setOcrStatusMsg('');
      if (onDataChanged) onDataChanged();
    } catch (err) {
      alert(`Erro ao confirmar presenças: ${err.message}`);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section
      id="sectionFrequencia"
      className="view-section active tab-admin-view"
      role="tabpanel"
      aria-labelledby="btnNavFrequencia"
    >
      <div className="frequencia-options-grid">
        <div
          id="cardDropOcr"
          className="option-card option-card-alt"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer?.files?.[0];
            if (file) processarArquivoOcr(file);
          }}
        >
          <h4 className="option-card-title">Importar Imagem Presença</h4>
          <p className="option-card-desc">
            Selecione uma imagem (.png, .jpg) ou documento escaneado da ata para leitura automática
            de presenças via OCR.
          </p>
          <div className="option-card-actions">
            <input
              ref={fileInputRef}
              type="file"
              id="inputOcrFile"
              accept="image/*,.pdf"
              className="visually-hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) processarArquivoOcr(f);
              }}
            />
            <button
              id="btnProcessarOcr"
              className="action-card-btn btn-processar-action"
              type="button"
              disabled={ocrCarregando}
              onClick={() => fileInputRef.current?.click()}
            >
              {ocrCarregando ? 'Processando OCR...' : 'Selecionar e Processar Imagem'}
            </button>
            <span id="ocrStatusMsg" className="ocr-status-feedback">
              {ocrStatusMsg}
            </span>
          </div>
        </div>

        <div className="option-card">
          <h4 className="option-card-title">Nova Reunião</h4>
          <p className="option-card-desc">
            Preencha os dados da reunião e faça o registro das presenças e faltas diretamente na
            grade de chamada.
          </p>
          <button
            id="btnAbrirManual"
            className="btn-primary btn-nova-reuniao-action"
            type="button"
            onClick={abrirLancamentoManual}
          >
            + Nova Reunião
          </button>
        </div>
      </div>

      {painelAberto && (
        <div id="painelConferenciaOcr" className="ocr-conferencia-section">
          <div className="gestao-card-header">
            <h4 id="tituloPainelConferencia" className="ocr-conferencia-heading">
              {modoManual ? 'Registro Manual de Reunião e Chamada' : 'Conferência da Folha Lida'}
            </h4>
            <button
              id="btnFecharConferencia"
              className="btn-close-form"
              type="button"
              aria-label="Fechar painel"
              onClick={() => setPainelAberto(false)}
            >
              &times;
            </button>
          </div>

          <div className={previewUrl ? 'ocr-split-view' : ''}>
            {previewUrl && (
              <div id="colPreviewImagemOcr" className="ocr-image-viewer-card">
                <div className="ocr-image-viewer-header">
                  <span className="ocr-image-viewer-title">Documento Original</span>
                  <div className="ocr-zoom-controls">
                    <button
                      type="button"
                      id="btnZoomOut"
                      className="btn-zoom"
                      onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                    >
                      -
                    </button>
                    <span id="zoomLevelText" className="zoom-level-text">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      id="btnZoomIn"
                      className="btn-zoom"
                      onClick={() => setZoom((z) => Math.min(3.0, z + 0.25))}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      id="btnZoomReset"
                      className="btn-zoom-reset"
                      onClick={() => setZoom(1.0)}
                    >
                      Reset
                    </button>
                  </div>
                </div>
                <div className="ocr-image-scroll-wrapper">
                  <img
                    id="imgPreviaOcr"
                    className="ocr-preview-img"
                    src={previewUrl}
                    alt="Prévia da Ata"
                    style={{ '--zoom-scale': zoom }}
                  />
                </div>
              </div>
            )}

            <div>
              <div className="ocr-metadata-toolbar">
                <div className="ocr-metadata-grid">
                  <div className="filtro-form-group">
                    <label className="filtro-field-label" htmlFor="ocrReuniaoNumero">
                      Nº Reunião
                    </label>
                    <input
                      type="text"
                      id="ocrReuniaoNumero"
                      className="filtro-field-input"
                      placeholder="Ex: 31"
                      value={reuniaoNumero}
                      onChange={(e) => setReuniaoNumero(e.target.value)}
                    />
                  </div>
                  <div className="filtro-form-group">
                    <label className="filtro-field-label" htmlFor="ocrReuniaoData">
                      Data (DD/MM/AAAA)
                    </label>
                    <input
                      type="text"
                      id="ocrReuniaoData"
                      className="filtro-field-input"
                      placeholder="DD/MM/AAAA"
                      maxLength="10"
                      value={reuniaoData}
                      onChange={(e) => setReuniaoData(aplicarMascaraDataValor(e.target.value))}
                    />
                  </div>
                  <div className="filtro-form-group">
                    <label className="filtro-field-label" htmlFor="ocrReuniaoHorario">
                      Horário (24h)
                    </label>
                    <input
                      type="text"
                      id="ocrReuniaoHorario"
                      className="filtro-field-input"
                      placeholder="HH:MM (ex: 14:00)"
                      inputMode="numeric"
                      maxLength="5"
                      pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                      value={reuniaoHorario}
                      onChange={(e) => setReuniaoHorario(aplicarMascaraHora24(e.target.value))}
                      onBlur={(e) => setReuniaoHorario(formatarHora24(e.target.value) || '14:00')}
                    />
                  </div>
                  <div className="filtro-form-group">
                    <label className="filtro-field-label" htmlFor="ocrReuniaoTipo">
                      Tipo
                    </label>
                    <select
                      id="ocrReuniaoTipo"
                      className="filtro-field-input"
                      value={reuniaoTipo}
                      onChange={(e) => setReuniaoTipo(e.target.value)}
                    >
                      <option value="ORDINARIA">Ordinária</option>
                      <option value="EXTRAORDINARIA">Extraordinária</option>
                    </select>
                  </div>
                  <div className="filtro-form-group ocr-field-colegiado">
                    <label className="filtro-field-label" htmlFor="ocrReuniaoColegiado">
                      Colegiado
                    </label>
                    <div className="colegiado-input-row">
                      <select
                        id="ocrReuniaoColegiado"
                        className="filtro-field-input"
                        value={colegiadoId}
                        title={
                          colegiados.find((c) => String(c.id) === String(colegiadoId))?.nome ||
                          'Selecione um colegiado'
                        }
                        onChange={(e) => handleChangeColegiado(e.target.value)}
                      >
                        <option value="">Selecione...</option>
                        {colegiados.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nome}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        id="btnNovoColegiado"
                        className="btn-secondary btn-add-colegiado-action"
                        title="Criar novo colegiado"
                        onClick={() => setFormNovoColAberto((v) => !v)}
                      >
                        +
                      </button>
                    </div>
                    {formNovoColAberto && (
                      <div id="formNovoColegiadoInline" className="colegiado-input-row" style={{ marginTop: '0.4rem' }}>
                        <input
                          type="text"
                          id="inputNovoColegiado"
                          className="filtro-field-input"
                          placeholder="Nome do colegiado..."
                          value={novoColNome}
                          onChange={(e) => setNovoColNome(e.target.value)}
                        />
                        <button
                          type="button"
                          id="btnSalvarColegiadoInline"
                          className="btn-primary btn-gestao-action"
                          onClick={criarColegiadoInline}
                        >
                          Salvar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="ocr-sort-toolbar">
                <span className="ocr-sort-label">Ordenar lista por:</span>
                <div className="ocr-sort-buttons">
                  <button
                    type="button"
                    id="btnOrdenarOcrNome"
                    className={
                      ordemTabela.campo === 'nome'
                        ? 'btn-primary btn-ocr-sort'
                        : 'btn-secondary btn-ocr-sort'
                    }
                    title="Ordenar docentes por nome (alterna A-Z / Z-A)"
                    onClick={() => alternarOrdenacao('nome')}
                  >
                    {ordemTabela.campo === 'nome'
                      ? `Nome (${ordemTabela.direcao === 'asc' ? 'A-Z' : 'Z-A'})`
                      : 'Nome'}
                  </button>
                  <button
                    type="button"
                    id="btnOrdenarOcrSiape"
                    className={
                      ordemTabela.campo === 'siape'
                        ? 'btn-primary btn-ocr-sort'
                        : 'btn-secondary btn-ocr-sort'
                    }
                    title="Ordenar docentes por número SIAPE (alterna Crescente / Decrescente)"
                    onClick={() => alternarOrdenacao('siape')}
                  >
                    {ordemTabela.campo === 'siape'
                      ? `SIAPE (${ordemTabela.direcao === 'asc' ? 'Crescente' : 'Decrescente'})`
                      : 'SIAPE'}
                  </button>
                </div>
              </div>

              <div className="table-responsive ocr-table-wrapper">
                <table className="table-minimal">
                  <thead>
                    <tr>
                      <th
                        className="th-servidor-docente th-sortable"
                        title="Clique para ordenar por Nome"
                        onClick={() => alternarOrdenacao('nome')}
                      >
                        Docente{' '}
                        {ordemTabela.campo === 'nome'
                          ? ordemTabela.direcao === 'asc'
                            ? '(A-Z)'
                            : '(Z-A)'
                          : ''}
                      </th>
                      <th
                        className={`th-siape-num th-sortable${ordemTabela.campo === 'siape' ? ' th-sortable-active' : ''}`}
                        title="Clique para ordenar por SIAPE"
                        onClick={() => alternarOrdenacao('siape')}
                      >
                        SIAPE
                      </th>
                      <th className="th-status-col">Presença</th>
                      <th className="th-justificativa-col">Justificativa</th>
                      <th className="th-acoes-col">Ação</th>
                    </tr>
                  </thead>
                  <tbody id="tbodyOcrConferencia" ref={tbodyConferenciaRef}>
                    {linhasPresenca.map((linha, idx) => (
                      <tr key={linha.key} className={linha.naoEncontrado ? 'tr-docente-novo' : ''}>
                        <td>
                          {linha.naoEncontrado ? (
                            <div className="ocr-novo-docente-box">
                              <input
                                type="text"
                                className="filtro-field-input input-ocr-nome-novo"
                                value={linha.nome}
                                onChange={(e) => atualizarLinha(idx, 'nome', e.target.value)}
                                placeholder="Nome do novo docente..."
                              />
                              <select
                                className="filtro-field-input"
                                value={linha.docente_id}
                                onChange={(e) => atualizarLinha(idx, 'docente_id', e.target.value)}
                              >
                                <option value="">Ou vincular a docente já cadastrado...</option>
                                {docentes.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.nome}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <select
                              className="filtro-field-input input-ocr-nome-registrado"
                              value={linha.docente_id}
                              onChange={(e) => atualizarLinha(idx, 'docente_id', e.target.value)}
                            >
                              <option value="">Selecione um docente...</option>
                              <option value="__NOVO__">+ Cadastrar novo docente...</option>
                              {docentes.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.nome}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td className="td-siape-num">
                          <input
                            type="text"
                            size={9}
                            className="filtro-field-input input-ocr-siape"
                            value={linha.siape}
                            onChange={(e) => atualizarLinha(idx, 'siape', e.target.value)}
                            placeholder="SIAPE"
                          />
                        </td>
                        <td>
                          <select
                            className="filtro-field-input"
                            value={linha.status}
                            onChange={(e) => atualizarLinha(idx, 'status', e.target.value)}
                          >
                            <option value="PRESENTE">PRESENTE</option>
                            <option value="FALTA">FALTA</option>
                            <option value="JUSTIFICADA">JUSTIFICADA</option>
                          </select>
                        </td>
                        <td>
                          <input
                            type="text"
                            className="filtro-field-input"
                            value={linha.justificativa}
                            disabled={linha.status !== 'JUSTIFICADA'}
                            onChange={(e) => atualizarLinha(idx, 'justificativa', e.target.value)}
                            placeholder="Justificativa"
                          />
                        </td>
                        <td>
                          <div className="action-cell-container">
                            {linha.naoEncontrado && (
                              <button
                                type="button"
                                className="btn-secondary btn-add-docente-action"
                                disabled={cadastrandoIdx === idx}
                                onClick={() => cadastrarDocenteLinha(idx)}
                                title="Cadastrar este novo docente no sistema"
                              >
                                {cadastrandoIdx === idx ? 'Salvando...' : '+ Cadastrar'}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-excluir-docente-ocr"
                              title="Remover docente da lista de presença"
                              onClick={() =>
                                setLinhasPresenca((prev) => prev.filter((_, i) => i !== idx))
                              }
                            >
                              Remover
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="ocr-footer-actions">
                <div className="ocr-footer-actions-inner">
                  <button
                    id="btnAdicionarLinhaManual"
                    className="btn-secondary"
                    type="button"
                    onClick={adicionarLinhaManual}
                  >
                    + Adicionar Docente na Lista
                  </button>
                  <button
                    id="btnConfirmarAtaOcr"
                    className="btn-primary btn-confirmar-presencas"
                    type="button"
                    disabled={salvando}
                    onClick={confirmarESalvar}
                  >
                    {salvando ? 'Gravando reunião e presenças...' : 'Confirmar e Salvar Presenças'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

