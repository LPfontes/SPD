import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  API_BASE,
  aplicarMascaraDataValor,
  aplicarMascaraHora24,
  authFetch,
  formatarData,
  formatarDataParaBr,
  formatarHora24,
  normalizarDataParaIso,
} from '../services/api.js';
import ModalPresencasReuniao from '../components/ModalPresencasReuniao.jsx';

const MESES_NOMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export default function AgendaPage({ onLancarPresencasReuniao, onDataChanged }) {
  const hojeInicial = useMemo(() => new Date(), []);
  const [mes, setMes] = useState(hojeInicial.getMonth());
  const [ano, setAno] = useState(hojeInicial.getFullYear());
  const [colegiadoFiltro, setColegiadoFiltro] = useState('');
  const [colegiados, setColegiados] = useState([]);
  const [reunioes, setReunioes] = useState([]);

  // Modal 1: Nova Reunião
  const [modalNovaAberto, setModalNovaAberto] = useState(false);
  const [novaColId, setNovaColId] = useState('');
  const [novaNumero, setNovaNumero] = useState('');
  const [novaTipo, setNovaTipo] = useState('ORDINARIA');
  const [novaData, setNovaData] = useState('');
  const [novaHorario, setNovaHorario] = useState('14:00');
  const [novaLocalLink, setNovaLocalLink] = useState('');
  const [novaPauta, setNovaPauta] = useState('');
  const [salvandoNova, setSalvandoNova] = useState(false);

  // Modal 2: Detalhes da Reunião
  const [reuniaoDetalhes, setReuniaoDetalhes] = useState(null);

  // Modal 3: Editar Reunião
  const [modalEditarAberto, setModalEditarAberto] = useState(false);
  const [editId, setEditId] = useState('');
  const [editColId, setEditColId] = useState('');
  const [editNumero, setEditNumero] = useState('');
  const [editTipo, setEditTipo] = useState('ORDINARIA');
  const [editStatus, setEditStatus] = useState('AGENDADA');
  const [editData, setEditData] = useState('');
  const [editHorario, setEditHorario] = useState('');
  const [editLocalLink, setEditLocalLink] = useState('');
  const [editPauta, setEditPauta] = useState('');
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  // Modal 4: Presenças (para reuniões já concluídas)
  const [reuniaoIdPresencas, setReuniaoIdPresencas] = useState(null);

  const carregarColegiados = useCallback(async () => {
    try {
      const res = await authFetch(`${API_BASE}/colegiados`);
      if (res.ok) setColegiados(await res.json());
    } catch (err) {
      console.warn('Erro ao carregar colegiados na agenda:', err.message);
    }
  }, []);

  const carregarReunioes = useCallback(async () => {
    try {
      const url = colegiadoFiltro
        ? `${API_BASE}/reunioes?colegiado_id=${colegiadoFiltro}`
        : `${API_BASE}/reunioes`;
      const res = await authFetch(url);
      if (res.ok) setReunioes(await res.json());
    } catch (err) {
      console.error('Erro ao carregar reuniões da agenda:', err);
    }
  }, [colegiadoFiltro]);

  useEffect(() => {
    carregarColegiados();
  }, [carregarColegiados]);

  useEffect(() => {
    carregarReunioes();
  }, [carregarReunioes]);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key !== 'Escape') return;
      if (modalEditarAberto) setModalEditarAberto(false);
      else if (reuniaoDetalhes) setReuniaoDetalhes(null);
      else if (modalNovaAberto) setModalNovaAberto(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalEditarAberto, reuniaoDetalhes, modalNovaAberto]);

  function mudarMes(delta) {
    setMes((prevMes) => {
      let m = prevMes + delta;
      if (m < 0) {
        setAno((a) => a - 1);
        return 11;
      }
      if (m > 11) {
        setAno((a) => a + 1);
        return 0;
      }
      return m;
    });
  }

  function irParaHoje() {
    const h = new Date();
    setMes(h.getMonth());
    setAno(h.getFullYear());
  }

  function abrirModalNova(dataIso = '') {
    setNovaColId(colegiadoFiltro || '');
    setNovaNumero('');
    setNovaTipo('ORDINARIA');
    setNovaData(dataIso ? formatarDataParaBr(dataIso) : '');
    setNovaHorario('14:00');
    setNovaLocalLink('');
    setNovaPauta('');
    setModalNovaAberto(true);
  }

  async function salvarNovaReuniao(e) {
    e.preventDefault();
    const dataIso = normalizarDataParaIso(novaData);
    if (!novaColId || !novaNumero.trim() || !dataIso) {
      alert('Preencha Colegiado, Número e Data da reunião (DD/MM/AAAA).');
      return;
    }

    setSalvandoNova(true);
    try {
      const res = await authFetch(`${API_BASE}/reunioes`, {
        method: 'POST',
        body: JSON.stringify({
          colegiado_id: Number(novaColId),
          numero: novaNumero.trim(),
          tipo: novaTipo,
          data: dataIso,
          horario: novaHorario.trim() || null,
          local_link: novaLocalLink.trim() || null,
          pauta: novaPauta.trim() || null,
          status: 'AGENDADA',
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Erro ao agendar reunião.');
      }

      setModalNovaAberto(false);
      await carregarReunioes();
      if (onDataChanged) onDataChanged();
      alert('Reunião agendada com sucesso!');
    } catch (err) {
      alert(`Erro: ${err.message}`);
    } finally {
      setSalvandoNova(false);
    }
  }

  async function abrirDetalhes(reuniaoId) {
    try {
      const res = await authFetch(`${API_BASE}/reunioes/${reuniaoId}`);
      if (!res.ok) throw new Error('Falha ao carregar detalhes da reunião.');
      setReuniaoDetalhes(await res.json());
    } catch (err) {
      alert(`Erro: ${err.message}`);
    }
  }

  function abrirEdicao(reuniao) {
    setReuniaoDetalhes(null);
    setEditId(String(reuniao.id));
    setEditColId(String(reuniao.colegiado_id || ''));
    setEditNumero(String(reuniao.numero || ''));
    setEditTipo(reuniao.tipo || 'ORDINARIA');
    setEditStatus(reuniao.status || 'AGENDADA');
    setEditData(formatarDataParaBr(reuniao.data));
    setEditHorario(reuniao.horario ? formatarHora24(reuniao.horario) : '');
    setEditLocalLink(reuniao.local_link || '');
    setEditPauta(reuniao.pauta || '');
    setModalEditarAberto(true);
  }

  async function salvarEdicaoReuniao(e) {
    e.preventDefault();
    const dataIso = normalizarDataParaIso(editData);
    if (!editId || !editColId || !editNumero.trim() || !dataIso) {
      alert('Preencha Colegiado, Número e Data da reunião (DD/MM/AAAA).');
      return;
    }

    setSalvandoEdicao(true);
    try {
      const res = await authFetch(`${API_BASE}/reunioes/${editId}`, {
        method: 'PUT',
        body: JSON.stringify({
          colegiado_id: Number(editColId),
          numero: editNumero.trim(),
          tipo: editTipo,
          status: editStatus,
          data: dataIso,
          horario: editHorario.trim() || null,
          local_link: editLocalLink.trim() || null,
          pauta: editPauta.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Erro ao atualizar reunião.');
      }

      setModalEditarAberto(false);
      await carregarReunioes();
      if (onDataChanged) onDataChanged();
      alert('Reunião atualizada com sucesso!');
    } catch (err) {
      alert(`Erro: ${err.message}`);
    } finally {
      setSalvandoEdicao(false);
    }
  }

  async function excluirReuniao(reuniao) {
    if (!window.confirm(`Deseja realmente excluir a Reunião #${reuniao.numero}?`)) return;
    try {
      const res = await authFetch(`${API_BASE}/reunioes/${reuniao.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Erro ao excluir reunião.');
      }
      setReuniaoDetalhes(null);
      await carregarReunioes();
      if (onDataChanged) onDataChanged();
      alert('Reunião removida com sucesso!');
    } catch (err) {
      alert(`Erro: ${err.message}`);
    }
  }

  function handleLancarPresencas(reuniao) {
    setReuniaoDetalhes(null);
    if (reuniao.status === 'CONCLUIDA') {
      setReuniaoIdPresencas(reuniao.id);
    } else if (onLancarPresencasReuniao) {
      onLancarPresencasReuniao(reuniao);
    }
  }

  const reunioesPorData = useMemo(() => {
    const map = new Map();
    reunioes.forEach((r) => {
      const iso = normalizarDataParaIso(r.data);
      if (!iso) return;
      if (!map.has(iso)) map.set(iso, []);
      map.get(iso).push(r);
    });
    return map;
  }, [reunioes]);

  const celulasCalendario = useMemo(() => {
    const primeiroDiaSemana = new Date(ano, mes, 1).getDay();
    const totalDiasMes = new Date(ano, mes + 1, 0).getDate();
    const totalDiasMesAnterior = new Date(ano, mes, 0).getDate();
    const hoje = new Date();
    const cells = [];

    for (let i = primeiroDiaSemana - 1; i >= 0; i--) {
      const d = totalDiasMesAnterior - i;
      const mAnt = mes === 0 ? 11 : mes - 1;
      const aAnt = mes === 0 ? ano - 1 : ano;
      const iso = `${aAnt}-${String(mAnt + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dia: d, iso, outroMes: true, isHoje: false });
    }

    for (let d = 1; d <= totalDiasMes; d++) {
      const iso = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isHoje =
        ano === hoje.getFullYear() && mes === hoje.getMonth() && d === hoje.getDate();
      cells.push({ dia: d, iso, outroMes: false, isHoje });
    }

    const totalRenderizadas = cells.length;
    const restante = totalRenderizadas % 7 === 0 ? 0 : 7 - (totalRenderizadas % 7);
    for (let d = 1; d <= restante; d++) {
      const mProx = mes === 11 ? 0 : mes + 1;
      const aProx = mes === 11 ? ano + 1 : ano;
      const iso = `${aProx}-${String(mProx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dia: d, iso, outroMes: true, isHoje: false });
    }

    return cells;
  }, [ano, mes]);

  return (
    <section
      id="sectionAgenda"
      className="view-section active tab-admin-view"
      role="tabpanel"
      aria-labelledby="btnNavAgenda"
    >
      <div className="agenda-toolbar">
        <div className="agenda-nav-group">
          <button
            id="btnAgendaMesAnterior"
            className="btn-secondary btn-agenda-nav"
            type="button"
            aria-label="Mês Anterior"
            onClick={() => mudarMes(-1)}
          >
            &lt;
          </button>
          <button
            id="btnAgendaHoje"
            className="btn-secondary btn-agenda-hoje"
            type="button"
            onClick={irParaHoje}
          >
            Hoje
          </button>
          <button
            id="btnAgendaMesProximo"
            className="btn-secondary btn-agenda-nav"
            type="button"
            aria-label="Próximo Mês"
            onClick={() => mudarMes(1)}
          >
            &gt;
          </button>
          <h3 id="agendaTituloMesAno" className="agenda-mes-ano">
            {MESES_NOMES[mes]} {ano}
          </h3>
        </div>

        <div className="agenda-actions-group">
          <div className="agenda-filtro-group">
            <select
              id="agendaFiltroColegiado"
              className="filtro-field-input select-agenda-filtro"
              aria-label="Filtrar agenda por colegiado"
              value={colegiadoFiltro}
              onChange={(e) => setColegiadoFiltro(e.target.value)}
            >
              <option value="">Todos os Colegiados</option>
              {colegiados.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.nome}
                </option>
              ))}
            </select>
          </div>
          <button
            id="btnAgendaNovaReuniao"
            className="btn-primary btn-nova-reuniao-agenda"
            type="button"
            onClick={() => abrirModalNova('')}
          >
            + Nova Reunião
          </button>
        </div>
      </div>

      <div className="calendar-wrapper">
        <div className="calendar-weekdays-header">
          <div className="calendar-weekday">Dom</div>
          <div className="calendar-weekday">Seg</div>
          <div className="calendar-weekday">Ter</div>
          <div className="calendar-weekday">Qua</div>
          <div className="calendar-weekday">Qui</div>
          <div className="calendar-weekday">Sex</div>
          <div className="calendar-weekday">Sáb</div>
        </div>
        <div id="gridDiasCalendario" className="calendar-grid">
          {celulasCalendario.map((cell) => {
            const listaDia = reunioesPorData.get(cell.iso) || [];
            return (
              <div
                key={cell.iso}
                className={`calendar-day-cell${cell.outroMes ? ' day-outside' : ''}${
                  cell.isHoje ? ' day-today' : ''
                }`}
                onClick={() => abrirModalNova(cell.iso)}
              >
                <div className="calendar-day-header">
                  <span className="calendar-day-number">{cell.dia}</span>
                </div>
                <div className="calendar-day-events">
                  {listaDia.map((r) => {
                    const statusClass =
                      r.status === 'CONCLUIDA'
                        ? 'status-concluida'
                        : r.status === 'CANCELADA'
                        ? 'status-cancelada'
                        : 'status-agendada';
                    const horaStr = r.horario ? formatarHora24(r.horario) : '';
                    return (
                      <button
                        type="button"
                        key={r.id}
                        className={`calendar-meeting-pill ${statusClass}`}
                        title={`Reunião #${r.numero} - ${r.colegiado_nome || ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          abrirDetalhes(r.id);
                        }}
                      >
                        {horaStr && <span className="pill-time">{horaStr}</span>}#{r.numero} (
                        {r.tipo === 'EXTRAORDINARIA' ? 'Ext' : 'Ord'})
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="agenda-legend">
        <span className="legend-item">
          <span className="legend-dot dot-agendada"></span> Agendada
        </span>
        <span className="legend-item">
          <span className="legend-dot dot-concluida"></span> Concluída
        </span>
        <span className="legend-item">
          <span className="legend-dot dot-cancelada"></span> Cancelada
        </span>
      </div>

      {/* Modal 1: Nova Reunião */}
      {modalNovaAberto && (
        <div
          id="modalNovaReuniao"
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tituloModalNovaReuniao"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalNovaAberto(false);
          }}
        >
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 id="tituloModalNovaReuniao" className="modal-title">
                Agendar Nova Reunião
              </h3>
              <button
                type="button"
                className="btn-close-modal"
                id="btnFecharModalNovaReuniao"
                aria-label="Fechar modal"
                onClick={() => setModalNovaAberto(false)}
              >
                &times;
              </button>
            </div>
            <form id="formNovaReuniao" onSubmit={salvarNovaReuniao}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="filtro-field-label" htmlFor="modalNovaReuniaoColegiado">
                    Colegiado *
                  </label>
                  <select
                    id="modalNovaReuniaoColegiado"
                    className="filtro-field-input"
                    required
                    value={novaColId}
                    onChange={(e) => setNovaColId(e.target.value)}
                  >
                    <option value="">Selecione um colegiado...</option>
                    {colegiados.map((col) => (
                      <option key={col.id} value={col.id}>
                        {col.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-row-2col">
                  <div className="form-group">
                    <label className="filtro-field-label" htmlFor="modalNovaReuniaoNumero">
                      Nº da Reunião *
                    </label>
                    <input
                      type="text"
                      id="modalNovaReuniaoNumero"
                      className="filtro-field-input"
                      placeholder="Ex: 35ª"
                      required
                      value={novaNumero}
                      onChange={(e) => setNovaNumero(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="filtro-field-label" htmlFor="modalNovaReuniaoTipo">
                      Tipo *
                    </label>
                    <select
                      id="modalNovaReuniaoTipo"
                      className="filtro-field-input"
                      value={novaTipo}
                      onChange={(e) => setNovaTipo(e.target.value)}
                    >
                      <option value="ORDINARIA">Ordinária</option>
                      <option value="EXTRAORDINARIA">Extraordinária</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="filtro-field-label" htmlFor="modalNovaReuniaoData">
                      Data (DD/MM/AAAA) *
                    </label>
                    <input
                      type="text"
                      id="modalNovaReuniaoData"
                      className="filtro-field-input"
                      placeholder="DD/MM/AAAA"
                      maxLength="10"
                      required
                      value={novaData}
                      onChange={(e) => setNovaData(aplicarMascaraDataValor(e.target.value))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="filtro-field-label" htmlFor="modalNovaReuniaoHorario">
                      Horário (24h)
                    </label>
                    <input
                      type="text"
                      id="modalNovaReuniaoHorario"
                      className="filtro-field-input"
                      placeholder="HH:MM (ex: 14:00)"
                      inputMode="numeric"
                      maxLength="5"
                      pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                      value={novaHorario}
                      onChange={(e) => setNovaHorario(aplicarMascaraHora24(e.target.value))}
                      onBlur={(e) => setNovaHorario(formatarHora24(e.target.value))}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="filtro-field-label" htmlFor="modalNovaReuniaoLocalLink">
                    Local ou Link
                  </label>
                  <input
                    type="text"
                    id="modalNovaReuniaoLocalLink"
                    className="filtro-field-input"
                    placeholder="Ex: Sala 104 ou Google Meet"
                    value={novaLocalLink}
                    onChange={(e) => setNovaLocalLink(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="filtro-field-label" htmlFor="modalNovaReuniaoPauta">
                    Pauta / Assuntos
                  </label>
                  <textarea
                    id="modalNovaReuniaoPauta"
                    className="filtro-field-input modal-textarea"
                    rows="3"
                    placeholder="Descreva os principais pontos de pauta da reunião..."
                    value={novaPauta}
                    onChange={(e) => setNovaPauta(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  id="btnCancelarNovaReuniao"
                  onClick={() => setModalNovaAberto(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  id="btnSalvarNovaReuniao"
                  disabled={salvandoNova}
                >
                  {salvandoNova ? 'Agendando...' : 'Agendar Reunião'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Detalhes da Reunião */}
      {reuniaoDetalhes && (
        <div
          id="modalDetalhesReuniao"
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detalheReuniaoTitulo"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReuniaoDetalhes(null);
          }}
        >
          <div className="modal-dialog">
            <div className="modal-header">
              <div className="modal-title-with-badge">
                <h3 id="detalheReuniaoTitulo" className="modal-title">
                  Reunião #{reuniaoDetalhes.numero}
                </h3>
                <span
                  id="detalheReuniaoStatusBadge"
                  className={`badge-text ${
                    reuniaoDetalhes.status === 'CONCLUIDA'
                      ? 'badge-presente'
                      : reuniaoDetalhes.status === 'CANCELADA'
                      ? 'badge-falta'
                      : 'badge-justificada'
                  }`}
                >
                  {reuniaoDetalhes.status}
                </span>
              </div>
              <button
                type="button"
                className="btn-close-modal"
                id="btnFecharModalDetalhes"
                aria-label="Fechar modal"
                onClick={() => setReuniaoDetalhes(null)}
              >
                &times;
              </button>
            </div>
            <div className="modal-body">
              <div className="detalhes-info-grid">
                <div className="detalhe-item">
                  <span className="detalhe-label">Colegiado</span>
                  <span id="detalheReuniaoColegiado" className="detalhe-valor">
                    {reuniaoDetalhes.colegiado_nome || '-'}
                  </span>
                </div>
                <div className="detalhe-item">
                  <span className="detalhe-label">Data e Horário</span>
                  <span id="detalheReuniaoDataHora" className="detalhe-valor">
                    {formatarData(reuniaoDetalhes.data)}
                    {reuniaoDetalhes.horario
                      ? ` às ${formatarHora24(reuniaoDetalhes.horario)}`
                      : ''}
                  </span>
                </div>
                <div className="detalhe-item">
                  <span className="detalhe-label">Tipo</span>
                  <span id="detalheReuniaoTipo" className="detalhe-valor">
                    {reuniaoDetalhes.tipo === 'EXTRAORDINARIA' ? 'Extraordinária' : 'Ordinária'}
                  </span>
                </div>
                <div className="detalhe-item">
                  <span className="detalhe-label">Local / Link</span>
                  <span id="detalheReuniaoLocalLink" className="detalhe-valor">
                    {reuniaoDetalhes.local_link || '-'}
                  </span>
                </div>
              </div>
              <div className="detalhe-bloco">
                <span className="detalhe-label">Pauta</span>
                <p id="detalheReuniaoPauta" className="modal-pauta-box">
                  {reuniaoDetalhes.pauta || 'Nenhuma pauta registrada.'}
                </p>
              </div>
            </div>
            <div className="modal-footer modal-footer-space-between">
              <button
                type="button"
                className="btn-danger"
                id="btnExcluirReuniaoDetalhes"
                onClick={() => excluirReuniao(reuniaoDetalhes)}
              >
                Excluir Reunião
              </button>
              <div className="modal-footer-right">
                <button
                  type="button"
                  className="btn-secondary"
                  id="btnEditarReuniaoDetalhes"
                  onClick={() => abrirEdicao(reuniaoDetalhes)}
                >
                  Editar Dados
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  id="btnLancarPresencasDetalhes"
                  onClick={() => handleLancarPresencas(reuniaoDetalhes)}
                >
                  {reuniaoDetalhes.status === 'CONCLUIDA'
                    ? 'Ver / Editar Presenças'
                    : 'Lançar Presenças'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Editar Reunião */}
      {modalEditarAberto && (
        <div
          id="modalEditarReuniao"
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tituloModalEditarReuniao"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalEditarAberto(false);
          }}
        >
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 id="tituloModalEditarReuniao" className="modal-title">
                Editar Dados da Reunião
              </h3>
              <button
                type="button"
                className="btn-close-modal"
                id="btnFecharModalEditarReuniao"
                aria-label="Fechar modal"
                onClick={() => setModalEditarAberto(false)}
              >
                &times;
              </button>
            </div>
            <form id="formEditarReuniao" onSubmit={salvarEdicaoReuniao}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="filtro-field-label" htmlFor="modalEditarReuniaoColegiado">
                    Colegiado *
                  </label>
                  <select
                    id="modalEditarReuniaoColegiado"
                    className="filtro-field-input"
                    required
                    value={editColId}
                    onChange={(e) => setEditColId(e.target.value)}
                  >
                    <option value="">Selecione um colegiado...</option>
                    {colegiados.map((col) => (
                      <option key={col.id} value={col.id}>
                        {col.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-row-2col">
                  <div className="form-group">
                    <label className="filtro-field-label" htmlFor="modalEditarReuniaoNumero">
                      Nº da Reunião *
                    </label>
                    <input
                      type="text"
                      id="modalEditarReuniaoNumero"
                      className="filtro-field-input"
                      required
                      value={editNumero}
                      onChange={(e) => setEditNumero(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="filtro-field-label" htmlFor="modalEditarReuniaoTipo">
                      Tipo *
                    </label>
                    <select
                      id="modalEditarReuniaoTipo"
                      className="filtro-field-input"
                      value={editTipo}
                      onChange={(e) => setEditTipo(e.target.value)}
                    >
                      <option value="ORDINARIA">Ordinária</option>
                      <option value="EXTRAORDINARIA">Extraordinária</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="filtro-field-label" htmlFor="modalEditarReuniaoStatus">
                      Status
                    </label>
                    <select
                      id="modalEditarReuniaoStatus"
                      className="filtro-field-input"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                    >
                      <option value="AGENDADA">Agendada</option>
                      <option value="CONCLUIDA">Concluída</option>
                      <option value="CANCELADA">Cancelada</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="filtro-field-label" htmlFor="modalEditarReuniaoData">
                      Data (DD/MM/AAAA) *
                    </label>
                    <input
                      type="text"
                      id="modalEditarReuniaoData"
                      className="filtro-field-input"
                      placeholder="DD/MM/AAAA"
                      maxLength="10"
                      required
                      value={editData}
                      onChange={(e) => setEditData(aplicarMascaraDataValor(e.target.value))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="filtro-field-label" htmlFor="modalEditarReuniaoHorario">
                      Horário (24h)
                    </label>
                    <input
                      type="text"
                      id="modalEditarReuniaoHorario"
                      className="filtro-field-input"
                      placeholder="HH:MM (ex: 14:00)"
                      inputMode="numeric"
                      maxLength="5"
                      pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                      value={editHorario}
                      onChange={(e) => setEditHorario(aplicarMascaraHora24(e.target.value))}
                      onBlur={(e) => setEditHorario(formatarHora24(e.target.value))}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="filtro-field-label" htmlFor="modalEditarReuniaoLocalLink">
                    Local ou Link
                  </label>
                  <input
                    type="text"
                    id="modalEditarReuniaoLocalLink"
                    className="filtro-field-input"
                    value={editLocalLink}
                    onChange={(e) => setEditLocalLink(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="filtro-field-label" htmlFor="modalEditarReuniaoPauta">
                    Pauta / Assuntos
                  </label>
                  <textarea
                    id="modalEditarReuniaoPauta"
                    className="filtro-field-input modal-textarea"
                    rows="3"
                    value={editPauta}
                    onChange={(e) => setEditPauta(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  id="btnCancelarEditarReuniao"
                  onClick={() => setModalEditarAberto(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  id="btnSalvarEditarReuniao"
                  disabled={salvandoEdicao}
                >
                  {salvandoEdicao ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ModalPresencasReuniao
        reuniaoId={reuniaoIdPresencas}
        onClose={() => setReuniaoIdPresencas(null)}
        onSaved={async () => {
          await carregarReunioes();
          if (onDataChanged) onDataChanged();
        }}
      />
    </section>
  );
}

