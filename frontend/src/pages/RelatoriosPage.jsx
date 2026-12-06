import { useCallback, useEffect, useRef, useState } from 'react';
import {
  API_BASE,
  aplicarMascaraDataValor,
  authFetch,
  formatarData,
  formatarDataParaBr,
  normalizarDataParaIso,
} from '../services/api.js';
import {
  baixarCsvOcorrenciasConsecutivas,
  baixarCsvRelatorio,
  baixarPdfOcorrenciasConsecutivas,
  baixarPdfRelatorio,
} from '../services/relatorioExport.js';

export default function RelatoriosPage() {
  const [subAba, setSubAba] = useState('consolidado');
  const pickerDataInicioRef = useRef(null);
  const pickerDataFimRef = useRef(null);
  const pickerOcDataInicioRef = useRef(null);
  const pickerOcDataFimRef = useRef(null);

  function valorParaDatePicker(valorBr) {
    const iso = normalizarDataParaIso(valorBr);
    return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : '';
  }

  function abrirSeletorData(ref) {
    const el = ref?.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // Fallback para navegadores sem suporte a showPicker
      }
    }
    el.focus();
    el.click();
  }

  const iconeCalendario = (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );

  // Filtros e dados da sub-aba 1: Relatório Consolidado
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [colegiadoFiltro, setColegiadoFiltro] = useState('');
  const [colegiados, setColegiados] = useState([]);
  const [indices, setIndices] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  // Filtros e dados da sub-aba 2: Ocorrências de Faltas Consecutivas
  const [ocDataInicio, setOcDataInicio] = useState('');
  const [ocDataFim, setOcDataFim] = useState('');
  const [ocColegiadoFiltro, setOcColegiadoFiltro] = useState('');
  const [ocMinConsecutivas, setOcMinConsecutivas] = useState('2');
  const [ocorrencias, setOcorrencias] = useState([]);
  const [resumoOcorrencias, setResumoOcorrencias] = useState({
    total_ocorrencias: 0,
    docentes_afetados: 0,
    total_infracoes: 0,
    total_risco: 0,
    em_andamento: 0,
  });
  const [carregandoOc, setCarregandoOc] = useState(false);
  const [erroOc, setErroOc] = useState('');
  const [ocCarregadoUmaVez, setOcCarregadoUmaVez] = useState(false);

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

  const carregarOcorrencias = useCallback(
    async ({
      inicio = ocDataInicio,
      fim = ocDataFim,
      colId = ocColegiadoFiltro,
      minimo = ocMinConsecutivas,
    } = {}) => {
      setCarregandoOc(true);
      setErroOc('');
      try {
        const params = new URLSearchParams();
        if (colId) params.append('colegiado_id', colId);
        const iniIso = normalizarDataParaIso(inicio);
        const fimIso = normalizarDataParaIso(fim);
        if (iniIso) params.append('data_inicio', iniIso);
        if (fimIso) params.append('data_fim', fimIso);
        if (minimo) params.append('min_consecutivas', minimo);

        const qs = params.toString();
        const res = await authFetch(
          `${API_BASE}/relatorios/faltas-consecutivas${qs ? `?${qs}` : ''}`
        );
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.error || 'Falha ao consultar ocorrências de faltas consecutivas.');
        }
        const data = await res.json();
        setOcorrencias(Array.isArray(data.ocorrencias) ? data.ocorrencias : []);
        setResumoOcorrencias(
          data.resumo || {
            total_ocorrencias: 0,
            docentes_afetados: 0,
            total_infracoes: 0,
            total_risco: 0,
            em_andamento: 0,
          }
        );
        setOcCarregadoUmaVez(true);
      } catch (err) {
        setErroOc(err.message);
      } finally {
        setCarregandoOc(false);
      }
    },
    [ocDataInicio, ocDataFim, ocColegiadoFiltro, ocMinConsecutivas]
  );

  useEffect(() => {
    carregarColegiados();
    carregarRelatorios(false);
  }, []);

  useEffect(() => {
    if (subAba === 'ocorrencias' && !ocCarregadoUmaVez) {
      carregarOcorrencias();
    }
  }, [subAba, ocCarregadoUmaVez, carregarOcorrencias]);

  const colegiadoSelecionadoNome =
    colegiados.find((c) => String(c.id) === String(colegiadoFiltro))?.nome || '';

  const ocColegiadoSelecionadoNome =
    colegiados.find((c) => String(c.id) === String(ocColegiadoFiltro))?.nome || '';

  function handleBaixarCsv() {
    if (subAba === 'ocorrencias') {
      if (ocorrencias.length === 0) return;
      baixarCsvOcorrenciasConsecutivas(ocorrencias, {
        dataInicio: ocDataInicio,
        dataFim: ocDataFim,
        colegiadoNome: ocColegiadoSelecionadoNome,
      });
      return;
    }
    if (indices.length === 0) return;
    baixarCsvRelatorio(indices, {
      dataInicio,
      dataFim,
      colegiadoNome: colegiadoSelecionadoNome,
    });
  }

  function handleBaixarPdf() {
    if (subAba === 'ocorrencias') {
      if (ocorrencias.length === 0) return;
      baixarPdfOcorrenciasConsecutivas(ocorrencias, {
        dataInicio: ocDataInicio,
        dataFim: ocDataFim,
        colegiadoNome: ocColegiadoSelecionadoNome,
        minConsecutivas: ocMinConsecutivas,
      });
      return;
    }
    if (indices.length === 0) return;
    baixarPdfRelatorio(indices, {
      dataInicio,
      dataFim,
      colegiadoNome: colegiadoSelecionadoNome,
    });
  }

  function limparFiltrosOcorrencias() {
    setOcColegiadoFiltro('');
    setOcDataInicio('');
    setOcDataFim('');
    setOcMinConsecutivas('2');
    carregarOcorrencias({ inicio: '', fim: '', colId: '', minimo: '2' });
  }

  const exportarDesabilitado =
    subAba === 'ocorrencias'
      ? carregandoOc || ocorrencias.length === 0
      : carregando || indices.length === 0;

  return (
    <section
      id="sectionRelatorios"
      className="view-section active tab-admin-view"
      role="tabpanel"
      aria-labelledby="btnNavRelatorios"
    >
      <div className="section-title-bar relatorios-title-bar">
        <h3 className="section-heading">
          {subAba === 'ocorrencias'
            ? 'Ocorrências de Faltas Consecutivas por Período'
            : 'Relatório Consolidado e Alertas'}
        </h3>
        <div className="relatorios-export-actions">
          <button
            id="btnBaixarRelatorioCsv"
            className="btn-secondary btn-exportar-relatorio"
            type="button"
            disabled={exportarDesabilitado}
            onClick={handleBaixarCsv}
            title="Baixar relatório atual em planilha CSV (compatível com Excel)"
          >
            Baixar CSV (Excel)
          </button>
          <button
            id="btnBaixarRelatorioPdf"
            className="btn-primary btn-exportar-relatorio"
            type="button"
            disabled={exportarDesabilitado}
            onClick={handleBaixarPdf}
            title="Gerar versão formatada para salvar em PDF ou imprimir"
          >
            Baixar PDF / Imprimir
          </button>
        </div>
      </div>

      {/* Sub-abas do módulo de Relatórios */}
      <div className="relatorios-subtabs" role="tablist" aria-label="Visões do Relatório">
        <button
          id="btnSubTabConsolidado"
          type="button"
          role="tab"
          aria-selected={subAba === 'consolidado'}
          className={`relatorio-subtab-btn${subAba === 'consolidado' ? ' active' : ''}`}
          onClick={() => setSubAba('consolidado')}
        >
          Relatório Consolidado
        </button>
        <button
          id="btnSubTabOcorrenciasConsecutivas"
          type="button"
          role="tab"
          aria-selected={subAba === 'ocorrencias'}
          className={`relatorio-subtab-btn${subAba === 'ocorrencias' ? ' active' : ''}`}
          onClick={() => setSubAba('ocorrencias')}
        >
          Ocorrências de Faltas Consecutivas
        </button>
      </div>

      {subAba === 'consolidado' ? (
        <>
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
              <div className="date-input-with-picker">
                <input
                  type="text"
                  id="filtroDataInicio"
                  className="filtro-field-input"
                  placeholder="DD/MM/AAAA"
                  maxLength="10"
                  value={dataInicio}
                  onChange={(e) => setDataInicio(aplicarMascaraDataValor(e.target.value))}
                />
                <input
                  ref={pickerDataInicioRef}
                  type="date"
                  className="date-picker-native-hidden"
                  tabIndex={-1}
                  aria-hidden="true"
                  value={valorParaDatePicker(dataInicio)}
                  onChange={(e) =>
                    setDataInicio(e.target.value ? formatarDataParaBr(e.target.value) : '')
                  }
                />
                <button
                  type="button"
                  id="btnPickerFiltroDataInicio"
                  className="btn-date-picker-trigger"
                  title="Selecionar data no calendário"
                  aria-label="Selecionar Data Início no calendário"
                  onClick={() => abrirSeletorData(pickerDataInicioRef)}
                >
                  {iconeCalendario}
                </button>
              </div>
            </div>
            <div className="filtro-form-group">
              <label className="filtro-field-label" htmlFor="filtroDataFim">
                Data Fim:
              </label>
              <div className="date-input-with-picker">
                <input
                  type="text"
                  id="filtroDataFim"
                  className="filtro-field-input"
                  placeholder="DD/MM/AAAA"
                  maxLength="10"
                  value={dataFim}
                  onChange={(e) => setDataFim(aplicarMascaraDataValor(e.target.value))}
                />
                <input
                  ref={pickerDataFimRef}
                  type="date"
                  className="date-picker-native-hidden"
                  tabIndex={-1}
                  aria-hidden="true"
                  value={valorParaDatePicker(dataFim)}
                  onChange={(e) =>
                    setDataFim(e.target.value ? formatarDataParaBr(e.target.value) : '')
                  }
                />
                <button
                  type="button"
                  id="btnPickerFiltroDataFim"
                  className="btn-date-picker-trigger"
                  title="Selecionar data no calendário"
                  aria-label="Selecionar Data Fim no calendário"
                  onClick={() => abrirSeletorData(pickerDataFimRef)}
                >
                  {iconeCalendario}
                </button>
              </div>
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
                        <span className="badge-text badge-risco badge-alerta-punicao">
                          Alerta Punição
                        </span>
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
                            Number(i.faltas_consecutivas) >= 2
                              ? 'td-critica-risco'
                              : 'td-consecutivas'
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
        </>
      ) : (
        <div id="painelOcorrenciasConsecutivas">
          <div className="ocorrencias-resumo-grid">
            <div className="stat-box">
              <div className="stat-label">Ocorrências no Período</div>
              <div id="statTotalOcorrencias" className="stat-value">
                {resumoOcorrencias.total_ocorrencias}
              </div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Docentes Afetados</div>
              <div id="statDocentesOcorrencias" className="stat-value">
                {resumoOcorrencias.docentes_afetados}
              </div>
            </div>
            <div className="stat-box stat-risco">
              <div className="stat-label">Infrações (3+ Faltas)</div>
              <div id="statInfracoesOcorrencias" className="stat-value">
                {resumoOcorrencias.total_infracoes}
              </div>
            </div>
            <div className="stat-box stat-risco">
              <div className="stat-label">Sequências Em Andamento</div>
              <div id="statEmAndamentoOcorrencias" className="stat-value">
                {resumoOcorrencias.em_andamento}
              </div>
            </div>
          </div>

          <div className="filtros-toolbar">
            <div className="filtro-form-group">
              <label className="filtro-field-label" htmlFor="filtroOcorrenciaColegiado">
                Colegiado:
              </label>
              <select
                id="filtroOcorrenciaColegiado"
                className="filtro-field-input"
                value={ocColegiadoFiltro}
                onChange={(e) => {
                  const novoCol = e.target.value;
                  setOcColegiadoFiltro(novoCol);
                  carregarOcorrencias({ colId: novoCol });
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
              <label className="filtro-field-label" htmlFor="filtroOcorrenciaDataInicio">
                Data Início:
              </label>
              <div className="date-input-with-picker">
                <input
                  type="text"
                  id="filtroOcorrenciaDataInicio"
                  className="filtro-field-input"
                  placeholder="DD/MM/AAAA"
                  maxLength="10"
                  value={ocDataInicio}
                  onChange={(e) => setOcDataInicio(aplicarMascaraDataValor(e.target.value))}
                />
                <input
                  ref={pickerOcDataInicioRef}
                  type="date"
                  className="date-picker-native-hidden"
                  tabIndex={-1}
                  aria-hidden="true"
                  value={valorParaDatePicker(ocDataInicio)}
                  onChange={(e) =>
                    setOcDataInicio(e.target.value ? formatarDataParaBr(e.target.value) : '')
                  }
                />
                <button
                  type="button"
                  id="btnPickerOcorrenciaDataInicio"
                  className="btn-date-picker-trigger"
                  title="Selecionar data no calendário"
                  aria-label="Selecionar Data Início no calendário"
                  onClick={() => abrirSeletorData(pickerOcDataInicioRef)}
                >
                  {iconeCalendario}
                </button>
              </div>
            </div>
            <div className="filtro-form-group">
              <label className="filtro-field-label" htmlFor="filtroOcorrenciaDataFim">
                Data Fim:
              </label>
              <div className="date-input-with-picker">
                <input
                  type="text"
                  id="filtroOcorrenciaDataFim"
                  className="filtro-field-input"
                  placeholder="DD/MM/AAAA"
                  maxLength="10"
                  value={ocDataFim}
                  onChange={(e) => setOcDataFim(aplicarMascaraDataValor(e.target.value))}
                />
                <input
                  ref={pickerOcDataFimRef}
                  type="date"
                  className="date-picker-native-hidden"
                  tabIndex={-1}
                  aria-hidden="true"
                  value={valorParaDatePicker(ocDataFim)}
                  onChange={(e) =>
                    setOcDataFim(e.target.value ? formatarDataParaBr(e.target.value) : '')
                  }
                />
                <button
                  type="button"
                  id="btnPickerOcorrenciaDataFim"
                  className="btn-date-picker-trigger"
                  title="Selecionar data no calendário"
                  aria-label="Selecionar Data Fim no calendário"
                  onClick={() => abrirSeletorData(pickerOcDataFimRef)}
                >
                  {iconeCalendario}
                </button>
              </div>
            </div>
            <div className="filtro-form-group">
              <label className="filtro-field-label" htmlFor="filtroOcorrenciaMinimo">
                Mínimo de Faltas:
              </label>
              <select
                id="filtroOcorrenciaMinimo"
                className="filtro-field-input"
                value={ocMinConsecutivas}
                onChange={(e) => {
                  const novoMin = e.target.value;
                  setOcMinConsecutivas(novoMin);
                  carregarOcorrencias({ minimo: novoMin });
                }}
              >
                <option value="2">2 ou mais (Risco e Infração)</option>
                <option value="3">3 ou mais (Apenas Infrações)</option>
              </select>
            </div>
            <button
              id="btnFiltrarOcorrencias"
              className="btn-primary btn-filtrar-action"
              type="button"
              onClick={() => carregarOcorrencias()}
            >
              Filtrar Período
            </button>
            <button
              id="btnLimparOcorrencias"
              className="btn-secondary btn-filtrar-action"
              type="button"
              onClick={limparFiltrosOcorrencias}
            >
              Limpar
            </button>
          </div>

          <div className="table-responsive">
            <table className="table-minimal">
              <thead>
                <tr>
                  <th>Docente</th>
                  <th>SIAPE</th>
                  <th>Colegiado</th>
                  <th>Período da Sequência</th>
                  <th>Reuniões com Falta</th>
                  <th>Faltas Seguidas</th>
                  <th>Status</th>
                  <th>Classificação</th>
                </tr>
              </thead>
              <tbody id="tbodyOcorrenciasConsecutivas">
                {carregandoOc ? (
                  <tr>
                    <td colSpan="8" className="table-state-cell">
                      Buscando ocorrências de faltas consecutivas...
                    </td>
                  </tr>
                ) : erroOc ? (
                  <tr>
                    <td colSpan="8" className="table-error-cell">
                      {erroOc}
                    </td>
                  </tr>
                ) : ocorrencias.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="table-state-cell">
                      Nenhuma ocorrência de faltas consecutivas encontrada para os filtros selecionados.
                    </td>
                  </tr>
                ) : (
                  ocorrencias.map((o) => {
                    const isInfracao = o.gravidade === 'INFRACAO';
                    return (
                      <tr key={o.id}>
                        <td>
                          <strong>{o.docente_nome}</strong>
                        </td>
                        <td>
                          <code>{o.docente_siape || '-'}</code>
                        </td>
                        <td>{o.colegiado_nome || '-'}</td>
                        <td>
                          <strong>
                            {formatarData(o.data_inicio)} a {formatarData(o.data_fim)}
                          </strong>
                        </td>
                        <td>
                          <div className="ocorrencias-reunioes-list">
                            {(o.reunioes || []).map((r) => (
                              <span key={r.reuniao_id} className="badge-reuniao-seq">
                                #{r.numero} ({formatarData(r.data)})
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="td-critica-risco">{o.quantidade_faltas}</td>
                        <td>
                          {o.em_andamento ? (
                            <span className="badge-text badge-risco">Em andamento</span>
                          ) : (
                            <>
                              <span className="badge-text badge-presente">Encerrada</span>
                              {o.reuniao_encerramento && (
                                <span className="ocorrencia-meta-sub">
                                  {o.reuniao_encerramento.motivo === 'JUSTIFICADA'
                                    ? 'Justificada'
                                    : 'Presença'}{' '}
                                  na #{o.reuniao_encerramento.numero} (
                                  {formatarData(o.reuniao_encerramento.data)})
                                </span>
                              )}
                            </>
                          )}
                        </td>
                        <td>
                          {isInfracao ? (
                            <span className="badge-text badge-falta">Infração (3+)</span>
                          ) : (
                            <span className="badge-text badge-justificada">Alerta Risco (2)</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
