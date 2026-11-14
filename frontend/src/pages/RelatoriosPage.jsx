import { useCallback, useEffect, useState } from 'react';
import { API_BASE, aplicarMascaraDataValor, authFetch, normalizarDataParaIso } from '../services/api.js';

export default function RelatoriosPage() {
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [indices, setIndices] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregarRelatorios = useCallback(async (filtrar = false) => {
    setCarregando(true);
    setErro('');
    try {
      let url = `${API_BASE}/indices`;
      if (filtrar) {
        const iniIso = normalizarDataParaIso(dataInicio);
        const fimIso = normalizarDataParaIso(dataFim);
        if (iniIso && fimIso) {
          url = `${API_BASE}/indices?data_inicio=${iniIso}&data_fim=${fimIso}`;
        }
      }
      const res = await authFetch(url);
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || 'Falha ao listar dados analíticos');
      }
      const data = await res.json();
      setIndices(data);
    } catch (err) {
      setErro(err.message);
    } finally {
      setCarregando(false);
    }
  }, [dataInicio, dataFim]);

  useEffect(() => {
    carregarRelatorios(false);
  }, []);

  return (
    <section
      id="sectionRelatorios"
      className="view-section active tab-admin-view"
      role="tabpanel"
      aria-labelledby="btnNavRelatorios"
    >
      <div className="section-title-bar">
        <h3 className="section-heading">Relatório Consolidado e Alertas</h3>
      </div>

      <div className="filtros-toolbar">
        <div className="filtro-form-group">
          <label className="filtro-field-label" htmlFor="filtroDataInicio">
            Data Início:
          </label>
          <input
            type="text"
            id="filtroDataInicio"
            className="filtro-field-input"
            placeholder="DD/MM/AAAA"
            maxLength="10"
            value={dataInicio}
            onChange={(e) => setDataInicio(aplicarMascaraDataValor(e.target.value))}
          />
        </div>
        <div className="filtro-form-group">
          <label className="filtro-field-label" htmlFor="filtroDataFim">
            Data Fim:
          </label>
          <input
            type="text"
            id="filtroDataFim"
            className="filtro-field-input"
            placeholder="DD/MM/AAAA"
            maxLength="10"
            value={dataFim}
            onChange={(e) => setDataFim(aplicarMascaraDataValor(e.target.value))}
          />
        </div>
        <button
          id="btnFiltrarRelatorio"
          className="btn-primary btn-filtrar-action"
          type="button"
          onClick={() => carregarRelatorios(true)}
        >
          Filtrar Período
        </button>
      </div>

      <div className="table-responsive">
        <table className="table-minimal">
          <thead>
            <tr>
              <th>Docente</th>
              <th>SIAPE</th>
              <th>Colegiado</th>
              <th>Convocações</th>
              <th>Presenças</th>
              <th>Faltas</th>
              <th>Consecutivas</th>
              <th>Assiduidade</th>
              <th>Situação</th>
            </tr>
          </thead>
          <tbody id="tbodyRelatorioIndices">
            {carregando ? (
              <tr>
                <td colSpan="9" className="table-state-cell">
                  Carregando dados analíticos...
                </td>
              </tr>
            ) : erro ? (
              <tr>
                <td colSpan="9" className="table-error-cell">
                  {erro}
                </td>
              </tr>
            ) : indices.length === 0 ? (
              <tr>
                <td colSpan="9" className="table-state-cell">
                  Nenhum dado analítico encontrado para o período.
                </td>
              </tr>
            ) : (
              indices.map((i, idx) => {
                const taxaVal =
                  i.taxa_presenca !== null && i.taxa_presenca !== undefined
                    ? i.taxa_presenca
                    : i.taxa_assiduidade_geral ?? 0;
                const taxa = `${Number(taxaVal).toFixed(1)}%`;

                const isRisco = Boolean(
                  i['alerta-punicao'] ||
                    i.alerta_punicao ||
                    i.em_situacao_risco ||
                    i.em_risco ||
                    Number(i.faltas_consecutivas_atuais || i.faltas_consecutivas || 0) >= 2 ||
                    i.atingiu_tres_faltas_historico
                );

                let badgeAlerta = <span className="badge-text badge-presente">Regular</span>;
                if (isRisco) {
                  badgeAlerta = (
                    <span className="badge-text badge-risco badge-alerta-punicao">Alerta Punição</span>
                  );
                } else if (Number(i.total_faltas) >= 1) {
                  badgeAlerta = <span className="badge-text badge-justificada">Atenção</span>;
                }

                const totalConvocacoes =
                  i.total_convocacoes ?? i.total_reunioes_convocadas ?? i.total_reunioes ?? 0;

                return (
                  <tr key={i.docente_id || idx}>
                    <td>
                      <strong>{i.docente_nome || i.nome}</strong>
                    </td>
                    <td>{i.docente_siape || i.siape || '-'}</td>
                    <td>{i.colegiado_nome || '-'}</td>
                    <td>{totalConvocacoes}</td>
                    <td>
                      <strong>{i.total_presencas || 0}</strong>
                    </td>
                    <td>{i.total_faltas || 0}</td>
                    <td
                      className={
                        Number(i.faltas_consecutivas) >= 2 ? 'td-critica-risco' : 'td-consecutivas'
                      }
                    >
                      {i.faltas_consecutivas || 0}
                    </td>
                    <td>
                      <strong>{taxa}</strong>
                    </td>
                    <td>{badgeAlerta}</td>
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

