import { useCallback, useEffect, useState } from 'react';
import { API_BASE, authFetch, formatarData, formatarHora24 } from '../services/api.js';

export default function CadastrosPage({ onDataChanged }) {
  const [colegiados, setColegiados] = useState([]);
  const [carregandoCol, setCarregandoCol] = useState(true);
  const [erroCol, setErroCol] = useState('');
  const [novoColegiadoNome, setNovoColegiadoNome] = useState('');
  const [salvandoCol, setSalvandoCol] = useState(false);

  const [docentes, setDocentes] = useState([]);
  const [carregandoDoc, setCarregandoDoc] = useState(true);
  const [erroDoc, setErroDoc] = useState('');
  const [buscaDocente, setBuscaDocente] = useState('');
  const [filtroColId, setFiltroColId] = useState('');

  // Seleção em massa
  const [selecionados, setSelecionados] = useState(() => new Set());
  const [massaColId, setMassaColId] = useState('');

  // Form Docente
  const [formDocAberto, setFormDocAberto] = useState(false);
  const [docId, setDocId] = useState('');
  const [docNome, setDocNome] = useState('');
  const [docSiape, setDocSiape] = useState('');
  const [docColId, setDocColId] = useState('');
  const [docEmail, setDocEmail] = useState('');
  const [docSenha, setDocSenha] = useState('');
  const [docRole, setDocRole] = useState('VISITANTE');
  const [docAtivo, setDocAtivo] = useState('true');
  const [salvandoDoc, setSalvandoDoc] = useState(false);

  // Alerta credenciais
  const [alertaCred, setAlertaCred] = useState(null);
  const [copiado, setCopiado] = useState(false);

  // Modal Presenças do Docente
  const [modalPresencasDocAberto, setModalPresencasDocAberto] = useState(false);
  const [carregandoPresencasDoc, setCarregandoPresencasDoc] = useState(false);
  const [salvandoPresencasDoc, setSalvandoPresencasDoc] = useState(false);
  const [erroPresencasDoc, setErroPresencasDoc] = useState('');
  const [dadosPresencasDoc, setDadosPresencasDoc] = useState(null);

  useEffect(() => {
    if (!modalPresencasDocAberto) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') setModalPresencasDocAberto(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalPresencasDocAberto]);

  async function abrirPresencasDocente(docente) {
    setModalPresencasDocAberto(true);
    setCarregandoPresencasDoc(true);
    setErroPresencasDoc('');
    setDadosPresencasDoc({
      docente: {
        id: docente.id,
        nome: docente.nome,
        siape: docente.siape,
        colegiado_nome: docente.colegiado_nome,
      },
      resumo: null,
      historico_presencas: [],
    });

    try {
      const res = await authFetch(`${API_BASE}/docentes/${docente.id}/presencas`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Falha ao carregar presenças do docente.');
      }
      setDadosPresencasDoc(await res.json());
    } catch (err) {
      setErroPresencasDoc(err.message);
    } finally {
      setCarregandoPresencasDoc(false);
    }
  }

  function alterarStatusPresencaDoc(presencaId, novoStatus) {
    setDadosPresencasDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        historico_presencas: (prev.historico_presencas || []).map((item) =>
          item.presenca_id === presencaId
            ? {
                ...item,
                status: novoStatus,
                justificativa:
                  novoStatus === 'JUSTIFICADA'
                    ? item.justificativa || item.justificativa_solicitacao || ''
                    : '',
              }
            : item
        ),
      };
    });
  }

  function alterarJustificativaPresencaDoc(presencaId, valor) {
    setDadosPresencasDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        historico_presencas: (prev.historico_presencas || []).map((item) =>
          item.presenca_id === presencaId ? { ...item, justificativa: valor } : item
        ),
      };
    });
  }

  async function salvarPresencasDocente() {
    const docenteId = dadosPresencasDoc?.docente?.id;
    const historico = dadosPresencasDoc?.historico_presencas || [];
    if (!docenteId || historico.length === 0) return;

    setSalvandoPresencasDoc(true);
    try {
      const payload = {
        presencas: historico.map((p) => ({
          presenca_id: p.presenca_id,
          status: p.status,
          justificativa: p.justificativa ? p.justificativa.trim() : null,
        })),
      };

      const res = await authFetch(`${API_BASE}/docentes/${docenteId}/presencas`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Falha ao salvar presenças do docente.');
      }

      alert('Presenças do docente atualizadas com sucesso!');
      setModalPresencasDocAberto(false);
      if (onDataChanged) onDataChanged();
    } catch (err) {
      alert(`Erro ao salvar presenças: ${err.message}`);
    } finally {
      setSalvandoPresencasDoc(false);
    }
  }

  const carregarColegiados = useCallback(async () => {
    setCarregandoCol(true);
    setErroCol('');
    try {
      const res = await authFetch(`${API_BASE}/colegiados`);
      if (!res.ok) throw new Error('Falha ao buscar colegiados.');
      setColegiados(await res.json());
    } catch (err) {
      setErroCol(err.message);
    } finally {
      setCarregandoCol(false);
    }
  }, []);

  const carregarDocentes = useCallback(async (search = buscaDocente, colId = filtroColId) => {
    setCarregandoDoc(true);
    setErroDoc('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (colId) params.append('colegiado_id', colId);
      const url = `${API_BASE}/docentes${params.toString() ? `?${params.toString()}` : ''}`;

      const res = await authFetch(url);
      if (!res.ok) throw new Error('Falha ao buscar docentes.');
      const docs = await res.json();
      setDocentes(docs);
      setSelecionados((prev) => {
        const idsExistentes = new Set(docs.map((d) => d.id));
        const next = new Set();
        prev.forEach((id) => {
          if (idsExistentes.has(id)) next.add(id);
        });
        return next;
      });
    } catch (err) {
      setErroDoc(err.message);
    } finally {
      setCarregandoDoc(false);
    }
  }, [buscaDocente, filtroColId]);

  useEffect(() => {
    carregarColegiados();
  }, [carregarColegiados]);

  useEffect(() => {
    const timer = setTimeout(() => {
      carregarDocentes(buscaDocente, filtroColId);
    }, 200);
    return () => clearTimeout(timer);
  }, [buscaDocente, filtroColId, carregarDocentes]);

  async function salvarNovoColegiado(e) {
    e.preventDefault();
    const nome = novoColegiadoNome.trim();
    if (!nome) return;
    setSalvandoCol(true);
    try {
      const res = await authFetch(`${API_BASE}/colegiados`, {
        method: 'POST',
        body: JSON.stringify({ nome }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Falha ao criar colegiado.');
      }
      setNovoColegiadoNome('');
      await Promise.all([carregarColegiados(), carregarDocentes()]);
      if (onDataChanged) onDataChanged();
    } catch (err) {
      alert(`Erro: ${err.message}`);
    } finally {
      setSalvandoCol(false);
    }
  }

  async function editarColegiado(col) {
    const novoNome = window.prompt('Editar nome do Colegiado:', col.nome);
    if (!novoNome || novoNome.trim() === '' || novoNome.trim() === col.nome) return;
    try {
      const res = await authFetch(`${API_BASE}/colegiados/${col.id}`, {
        method: 'PUT',
        body: JSON.stringify({ nome: novoNome.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Falha ao atualizar colegiado.');
      }
      await Promise.all([carregarColegiados(), carregarDocentes()]);
      if (onDataChanged) onDataChanged();
    } catch (err) {
      alert(`Erro: ${err.message}`);
    }
  }

  async function excluirColegiado(col) {
    if (
      !window.confirm(
        `Deseja realmente excluir o colegiado "${col.nome}"?\n\nDocentes vinculados ficarão sem colegiado, mas não serão excluídos.`
      )
    ) {
      return;
    }
    try {
      const res = await authFetch(`${API_BASE}/colegiados/${col.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Falha ao excluir colegiado.');
      }
      await Promise.all([carregarColegiados(), carregarDocentes()]);
      if (onDataChanged) onDataChanged();
    } catch (err) {
      alert(`Erro: ${err.message}`);
    }
  }

  function abrirFormDocente(dados = null) {
    if (dados) {
      setDocId(String(dados.id));
      setDocNome(dados.nome || '');
      setDocSiape(dados.siape && dados.siape !== '-' ? dados.siape : '');
      setDocColId(dados.colegiado_id ? String(dados.colegiado_id) : '');
      setDocEmail(dados.usuario_email || '');
      setDocSenha('');
      setDocRole(dados.usuario_role || 'VISITANTE');
      setDocAtivo(dados.usuario_ativo === false ? 'false' : 'true');
    } else {
      setDocId('');
      setDocNome('');
      setDocSiape('');
      setDocColId('');
      setDocEmail('');
      setDocSenha('');
      setDocRole('VISITANTE');
      setDocAtivo('true');
    }
    setFormDocAberto(true);
  }

  async function abrirEdicaoDocente(id) {
    try {
      const res = await authFetch(`${API_BASE}/docentes/${id}`);
      if (!res.ok) throw new Error('Não foi possível carregar os dados do docente.');
      const docente = await res.json();
      abrirFormDocente(docente);
    } catch (err) {
      alert(`Erro: ${err.message}`);
    }
  }

  function gerarSenhaAleatoria() {
    const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const bytes = new Uint8Array(10);
    window.crypto.getRandomValues(bytes);
    let senha = '';
    for (let i = 0; i < bytes.length; i += 1) {
      senha += charset[bytes[i] % charset.length];
    }
    setDocSenha(senha);
  }

  async function copiarSenha() {
    if (!alertaCred?.senha) return;
    try {
      await navigator.clipboard.writeText(alertaCred.senha);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      alert(`Não foi possível copiar automaticamente. Senha: ${alertaCred.senha}`);
    }
  }

  async function salvarDocente(e) {
    e.preventDefault();
    const nome = docNome.trim();
    if (!nome) {
      alert('O nome do docente é obrigatório.');
      return;
    }

    setSalvandoDoc(true);
    const payload = {
      nome,
      siape: docSiape.trim() || null,
      colegiado_id: docColId ? Number(docColId) : null,
      email: docEmail.trim() || null,
      role: docRole,
      ativo: docAtivo === 'true',
    };
    if (docSenha.trim()) {
      payload.senha = docSenha.trim();
    }

    try {
      const res = docId
        ? await authFetch(`${API_BASE}/docentes/${docId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await authFetch(`${API_BASE}/docentes`, {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Falha ao salvar docente.');
      }

      const docenteSalvo = await res.json().catch(() => ({}));
      const titulo = `Docente "${nome}" ${docId ? 'atualizado' : 'cadastrado'} com sucesso!`;
      const senhaExibir = docenteSalvo.senha_provisoria || docSenha.trim();

      if (senhaExibir) {
        setCopiado(false);
        setAlertaCred({
          titulo,
          login: docSiape.trim() || docEmail.trim() || '(sem SIAPE/e-mail)',
          senha: senhaExibir,
        });
      } else {
        setAlertaCred(null);
        alert(titulo);
      }

      setFormDocAberto(false);
      await Promise.all([carregarDocentes(), carregarColegiados()]);
      if (onDataChanged) onDataChanged();
    } catch (err) {
      alert(`Erro: ${err.message}`);
    } finally {
      setSalvandoDoc(false);
    }
  }

  async function excluirDocente(doc) {
    if (
      !window.confirm(
        `Deseja realmente remover o(a) docente "${doc.nome}" do sistema?\n\nOs registros de presença anteriores e indicadores associados serão excluídos.`
      )
    ) {
      return;
    }
    try {
      const res = await authFetch(`${API_BASE}/docentes/${doc.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Falha ao excluir docente.');
      }
      setSelecionados((prev) => {
        const next = new Set(prev);
        next.delete(doc.id);
        return next;
      });
      await Promise.all([carregarDocentes(), carregarColegiados()]);
      if (onDataChanged) onDataChanged();
    } catch (err) {
      alert(`Erro: ${err.message}`);
    }
  }

  function toggleSelecao(id) {
    setSelecionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleTodos(marcar) {
    if (marcar) {
      setSelecionados(new Set(docentes.map((d) => d.id)));
    } else {
      setSelecionados(new Set());
    }
  }

  async function aplicarColegiadoMassa() {
    const ids = Array.from(selecionados);
    if (ids.length === 0) return;
    if (!massaColId) {
      alert('Selecione um colegiado de destino ou a opção "(Sem colegiado vinculado)".');
      return;
    }

    const colegiadoId = massaColId === '__REMOVER__' ? null : Number(massaColId);
    try {
      const res = await authFetch(`${API_BASE}/docentes/em-massa/colegiado`, {
        method: 'PATCH',
        body: JSON.stringify({ ids, colegiado_id: colegiadoId }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Erro ao atualizar colegiado em massa.');
      }
      setSelecionados(new Set());
      setMassaColId('');
      await Promise.all([carregarDocentes(), carregarColegiados()]);
      if (onDataChanged) onDataChanged();
      alert(`${ids.length} docente(s) atualizado(s) com sucesso!`);
    } catch (err) {
      alert(`Erro: ${err.message}`);
    }
  }

  async function excluirEmMassa() {
    const ids = Array.from(selecionados);
    if (ids.length === 0) return;
    if (
      !window.confirm(
        `ATENÇÃO: Deseja excluir permanentemente os ${ids.length} docente(s) selecionado(s)?\n\nTodos os registros de presença deles também serão removidos.`
      )
    ) {
      return;
    }
    try {
      const res = await authFetch(`${API_BASE}/docentes/em-massa/excluir`, {
        method: 'POST',
        body: JSON.stringify({ ids }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Erro ao excluir docentes em massa.');
      }
      setSelecionados(new Set());
      await Promise.all([carregarDocentes(), carregarColegiados()]);
      if (onDataChanged) onDataChanged();
      alert(`${ids.length} docente(s) excluído(s) com sucesso!`);
    } catch (err) {
      alert(`Erro: ${err.message}`);
    }
  }

  const todosSelecionados = docentes.length > 0 && selecionados.size === docentes.length;

  return (
    <section
      id="sectionCadastros"
      className="view-section active tab-admin-view"
      role="tabpanel"
      aria-labelledby="btnNavCadastros"
    >
      <div className="cadastros-container">
        {/* CARD 1: COLEGIADOS */}
        <div className="gestao-card">
          <div className="gestao-card-header">
            <div className="gestao-title-group">
              <h4 className="gestao-card-title">Colegiados</h4>
              <span id="badgeTotalColegiados" className="badge-text badge-presente">
                {colegiados.length} colegiado{colegiados.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          <form
            id="formNovoColegiado"
            className="gestao-form-inline form-group-flex"
            onSubmit={salvarNovoColegiado}
          >
            <input
              type="text"
              id="inputNovoColegiadoNome"
              className="filtro-field-input"
              placeholder="Nome do novo colegiado (ex: Colegiado de Engenharia de Software)"
              required
              maxLength="255"
              value={novoColegiadoNome}
              onChange={(e) => setNovoColegiadoNome(e.target.value)}
            />
            <button
              type="submit"
              id="btnSalvarNovoColegiado"
              className="btn-primary btn-gestao-action"
              disabled={salvandoCol}
            >
              + Adicionar Colegiado
            </button>
          </form>

          <div className="table-responsive gestao-table-wrapper">
            <table className="table-minimal">
              <thead>
                <tr>
                  <th>Nome do Colegiado</th>
                  <th>Docentes Vinculados</th>
                  <th>Reuniões</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody id="tbodyListaColegiados">
                {carregandoCol ? (
                  <tr>
                    <td colSpan="4" className="table-state-cell">
                      Carregando colegiados...
                    </td>
                  </tr>
                ) : erroCol ? (
                  <tr>
                    <td colSpan="4" className="table-error-cell">
                      {erroCol}
                    </td>
                  </tr>
                ) : colegiados.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="table-state-cell">
                      Nenhum colegiado cadastrado.
                    </td>
                  </tr>
                ) : (
                  colegiados.map((col) => (
                    <tr key={col.id}>
                      <td>
                        <strong>{col.nome}</strong>
                      </td>
                      <td>
                        {col.total_docentes || 0} docente{Number(col.total_docentes) === 1 ? '' : 's'}
                      </td>
                      <td>
                        {col.total_reunioes || 0} reuni{Number(col.total_reunioes) === 1 ? 'ão' : 'ões'}
                      </td>
                      <td>
                        <div className="table-actions-cell">
                          <button
                            type="button"
                            className="btn-table-action btn-table-edit"
                            onClick={() => editarColegiado(col)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="btn-table-action btn-table-delete"
                            onClick={() => excluirColegiado(col)}
                          >
                            Excluir
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* CARD 2: DOCENTES */}
        <div className="gestao-card">
          <div className="gestao-card-header">
            <div className="gestao-title-group">
              <h4 className="gestao-card-title">Docentes</h4>
              <span id="badgeTotalDocentesGestao" className="badge-text badge-presente">
                {docentes.length} docente{docentes.length === 1 ? '' : 's'}
              </span>
            </div>
            <button
              id="btnToggleFormDocente"
              className="btn-gestao-action btn-primary"
              type="button"
              onClick={() => (formDocAberto ? setFormDocAberto(false) : abrirFormDocente(null))}
            >
              + Novo Docente
            </button>
          </div>

          {alertaCred && (
            <div
              id="alertaCredenciaisDocente"
              className="alerta-credenciais-docente"
              role="status"
              aria-live="polite"
            >
              <div className="alerta-credenciais-body">
                <strong id="alertaCredenciaisTitulo">{alertaCred.titulo}</strong>
                <div className="alerta-credenciais-dados">
                  <span>
                    Login: <code id="alertaCredenciaisLogin">{alertaCred.login}</code>
                  </span>
                  <span>
                    Senha: <code id="alertaCredenciaisSenha">{alertaCred.senha}</code>
                  </span>
                  <button
                    type="button"
                    id="btnCopiarSenhaDocente"
                    className="btn-secondary btn-gerar-senha"
                    onClick={copiarSenha}
                  >
                    {copiado ? 'Copiado!' : 'Copiar senha'}
                  </button>
                </div>
              </div>
              <button
                type="button"
                id="btnFecharAlertaCredenciais"
                className="btn-close-form"
                aria-label="Fechar alerta"
                onClick={() => setAlertaCred(null)}
              >
                &times;
              </button>
            </div>
          )}

          {formDocAberto && (
            <div id="cardFormDocente" className="docente-form-card">
              <div className="docente-form-header">
                <h5 id="tituloFormDocente" className="docente-form-title">
                  {docId ? 'Editar Dados do Docente' : 'Cadastrar Novo Docente'}
                </h5>
                <button
                  id="btnFecharFormDocente"
                  className="btn-close-form"
                  type="button"
                  aria-label="Fechar formulário"
                  onClick={() => setFormDocAberto(false)}
                >
                  &times;
                </button>
              </div>
              <form id="formDocenteGestao" onSubmit={salvarDocente}>
                <div className="docente-form-grid">
                  <div className="filtro-form-group">
                    <label className="filtro-field-label" htmlFor="inputDocenteNome">
                      Nome Completo *
                    </label>
                    <input
                      type="text"
                      id="inputDocenteNome"
                      className="filtro-field-input"
                      placeholder="Ex: Prof. Dr. Fulano de Tal"
                      required
                      maxLength="255"
                      value={docNome}
                      onChange={(e) => setDocNome(e.target.value)}
                    />
                  </div>
                  <div className="filtro-form-group">
                    <label className="filtro-field-label" htmlFor="inputDocenteSiape">
                      SIAPE
                    </label>
                    <input
                      type="text"
                      id="inputDocenteSiape"
                      className="filtro-field-input"
                      placeholder="Ex: 1234567"
                      maxLength="50"
                      value={docSiape}
                      onChange={(e) => setDocSiape(e.target.value)}
                    />
                  </div>
                  <div className="filtro-form-group">
                    <label className="filtro-field-label" htmlFor="selectDocenteColegiado">
                      Colegiado Vinculado
                    </label>
                    <select
                      id="selectDocenteColegiado"
                      className="filtro-field-input"
                      value={docColId}
                      onChange={(e) => setDocColId(e.target.value)}
                    >
                      <option value="">(Sem colegiado vinculado)</option>
                      {colegiados.map((col) => (
                        <option key={col.id} value={col.id}>
                          {col.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="filtro-form-group">
                    <label className="filtro-field-label" htmlFor="inputDocenteUsuarioEmail">
                      E-mail de Acesso (Opcional)
                    </label>
                    <input
                      type="email"
                      id="inputDocenteUsuarioEmail"
                      className="filtro-field-input"
                      placeholder="Ex: docente@ufpb.br"
                      maxLength="255"
                      value={docEmail}
                      onChange={(e) => setDocEmail(e.target.value)}
                    />
                  </div>
                  <div className="filtro-form-group">
                    <label className="filtro-field-label" htmlFor="inputDocenteUsuarioSenha">
                      Senha de Acesso
                    </label>
                    <div className="input-senha-gerar-group">
                      <input
                        type="text"
                        id="inputDocenteUsuarioSenha"
                        className="filtro-field-input"
                        placeholder={docId ? 'Deixe em branco para manter a atual' : 'Aleatória se vazio'}
                        autoComplete="new-password"
                        value={docSenha}
                        onChange={(e) => setDocSenha(e.target.value)}
                      />
                      <button
                        type="button"
                        id="btnGerarSenhaDocente"
                        className="btn-secondary btn-gerar-senha"
                        title="Gerar senha aleatória"
                        onClick={gerarSenhaAleatoria}
                      >
                        Gerar
                      </button>
                    </div>
                  </div>
                  <div className="filtro-form-group">
                    <label className="filtro-field-label" htmlFor="selectDocenteUsuarioRole">
                      Cargo / Perfil
                    </label>
                    <select
                      id="selectDocenteUsuarioRole"
                      className="filtro-field-input"
                      value={docRole}
                      onChange={(e) => setDocRole(e.target.value)}
                    >
                      <option value="VISITANTE">Visitante (Docente)</option>
                      <option value="ADMIN">Administrador</option>
                    </select>
                  </div>
                  <div className="filtro-form-group">
                    <label className="filtro-field-label" htmlFor="selectDocenteUsuarioAtivo">
                      Status do Usuário
                    </label>
                    <select
                      id="selectDocenteUsuarioAtivo"
                      className="filtro-field-input"
                      value={docAtivo}
                      onChange={(e) => setDocAtivo(e.target.value)}
                    >
                      <option value="true">Ativo</option>
                      <option value="false">Inativo</option>
                    </select>
                  </div>
                </div>
                <div className="docente-form-actions">
                  <button
                    type="button"
                    id="btnCancelarFormDocente"
                    className="btn-secondary btn-gestao-action"
                    onClick={() => setFormDocAberto(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    id="btnSalvarDocente"
                    className="btn-primary btn-gestao-action"
                    disabled={salvandoDoc}
                  >
                    {salvandoDoc ? 'Salvando...' : 'Salvar Docente'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Filtros */}
          <div className="gestao-filtros-row">
            <div className="filtro-form-group filtro-busca-nome">
              <label className="filtro-field-label" htmlFor="buscaDocenteGestao">
                Buscar Docente:
              </label>
              <input
                type="text"
                id="buscaDocenteGestao"
                className="filtro-field-input"
                placeholder="Nome ou SIAPE..."
                value={buscaDocente}
                onChange={(e) => setBuscaDocente(e.target.value)}
              />
            </div>
            <div className="filtro-form-group filtro-busca-col">
              <label className="filtro-field-label" htmlFor="filtroDocenteColegiado">
                Filtrar por Colegiado:
              </label>
              <select
                id="filtroDocenteColegiado"
                className="filtro-field-input"
                value={filtroColId}
                onChange={(e) => setFiltroColId(e.target.value)}
              >
                <option value="">Todos os colegiados</option>
                {colegiados.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selecionados.size > 0 && (
            <div id="barraMassaDocentes" className="barra-massa-docentes">
              <div className="massa-info-group">
                <span id="badgeMassaSelecionados" className="badge-text badge-presente">
                  {selecionados.size} selecionado{selecionados.size === 1 ? '' : 's'}
                </span>
                <span className="massa-hint">Ações em lote:</span>
              </div>
              <div className="massa-actions-group">
                <div className="massa-colegiado-box">
                  <select
                    id="selectMassaColegiado"
                    className="filtro-field-input select-massa"
                    value={massaColId}
                    onChange={(e) => setMassaColId(e.target.value)}
                  >
                    <option value="">Alterar Colegiado para...</option>
                    <option value="__REMOVER__">(Sem colegiado vinculado)</option>
                    {colegiados.map((col) => (
                      <option key={col.id} value={col.id}>
                        {col.nome}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    id="btnAplicarMassaColegiado"
                    className="btn-primary btn-massa-action"
                    onClick={aplicarColegiadoMassa}
                  >
                    Aplicar
                  </button>
                </div>
                <button
                  type="button"
                  id="btnExcluirMassaDocentes"
                  className="btn-danger btn-massa-action"
                  onClick={excluirEmMassa}
                >
                  Excluir Selecionados
                </button>
                <button
                  type="button"
                  id="btnDesmarcarMassaDocentes"
                  className="btn-secondary btn-massa-action"
                  onClick={() => setSelecionados(new Set())}
                >
                  Limpar Seleção
                </button>
              </div>
            </div>
          )}

          <div className="table-responsive gestao-table-wrapper">
            <table className="table-minimal">
              <thead>
                <tr>
                  <th className="th-checkbox-col">
                    <input
                      type="checkbox"
                      id="checkTodosDocentesGestao"
                      title="Selecionar todos os docentes visíveis"
                      className="checkbox-massa-header"
                      checked={todosSelecionados}
                      onChange={(e) => toggleTodos(e.target.checked)}
                    />
                  </th>
                  <th>Nome Completo</th>
                  <th>SIAPE</th>
                  <th>Colegiado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody id="tbodyListaDocentes">
                {carregandoDoc ? (
                  <tr>
                    <td colSpan="5" className="table-state-cell">
                      Carregando docentes...
                    </td>
                  </tr>
                ) : erroDoc ? (
                  <tr>
                    <td colSpan="5" className="table-error-cell">
                      {erroDoc}
                    </td>
                  </tr>
                ) : docentes.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="table-state-cell">
                      Nenhum docente encontrado com os filtros aplicados.
                    </td>
                  </tr>
                ) : (
                  docentes.map((d) => {
                    const isChecked = selecionados.has(d.id);
                    return (
                      <tr
                        key={d.id}
                        className={isChecked ? 'row-selected' : ''}
                        data-docente-id={d.id}
                      >
                        <td className="td-checkbox-col">
                          <input
                            type="checkbox"
                            className="check-docente-gestao"
                            checked={isChecked}
                            onChange={() => toggleSelecao(d.id)}
                          />
                        </td>
                        <td>
                          <strong>{d.nome}</strong>
                        </td>
                        <td>
                          <code>{d.siape || '-'}</code>
                        </td>
                        <td>{d.colegiado_nome || 'Sem colegiado vinculado'}</td>
                        <td>
                          <div className="table-actions-cell">
                            <button
                              type="button"
                              className="btn-table-action btn-table-presencas"
                              onClick={() => abrirPresencasDocente(d)}
                              title="Ver todas as presenças do docente"
                            >
                              Presenças
                            </button>
                            <button
                              type="button"
                              className="btn-table-action btn-table-edit"
                              onClick={() => abrirEdicaoDocente(d.id)}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="btn-table-action btn-table-delete"
                              onClick={() => excluirDocente(d)}
                            >
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalPresencasDocAberto && (
        <div
          id="modalPresencasDocente"
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tituloModalPresencasDocente"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalPresencasDocAberto(false);
          }}
        >
          <div className="modal-dialog modal-dialog-large">
            <div className="modal-header">
              <div className="modal-title-with-badge">
                <h3 id="tituloModalPresencasDocente" className="modal-title">
                  Presenças de {dadosPresencasDoc?.docente?.nome || 'Docente'}
                </h3>
                {dadosPresencasDoc?.docente?.siape && (
                  <span className="badge-text">SIAPE: {dadosPresencasDoc.docente.siape}</span>
                )}
              </div>
              <button
                type="button"
                className="btn-close-modal"
                aria-label="Fechar modal"
                onClick={() => setModalPresencasDocAberto(false)}
              >
                &times;
              </button>
            </div>

            <div className="modal-body">
              {(() => {
                const historico = dadosPresencasDoc?.historico_presencas || [];
                const totalPres = historico.filter((p) => p.status === 'PRESENTE').length;
                const totalFaltas = historico.filter((p) => p.status === 'FALTA').length;
                const totalJust = historico.filter((p) => p.status === 'JUSTIFICADA').length;
                const taxa =
                  historico.length > 0
                    ? (((totalPres + totalJust) / historico.length) * 100).toFixed(1)
                    : '0.0';

                return (
                  <>
                    <div className="presencas-meta-banner">
                      <div className="presencas-meta-item">
                        <strong className="presencas-meta-label">Colegiado:</strong>{' '}
                        <span>{dadosPresencasDoc?.docente?.colegiado_nome || 'Sem colegiado vinculado'}</span>
                      </div>
                      <div className="presencas-meta-item">
                        <strong className="presencas-meta-label">Taxa de Assiduidade:</strong>{' '}
                        <span>{carregandoPresencasDoc ? '--%' : `${taxa}%`}</span>
                      </div>
                    </div>

                    {!carregandoPresencasDoc && !erroPresencasDoc && (
                      <div className="presencas-toolbar-resumo">
                        <div className="presencas-stats-badges">
                          <span className="presenca-stat-badge stat-presente">
                            {totalPres} Presença(s)
                          </span>
                          <span className="presenca-stat-badge stat-falta">
                            {totalFaltas} Falta(s)
                          </span>
                          <span className="presenca-stat-badge stat-justificada">
                            {totalJust} Justificada(s)
                          </span>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}

              <div className="table-responsive modal-table-scroll">
                <table className="table-minimal">
                  <thead>
                    <tr>
                      <th>Reunião</th>
                      <th>Data e Horário</th>
                      <th>Tipo</th>
                      <th>Colegiado / Pauta</th>
                      <th className="th-status-col">Situação</th>
                      <th className="th-justificativa-col">Justificativa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {carregandoPresencasDoc ? (
                      <tr>
                        <td colSpan="6" className="table-state-cell">
                          Carregando histórico de presenças...
                        </td>
                      </tr>
                    ) : erroPresencasDoc ? (
                      <tr>
                        <td colSpan="6" className="table-error-cell">
                          {erroPresencasDoc}
                        </td>
                      </tr>
                    ) : !dadosPresencasDoc?.historico_presencas?.length ? (
                      <tr>
                        <td colSpan="6" className="table-state-cell">
                          Nenhum registro de presença encontrado para este docente.
                        </td>
                      </tr>
                    ) : (
                      dadosPresencasDoc.historico_presencas.map((p) => {
                        const horaStr = p.reuniao_horario ? ` às ${formatarHora24(p.reuniao_horario)}` : '';

                        return (
                          <tr key={p.presenca_id}>
                            <td>
                              <strong>Reunião #{p.reuniao_numero || '-'}</strong>
                            </td>
                            <td>
                              {formatarData(p.reuniao_data)}
                              {horaStr}
                            </td>
                            <td>
                              <span
                                className={`badge-text ${
                                  p.reuniao_tipo === 'EXTRAORDINARIA' ? 'badge-risco' : 'badge-presente'
                                }`}
                              >
                                {p.reuniao_tipo}
                              </span>
                            </td>
                            <td>
                              <div>{p.colegiado_nome || '-'}</div>
                              {p.reuniao_pauta && (
                                <small style={{ color: 'var(--text-muted)' }}>{p.reuniao_pauta}</small>
                              )}
                            </td>
                            <td>
                              <select
                                className="select-status-modal"
                                value={p.status}
                                onChange={(e) => alterarStatusPresencaDoc(p.presenca_id, e.target.value)}
                              >
                                <option value="PRESENTE">PRESENTE</option>
                                <option value="FALTA">FALTA</option>
                                <option value="JUSTIFICADA">JUSTIFICADA</option>
                              </select>
                            </td>
                            <td>
                              <input
                                type="text"
                                className="input-justificativa-modal"
                                placeholder="Motivo (ex: Férias, Atestado, Banca)"
                                value={p.justificativa || ''}
                                disabled={p.status !== 'JUSTIFICADA'}
                                onChange={(e) =>
                                  alterarJustificativaPresencaDoc(p.presenca_id, e.target.value)
                                }
                              />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setModalPresencasDocAberto(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={
                  salvandoPresencasDoc ||
                  carregandoPresencasDoc ||
                  !dadosPresencasDoc?.historico_presencas?.length
                }
                onClick={salvarPresencasDocente}
              >
                {salvandoPresencasDoc ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

