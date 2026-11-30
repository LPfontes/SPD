import { useEffect, useRef, useState } from 'react';
import { API_BASE, authFetch, formatarData, formatarHora24 } from '../services/api.js';

export default function ModalPresencasReuniao({ reuniaoId, onClose, onSaved }) {
  const [reuniao, setReuniao] = useState(null);
  const [lista, setLista] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!reuniaoId) return;
    let cancelled = false;

    async function carregar() {
      setCarregando(true);
      try {
        const res = await authFetch(`${API_BASE}/reunioes/${reuniaoId}`);
        if (!res.ok) throw new Error('Não foi possível obter dados da reunião.');
        const data = await res.json();
        if (cancelled) return;
        setReuniao(data);

        let todosDocentesColegiado = [];
        if (data.colegiado_id) {
          const docRes = await authFetch(`${API_BASE}/docentes?colegiado_id=${data.colegiado_id}`);
          if (docRes.ok) todosDocentesColegiado = await docRes.json();
        }
        if (cancelled) return;

        const presencasMap = new Map();
        (data.presencas || []).forEach((p) => {
          presencasMap.set(p.docente_id, p);
        });

        const unificada = [];
        const idsProcessados = new Set();

        todosDocentesColegiado.forEach((doc) => {
          idsProcessados.add(doc.id);
          const reg = presencasMap.get(doc.id);
          unificada.push({
            docente_id: doc.id,
            nome: doc.nome,
            siape: doc.siape,
            status: reg ? reg.status : 'FALTA',
            justificativa: reg ? reg.justificativa || '' : '',
          });
        });

        (data.presencas || []).forEach((p) => {
          if (!idsProcessados.has(p.docente_id)) {
            unificada.push({
              docente_id: p.docente_id,
              nome: p.docente_nome,
              siape: p.siape,
              status: p.status,
              justificativa: p.justificativa || '',
            });
          }
        });

        unificada.sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));
        setLista(unificada);
      } catch (err) {
        alert(`Erro ao abrir lista de presenças: ${err.message}`);
        onCloseRef.current?.();
      } finally {
        if (!cancelled) setCarregando(false);
      }
    }

    carregar();
    return () => {
      cancelled = true;
    };
  }, [reuniaoId]);

  useEffect(() => {
    if (!reuniaoId) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') onCloseRef.current?.();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [reuniaoId]);

  if (!reuniaoId) return null;

  function alterarStatus(docenteId, novoStatus) {
    setLista((prev) =>
      prev.map((item) =>
        item.docente_id === docenteId
          ? {
              ...item,
              status: novoStatus,
              justificativa: novoStatus === 'JUSTIFICADA' ? item.justificativa : '',
            }
          : item
      )
    );
  }

  function alterarJustificativa(docenteId, valor) {
    setLista((prev) =>
      prev.map((item) =>
        item.docente_id === docenteId ? { ...item, justificativa: valor } : item
      )
    );
  }

  function removerDocenteDaLista(docenteId) {
    setLista((prev) => prev.filter((item) => item.docente_id !== docenteId));
  }

  function marcarTodos(status) {
    setLista((prev) =>
      prev.map((item) => ({
        ...item,
        status,
        justificativa: status === 'JUSTIFICADA' ? item.justificativa : '',
      }))
    );
  }

  async function salvar() {
    setSalvando(true);
    try {
      const payload = {
        presencas: lista.map((item) => ({
          docente_id: item.docente_id,
          status: item.status,
          justificativa: item.justificativa ? item.justificativa.trim() : null,
        })),
      };

      const res = await authFetch(`${API_BASE}/reunioes/${reuniaoId}/presencas`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Falha ao atualizar presenças da reunião.');
      }

      alert('Lista de presença atualizada com sucesso!');
      if (onSaved) await onSaved();
      onClose();
    } catch (err) {
      alert(`Erro ao salvar presenças: ${err.message}`);
    } finally {
      setSalvando(false);
    }
  }

  const totalPresentes = lista.filter((p) => p.status === 'PRESENTE').length;
  const totalFaltas = lista.filter((p) => p.status === 'FALTA').length;
  const totalJustificadas = lista.filter((p) => p.status === 'JUSTIFICADA').length;
  const tipoFmt = reuniao?.tipo === 'EXTRAORDINARIA' ? 'Extraordinária' : 'Ordinária';
  const horaStr = reuniao?.horario ? ` às ${formatarHora24(reuniao.horario)}` : '';

  return (
    <div
      id="modalPresencasReuniao"
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tituloModalPresencasReuniao"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog modal-dialog-large">
        <div className="modal-header">
          <div className="modal-title-with-badge">
            <h3 id="tituloModalPresencasReuniao" className="modal-title">
              Lista de Presenças da Reunião
            </h3>
            <span id="badgeModalPresencasReuniaoInfo" className="badge-text">
              {reuniao ? `Reunião #${reuniao.numero} (${tipoFmt})` : 'Carregando...'}
            </span>
          </div>
          <button
            type="button"
            className="btn-close-modal"
            id="btnFecharModalPresencas"
            aria-label="Fechar modal"
            onClick={onClose}
          >
            &times;
          </button>
        </div>

        <div className="modal-body">
          <div className="presencas-meta-banner">
            <div className="presencas-meta-item">
              <strong className="presencas-meta-label">Colegiado:</strong>{' '}
              <span id="modalPresencasColegiadoNome">{reuniao?.colegiado_nome || '-'}</span>
            </div>
            <div className="presencas-meta-item">
              <strong className="presencas-meta-label">Data e Horário:</strong>{' '}
              <span id="modalPresencasDataHora">
                {reuniao ? `${formatarData(reuniao.data)}${horaStr}` : '-'}
              </span>
            </div>
            <div className="presencas-meta-item">
              <strong className="presencas-meta-label">Status Atual:</strong>{' '}
              <span
                id="modalPresencasStatusAtual"
                className={`badge-text ${
                  reuniao?.status === 'CONCLUIDA'
                    ? 'badge-presente'
                    : reuniao?.status === 'CANCELADA'
                    ? 'badge-falta'
                    : 'badge-justificada'
                }`}
              >
                {reuniao?.status || 'AGENDADA'}
              </span>
            </div>
          </div>

          <div className="presencas-toolbar-resumo">
            <div className="presencas-stats-badges">
              <span id="contadorModalPresentes" className="presenca-stat-badge stat-presente">
                {totalPresentes} Presente{totalPresentes === 1 ? '' : 's'}
              </span>
              <span id="contadorModalFaltas" className="presenca-stat-badge stat-falta">
                {totalFaltas} Falta{totalFaltas === 1 ? '' : 's'}
              </span>
              <span id="contadorModalJustificadas" className="presenca-stat-badge stat-justificada">
                {totalJustificadas} Justificada{totalJustificadas === 1 ? '' : 's'}
              </span>
            </div>
            <div className="presencas-lote-actions">
              <button
                type="button"
                className="btn-secondary btn-xs"
                id="btnMarcarTodosPresentesModal"
                onClick={() => marcarTodos('PRESENTE')}
              >
                Marcar Todos Presentes
              </button>
              <button
                type="button"
                className="btn-secondary btn-xs"
                id="btnMarcarTodosFaltaModal"
                onClick={() => marcarTodos('FALTA')}
              >
                Marcar Todos Falta
              </button>
            </div>
          </div>

          <div className="table-responsive modal-table-scroll">
            <table className="table-minimal">
              <thead>
                <tr>
                  <th className="th-servidor-docente">Docente / Membro</th>
                  <th className="th-siape-num">SIAPE</th>
                  <th className="th-status-col">Presença</th>
                  <th className="th-justificativa-col">Justificativa</th>
                  <th className="th-acoes-col">Ação</th>
                </tr>
              </thead>
              <tbody id="tbodyModalPresencas">
                {carregando ? (
                  <tr>
                    <td colSpan="5" className="table-state-cell">
                      Carregando lista de chamada...
                    </td>
                  </tr>
                ) : lista.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="table-state-cell">
                      Nenhum docente vinculado a este colegiado.
                    </td>
                  </tr>
                ) : (
                  lista.map((doc) => (
                    <tr key={doc.docente_id} data-docente-id={doc.docente_id}>
                      <td>
                        <strong>{doc.nome || '-'}</strong>
                      </td>
                      <td>
                        <code>{doc.siape || '-'}</code>
                      </td>
                      <td>
                        <select
                          className="select-status-modal"
                          value={doc.status}
                          onChange={(e) => alterarStatus(doc.docente_id, e.target.value)}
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
                          value={doc.justificativa || ''}
                          disabled={doc.status !== 'JUSTIFICADA'}
                          onChange={(e) => alterarJustificativa(doc.docente_id, e.target.value)}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className="btn-excluir-docente-ocr"
                          title="Remover docente da lista de presença"
                          onClick={() => removerDocenteDaLista(doc.docente_id)}
                        >
                          Remover
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn-secondary"
            id="btnCancelarPresencasReuniao"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn-primary"
            id="btnSalvarPresencasReuniao"
            disabled={salvando || carregando}
            onClick={salvar}
          >
            {salvando ? 'Gravando alterações...' : 'Salvar Alterações de Presença'}
          </button>
        </div>
      </div>
    </div>
  );
}

