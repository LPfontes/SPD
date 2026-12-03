import { useCallback, useEffect, useState } from 'react';
import { API_BASE, aplicarMascaraDataValor, authFetch, normalizarDataParaIso } from '../services/api.js';
import { baixarCsvRelatorio, baixarPdfRelatorio } from '../services/relatorioExport.js';

export default function RelatoriosPage() {
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [colegiadoFiltro, setColegiadoFiltro] = useState('');
  const [colegiados, setColegiados] = useState([]);
  const [indices, setIndices] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregarColegiados = useCallback(async () => {
    try {
      const res = await authFetch(`${API_BASE}/colegiados`);
      if (res.ok) setColegiados(await res.json());
    } catch (err) {
      console.warn('Erro ao carregar colegiados no relatório:', err.message);
    }
  }, []);

  const carregarRelatorios = useCallback(
    async (filtrar = false, colOverride = undefined) => {
      setCarregando(true);
      setErro('');
      try {
        const params = new URLSearchParams();
        const colId = colOverride !== undefined ? colOverride : colegiadoFiltro;
        if (colId) {
          params.append('colegiado_id', colId);
        }
        if (filtrar) {
          const iniIso = normalizarDataParaIso(dataInicio);
          const fimIso = normalizarDataParaIso(dataFim);
          if (iniIso && fimIso) {
            params.append('data_inicio', iniIso);
            params.append('data_fim', fimIso);
          }
        }
        const qs = params.toString();
        const url = `${API_BASE}/indices${qs ? `?${qs}` : ''}`;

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
    },
    [dataInicio, dataFim, colegiadoFiltro]
  );

  useEffect(() => {
    carregarColegiados();
    carregarRelatorios(false);
  }, []);

  const colegiadoSelecionadoNome =
    colegiados.find((c) => String(c.id) === String(colegiadoFiltro))?.nome || '';

  function handleBaixarCsv() {
    if (indices.length === 0) return;
    baixarCsvRelatorio(indices, {
      dataInicio,
      dataFim,
      colegiadoNome: colegiadoSelecionadoNome,
    });
  }

  function handleBaixarPdf() {
    if (indices.length === 0) return;
    baixarPdfRelatorio(indices, {
      dataInicio,
      dataFim,
      colegiadoNome: colegiadoSelecionadoNome,
    });
  }

  return (
    <section
      id="sectionRelatorios"
      className="view-section active tab-admin-view"
      role="tabpanel"
      aria-labelledby="btnNavRelatorios"
    >
      <div className="section-title-bar relatorios-title-bar">
        <h3 className="section-heading">Relatório Consolidado e Alertas</h3>
        <div className="relatorios-export-actions">
          <button
            id="btnBaixarRelatorioCsv"
            className="btn-secondary btn-exportar-relatorio"
            type="button"
            disabled={carregando || indices.length === 0}
            onClick={handleBaixarCsv}
            title="Baixar relatório atual em planilha CSV (compatível com Excel)"
          >
            Baixar CSV (Excel)
          </button>
          <button
            id="btnBaixarRelatorioPdf"
            className="btn-primary btn-exportar-relatorio"
            type="button"
            disabled={carregando || indices.length === 0}
            onClick={handleBaixarPdf}
            title="Gerar versão formatada para salvar em PDF ou imprimir"
          >
            Baixar PDF / Imprimir
          </button>
        </div>
      </div>

      <div className="filtros-toolbar">
        <div className="filtro-form-group">
          <label className="filtro-field-label" htmlFor="filtroColegiadoRelatorio">
            Colegiado:
          </label>
          <select
            id="filtroColegiadoRelatorio"
            className="filtro-field-input"
            value={colegiadoFiltro}
            onChange={(e) => {
              const novoCol = e.target.value;
              setColegiadoFiltro(novoCol);
              carregarRelatorios(Boolean(dataInicio && dataFim), novoCol);
            }}
          >
            <option value="">Todos os Colegiados</option>
            {colegiados.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </div>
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

