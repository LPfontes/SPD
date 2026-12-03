import { useCallback, useEffect, useState } from 'react';
import { API_BASE, authFetch, formatarData, formatarHora24 } from '../services/api.js';
import {
  baixarCsvRelatorioIndividual,
  baixarPdfRelatorioIndividual,
} from '../services/relatorioExport.js';

export default function VisitanteMinhasFaltasPage() {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const [modalAberto, setModalAberto] = useState(false);
  const [presencaIdSel, setPresencaIdSel] = useState(null);
  const [reuniaoNumSel, setReuniaoNumSel] = useState('-');
  const [textoJustificativa, setTextoJustificativa] = useState('');
  const [enviando, setEnviando] = useState(false);

  const carregarMinhasFaltas = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const res = await authFetch(`${API_BASE}/indices/me`);
      if (!res.ok) throw new Error('Falha ao carregar seus índices de frequência');
      const data = await res.json();
      setDados(data);
    } catch (err) {
      setErro(err.message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarMinhasFaltas();
  }, [carregarMinhasFaltas]);

  useEffect(() => {
    if (!modalAberto) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') fecharModalJustificar();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalAberto]);

  function abrirModalJustificar(presenca) {
    setPresencaIdSel(presenca.presenca_id);
    setReuniaoNumSel(presenca.reuniao_numero || '-');
    setTextoJustificativa(presenca.justificativa_solicitacao || '');
    setModalAberto(true);
  }

  function fecharModalJustificar() {
    setModalAberto(false);
    setPresencaIdSel(null);
    setTextoJustificativa('');
  }

  async function enviarJustificativa(e) {
    e.preventDefault();
    const justificativa = textoJustificativa.trim();
    if (!presencaIdSel || !justificativa) {
      alert('Informe o motivo da justificativa.');
      return;
    }

    setEnviando(true);
    try {
      const res = await authFetch(`${API_BASE}/indices/me/presencas/${presencaIdSel}/justificar`, {
        method: 'POST',
        body: JSON.stringify({ justificativa }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Falha ao enviar justificativa.');

      alert('Justificativa enviada para validação do administrador.');
      fecharModalJustificar();
      await carregarMinhasFaltas();
    } catch (err) {
      alert(`Erro: ${err.message}`);
    } finally {
      setEnviando(false);
    }
  }

  const historico = dados?.historico_presencas || [];
  const emRisco = (dados?.faltas_consecutivas_atuais || 0) >= 2;

  return (
    <section
      id="sectionMinhaFrequencia"
      className="view-section active tab-visitante-view"
      role="tabpanel"
      aria-labelledby="btnNavMinhaFrequencia"
    >
      <div className="section-title-bar relatorios-title-bar">
        <h3 className="section-heading">Meu Índice de Assiduidade e Faltas</h3>
        <div className="relatorios-export-actions">
          <button
            id="btnBaixarMeuRelatorioCsv"
            className="btn-secondary btn-exportar-relatorio"
            type="button"
            disabled={carregando || !dados}
            onClick={() => baixarCsvRelatorioIndividual(dados)}
          >
            Baixar CSV
          </button>
          <button
            id="btnBaixarMeuRelatorioPdf"
            className="btn-primary btn-exportar-relatorio"
            type="button"
            disabled={carregando || !dados}
            onClick={() => baixarPdfRelatorioIndividual(dados)}
          >
            Baixar PDF / Imprimir
          </button>
        </div>
      </div>

      <section className="stats-grid" style={{ marginBottom: '2rem' }}>
        <div className="stat-box stat-sucesso">
          <div className="stat-label">Minhas Presenças</div>
          <div id="statMinhasPresencas" className="stat-value">
            {dados ? dados.total_presencas || 0 : '--'}
          </div>
        </div>
        <div className="stat-box">
          <div className="stat-label">Minhas Faltas</div>
          <div id="statMinhasFaltas" className="stat-value">
            {dados ? dados.total_faltas || 0 : '--'}
          </div>
        </div>
        <div className="stat-box stat-risco">
          <div className="stat-label">Faltas Consecutivas</div>
          <div id="statMinhasFaltasConsecutivas" className="stat-value">
            {dados ? dados.faltas_consecutivas_atuais || 0 : '--'}
          </div>
        </div>
        <div className="stat-box">
          <div className="stat-label">Taxa de Assiduidade</div>
          <div id="statMinhaTaxa" className="stat-value">
            {dados ? `${parseFloat(dados.taxa_assiduidade_geral || 0).toFixed(1)}%` : '--%'}
          </div>
        </div>
      </section>

      {emRisco && (
        <div
          id="alertaPessoalRisco"
          className="alert-box-warning"
          style={{
            marginBottom: '1.5rem',
            background: '#fff7ed',
            borderLeft: '4px solid var(--accent-amber)',
            padding: '1rem',
            borderRadius: 'var(--radius-sm)',
          }}
        >
          <strong style={{ color: '#c2410c' }}>Atenção:</strong> Você atingiu 2 faltas consecutivas. Pelo
          regimento da UFPB, nova ausência injustificada na próxima sessão poderá acarretar em punição.
        </div>
      )}

      <h4 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem' }}>
        Histórico Individual por Reunião
      </h4>

      <div className="table-responsive">
        <table className="table-minimal">
          <thead>
            <tr>
              <th>Reunião</th>
              <th>Data e Horário</th>
              <th>Tipo</th>
              <th>Pauta</th>
              <th>Minha Situação</th>
              <th>Justificativa Registrada</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody id="tbodyMinhasPresencas">
            {carregando ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}>
                  Carregando suas presenças e faltas...
                </td>
              </tr>
            ) : erro ? (
              <tr>
                <td colSpan="7" style={{ color: 'var(--accent-amber)', textAlign: 'center', padding: '1.5rem' }}>
                  {erro}
                </td>
              </tr>
            ) : historico.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}>
                  Nenhum registro de reunião ou presença associado ao seu perfil.
                </td>
              </tr>
            ) : (
              historico.map((p) => {
                let badgeStatus = <span className="badge-text badge-presente">PRESENTE</span>;
                if (p.status === 'FALTA') {
                  badgeStatus = <span className="badge-text badge-falta">FALTA NÃO JUSTIFICADA</span>;
                } else if (p.status === 'JUSTIFICADA') {
                  badgeStatus = <span className="badge-text badge-justificada">FALTA JUSTIFICADA</span>;
                }

                let justificativaEl = <em>{p.justificativa || '-'}</em>;
                if (p.status === 'FALTA' && p.justificativa_status === 'PENDENTE') {
                  justificativaEl = (
                    <em>
                      <span className="badge-text badge-justificada">AGUARDANDO VALIDAÇÃO</span>{' '}
                      {p.justificativa_solicitacao || ''}
                    </em>
                  );
                } else if (p.status === 'FALTA' && p.justificativa_status === 'REJEITADA') {
                  justificativaEl = (
                    <em>
                      <span className="badge-text badge-falta">REJEITADA</span>{' '}
                      {p.justificativa_solicitacao || ''}
                    </em>
                  );
                }

                return (
                  <tr key={p.presenca_id}>
                    <td>
                      <strong>Reunião #{p.reuniao_numero || '-'}</strong>
                    </td>
                    <td>
                      {formatarData(p.reuniao_data)} às{' '}
                      {p.reuniao_horario ? formatarHora24(p.reuniao_horario) : '-'}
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
                    <td>{p.reuniao_pauta || 'Pauta regular'}</td>
                    <td>{badgeStatus}</td>
                    <td>{justificativaEl}</td>
                    <td>
                      {p.status === 'FALTA' ? (
                        <button
                          type="button"
                          className="btn-table-action btn-table-edit"
                          onClick={() => abrirModalJustificar(p)}
                        >
                          {p.justificativa_status === 'PENDENTE' ? 'Alterar Justificativa' : 'Justificar Falta'}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {modalAberto && (
        <div
          id="modalJustificarFalta"
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tituloModalJustificarFalta"
          onClick={(e) => {
            if (e.target === e.currentTarget) fecharModalJustificar();
          }}
        >
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 id="tituloModalJustificarFalta" className="modal-title">
                Justificar Falta
              </h3>
              <button
                type="button"
                id="btnFecharModalJustificarFalta"
                className="btn-close-modal"
                aria-label="Fechar modal"
                onClick={fecharModalJustificar}
              >
                &times;
              </button>
            </div>
            <form id="formJustificarFalta" onSubmit={enviarJustificativa}>
              <div className="modal-body">
                <p id="textoReuniaoJustificar" className="modal-subtitle-info" style={{ marginBottom: '0.75rem' }}>
                  Reunião #{reuniaoNumSel}: informe o motivo para análise do administrador.
                </p>
                <div className="filtro-form-group">
                  <label className="filtro-field-label" htmlFor="inputTextoJustificativa">
                    Motivo / Justificativa *
                  </label>
                  <textarea
                    id="inputTextoJustificativa"
                    className="filtro-field-input"
                    rows="4"
                    placeholder="Descreva o motivo da ausência (ex: atestado médico, participação em banca, afastamento...)"
                    required
                    value={textoJustificativa}
                    onChange={(e) => setTextoJustificativa(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  id="btnCancelarJustificarFalta"
                  onClick={fecharModalJustificar}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  id="btnEnviarJustificativa"
                  disabled={enviando}
                >
                  {enviando ? 'Enviando...' : 'Enviar para Validação'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

