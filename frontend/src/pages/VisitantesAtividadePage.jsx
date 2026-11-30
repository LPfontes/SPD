import { useCallback, useEffect, useMemo, useState } from 'react';
import { API_BASE, authFetch, formatarData } from '../services/api.js';

function formatarDataHora(iso) {
  if (!iso) return '-';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return String(iso);
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export default function VisitantesAtividadePage() {
  const [acessos, setAcessos] = useState([]);
  const [justificativas, setJustificativas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('TODOS');
  const [busca, setBusca] = useState('');

  const carregarAtividade = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const res = await authFetch(`${API_BASE}/usuarios/visitantes-atividade`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Falha ao carregar atividade dos visitantes.');
      }
      const data = await res.json();
      setAcessos(data.acessos || []);
      setJustificativas(data.justificativas || []);
    } catch (err) {
      setErro(err.message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarAtividade();
  }, [carregarAtividade]);

  const eventosUnificados = useMemo(() => {
    const listaAcessos = acessos.map((a) => ({
      chave: `login-${a.id}`,
      tipo: 'LOGIN',
      dataEvento: a.data_evento,
      timestamp: a.data_evento ? new Date(a.data_evento).getTime() : 0,
      nome: a.docente_nome || a.usuario_nome || '-',
      email: a.usuario_email || '',
      siape: a.docente_siape || '-',
      colegiado: a.colegiado_nome || '-',
      detalhes: a.descricao || 'Acesso ao sistema (Login)',
      status: 'CONCLUIDO',
    }));

    const listaJust = justificativas.map((j) => {
      const dataRef = j.justificativa_solicitada_em || j.justificativa_validada_em || j.reuniao_data;
      return {
        chave: `just-${j.presenca_id}`,
        tipo: 'JUSTIFICATIVA',
        dataEvento: dataRef,
        timestamp: dataRef ? new Date(dataRef).getTime() : 0,
        nome: j.docente_nome || '-',
        email: j.usuario_email || '',
        siape: j.docente_siape || '-',
        colegiado: j.colegiado_nome || '-',
        detalhes: `Reunião #${j.reuniao_numero || '-'} (${formatarData(j.reuniao_data)}): "${
          j.justificativa_solicitacao || ''
        }"`,
        status: j.justificativa_status || 'PENDENTE',
      };
    });

    const combinados = [...listaAcessos, ...listaJust].sort((a, b) => b.timestamp - a.timestamp);
    const termo = busca.trim().toLowerCase();

    return combinados.filter((ev) => {
      if (filtroTipo !== 'TODOS' && ev.tipo !== filtroTipo) return false;
      if (!termo) return true;
      return (
        ev.nome.toLowerCase().includes(termo) ||
        ev.siape.toLowerCase().includes(termo) ||
        ev.email.toLowerCase().includes(termo) ||
        ev.detalhes.toLowerCase().includes(termo)
      );
    });
  }, [acessos, justificativas, filtroTipo, busca]);

  const totalPendentes = useMemo(
    () => justificativas.filter((j) => j.justificativa_status === 'PENDENTE').length,
    [justificativas]
  );

  return (
    <section
      id="sectionVisitantesAtividade"
      className="view-section active tab-admin-view"
      role="tabpanel"
      aria-labelledby="btnNavAcessosVisitantes"
    >
      <div className="section-title-bar">
        <h3 className="section-heading">Acessos de Visitantes e Justificativas de Faltas</h3>
      </div>

      <section className="stats-grid" style={{ marginBottom: '1.5rem' }}>
        <div className="stat-box">
          <div className="stat-label">Acessos Registrados (Login)</div>
          <div className="stat-value">{acessos.length}</div>
        </div>
        <div className="stat-box">
          <div className="stat-label">Justificativas Enviadas</div>
          <div className="stat-value">{justificativas.length}</div>
        </div>
        <div className={`stat-box${totalPendentes > 0 ? ' stat-risco' : ''}`}>
          <div className="stat-label">Justificativas Pendentes</div>
          <div className="stat-value">{totalPendentes}</div>
        </div>
      </section>

      <div className="filtros-toolbar">
        <div className="filtro-form-group">
          <label className="filtro-field-label" htmlFor="filtroTipoAtividade">
            Tipo de Registro
          </label>
          <select
            id="filtroTipoAtividade"
            className="filtro-field-input"
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
          >
            <option value="TODOS">Todos os registros</option>
            <option value="LOGIN">Acessos ao Sistema (Login)</option>
            <option value="JUSTIFICATIVA">Justificativas de Falta</option>
          </select>
        </div>

        <div className="filtro-form-group" style={{ flex: 1, minWidth: '220px' }}>
          <label className="filtro-field-label" htmlFor="buscaAtividadeVisitante">
            Buscar Docente, SIAPE ou Motivo
          </label>
          <input
            type="text"
            id="buscaAtividadeVisitante"
            className="filtro-field-input"
            placeholder="Digite nome, SIAPE, e-mail ou trecho da justificativa..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <button
          type="button"
          className="btn-primary btn-filtrar-action"
          onClick={carregarAtividade}
          disabled={carregando}
        >
          {carregando ? 'Atualizando...' : 'Atualizar'}
        </button>
      </div>

      <div className="table-responsive">
        <table className="table-minimal">
          <thead>
            <tr>
              <th>Data e Hora</th>
              <th>Docente / Visitante</th>
              <th>SIAPE</th>
              <th>Tipo</th>
              <th>Detalhes</th>
              <th>Situação</th>
            </tr>
          </thead>
          <tbody id="tbodyAtividadeVisitantes">
            {carregando ? (
              <tr>
                <td colSpan="6" className="table-state-cell">
                  Carregando registros de acessos e justificativas...
                </td>
              </tr>
            ) : erro ? (
              <tr>
                <td colSpan="6" className="table-error-cell">
                  {erro}
                </td>
              </tr>
            ) : eventosUnificados.length === 0 ? (
              <tr>
                <td colSpan="6" className="table-state-cell">
                  Nenhum registro encontrado para os filtros selecionados.
                </td>
              </tr>
            ) : (
              eventosUnificados.map((ev) => {
                const tipoBadge =
                  ev.tipo === 'LOGIN' ? (
                    <span className="badge-text badge-presente">ACESSO</span>
                  ) : (
                    <span className="badge-text badge-justificada">JUSTIFICATIVA</span>
                  );

                let statusBadge = <span className="badge-text badge-presente">REGISTRADO</span>;
                if (ev.tipo === 'JUSTIFICATIVA') {
                  if (ev.status === 'PENDENTE') {
                    statusBadge = <span className="badge-text badge-justificada">PENDENTE</span>;
                  } else if (ev.status === 'APROVADA') {
                    statusBadge = <span className="badge-text badge-presente">APROVADA</span>;
                  } else if (ev.status === 'REJEITADA') {
                    statusBadge = <span className="badge-text badge-falta">REJEITADA</span>;
                  }
                }

                return (
                  <tr key={ev.chave}>
                    <td>{formatarDataHora(ev.dataEvento)}</td>
                    <td>
                      <div>
                        <strong>{ev.nome}</strong>
                      </div>
                      {ev.email && (
                        <small style={{ color: 'var(--text-muted)' }}>{ev.email}</small>
                      )}
                    </td>
                    <td>
                      <code>{ev.siape}</code>
                    </td>
                    <td>{tipoBadge}</td>
                    <td>{ev.detalhes}</td>
                    <td>{statusBadge}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
