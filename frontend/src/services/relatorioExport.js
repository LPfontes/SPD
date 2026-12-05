import { formatarData, formatarHora24 } from './api.js';

function escaparCelulaCsv(valor) {
  const texto = String(valor ?? '');
  if (/[;"\r\n]/.test(texto)) {
    return `"${texto.replace(/"/g, '""')}"`;
  }
  return texto;
}

function escaparHtml(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

export function obterDadosLinhaRelatorio(i) {
  const taxaVal =
    i.taxa_presenca !== null && i.taxa_presenca !== undefined
      ? i.taxa_presenca
      : i.taxa_assiduidade_geral ?? 0;
  const taxaNum = Number(taxaVal) || 0;
  const taxa = `${taxaNum.toFixed(1)}%`;

  const faltasConsecutivas = Number(
    i.faltas_consecutivas_atuais ?? i.faltas_consecutivas ?? 0
  );
  const totalFaltas = Number(i.total_faltas || 0);
  const totalPresencas = Number(i.total_presencas || 0);
  const totalJustificadas = Number(i.total_justificadas || 0);
  const totalConvocacoes = Number(
    i.total_convocacoes ?? i.total_reunioes_convocadas ?? i.total_reunioes ?? 0
  );

  const isRisco = Boolean(
    i['alerta-punicao'] ||
      i.alerta_punicao ||
      i.em_situacao_risco ||
      i.em_risco ||
      faltasConsecutivas >= 2 ||
      i.atingiu_tres_faltas_historico
  );

  let situacao = 'Regular';
  if (isRisco) {
    situacao = 'Alerta Punição';
  } else if (totalFaltas >= 1) {
    situacao = 'Atenção';
  }

  return {
    docente: i.docente_nome || i.nome || '-',
    siape: i.docente_siape || i.siape || '-',
    colegiado: i.colegiado_nome || '-',
    convocacoes: totalConvocacoes,
    presencas: totalPresencas,
    faltas: totalFaltas,
    justificadas: totalJustificadas,
    consecutivas: faltasConsecutivas,
    taxaNum,
    assiduidade: taxa,
    situacao,
    isRisco,
  };
}

export function montarNomeArquivoRelatorio(prefixo, extensao, { dataInicio = '', dataFim = '' } = {}) {
  const hoje = new Date();
  const dataHoje = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(
    hoje.getDate()
  ).padStart(2, '0')}`;

  const iniLimpo = String(dataInicio || '').trim().replace(/\//g, '-');
  const fimLimpo = String(dataFim || '').trim().replace(/\//g, '-');

  if (iniLimpo && fimLimpo) {
    return `${prefixo}_${iniLimpo}_a_${fimLimpo}.${extensao}`;
  }
  return `${prefixo}_${dataHoje}.${extensao}`;
}

export function gerarCsvRelatorio(indices) {
  const cabecalho = [
    'Docente',
    'SIAPE',
    'Colegiado',
    'Convocações',
    'Presenças',
    'Faltas',
    'Justificadas',
    'Faltas Consecutivas',
    'Assiduidade (%)',
    'Situação',
  ];

  const linhas = (indices || []).map((item) => {
    const row = obterDadosLinhaRelatorio(item);
    return [
      row.docente,
      row.siape,
      row.colegiado,
      row.convocacoes,
      row.presencas,
      row.faltas,
      row.justificadas,
      row.consecutivas,
      row.assiduidade,
      row.situacao,
    ]
      .map(escaparCelulaCsv)
      .join(';');
  });

  return `\uFEFF${[cabecalho.map(escaparCelulaCsv).join(';'), ...linhas].join('\r\n')}`;
}

function dispararDownloadBlob(conteudo, tipoMime, nomeArquivo) {
  const blob = new Blob([conteudo], { type: tipoMime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function imprimirHtmlViaIframe(html) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const limpar = () => {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  };

  setTimeout(() => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } finally {
      setTimeout(limpar, 1500);
    }
  }, 200);
}

export function baixarCsvRelatorio(indices, filtros = {}) {
  const csv = gerarCsvRelatorio(indices);
  const nomeArquivo = montarNomeArquivoRelatorio('relatorio_assiduidade_spd', 'csv', filtros);
  dispararDownloadBlob(csv, 'text/csv;charset=utf-8;', nomeArquivo);
}

export function gerarHtmlImpressaoRelatorio(indices, { dataInicio = '', dataFim = '', colegiadoNome = '' } = {}) {
  const linhas = (indices || []).map(obterDadosLinhaRelatorio);
  const totalDocentes = linhas.length;
  const totalAlerta = linhas.filter((l) => l.isRisco).length;
  const mediaAssiduidade =
    totalDocentes > 0
      ? (linhas.reduce((acc, l) => acc + l.taxaNum, 0) / totalDocentes).toFixed(1)
      : '0.0';

  const agora = new Date().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const periodoTexto =
    dataInicio && dataFim ? `${dataInicio} a ${dataFim}` : 'Todo o período registrado';
  const colegiadoTexto = colegiadoNome || 'Todos os Colegiados';

  const linhasHtml = linhas
    .map(
      (r) => `
      <tr>
        <td><strong>${escaparHtml(r.docente)}</strong></td>
        <td>${escaparHtml(r.siape)}</td>
        <td>${escaparHtml(r.colegiado)}</td>
        <td class="num">${r.convocacoes}</td>
        <td class="num"><strong>${r.presencas}</strong></td>
        <td class="num">${r.faltas}</td>
        <td class="num">${r.justificadas}</td>
        <td class="num ${r.consecutivas >= 2 ? 'risco' : ''}">${r.consecutivas}</td>
        <td class="num"><strong>${escaparHtml(r.assiduidade)}</strong></td>
        <td><span class="badge ${r.isRisco ? 'badge-risco' : r.faltas >= 1 ? 'badge-atencao' : 'badge-ok'}">${escaparHtml(r.situacao)}</span></td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Relatório Consolidado de Assiduidade — SPD / UFPB</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 0; font-size: 11px; }
    .header { border-bottom: 2px solid #284977; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
    .header h1 { margin: 0 0 4px 0; font-size: 16px; color: #284977; }
    .header p { margin: 0; color: #475569; font-size: 11px; }
    .meta { text-align: right; font-size: 10px; color: #475569; }
    .resumo { display: flex; gap: 12px; margin-bottom: 14px; }
    .card { flex: 1; border: 1px solid #cbd5e1; border-radius: 4px; padding: 8px 10px; background: #f8fafc; }
    .card-label { font-size: 9px; text-transform: uppercase; color: #475569; font-weight: bold; }
    .card-val { font-size: 15px; font-weight: bold; color: #0f172a; margin-top: 2px; }
    .card-alerta .card-val { color: #c2410c; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 7px; text-align: left; }
    th { background: #284977; color: #ffffff; font-size: 10px; text-transform: uppercase; }
    tr:nth-child(even) { background: #f8fafc; }
    .num { text-align: center; }
    .risco { color: #c2410c; font-weight: bold; }
    .badge { display: inline-block; padding: 2px 6px; border-radius: 3px; font-size: 9px; font-weight: bold; }
    .badge-ok { background: #e2fbe8; color: #166534; }
    .badge-atencao { background: #fffbeb; color: #b45309; }
    .badge-risco { background: #fff7ed; color: #c2410c; border: 1px solid #ff9900; }
    .footer { margin-top: 14px; font-size: 9px; color: #64748b; text-align: right; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Sistema de Presença Docente (SPD) — Relatório Consolidado</h1>
      <p>Gestão de Assiduidade de Colegiado • UFPB</p>
    </div>
    <div class="meta">
      <div><strong>Colegiado:</strong> ${escaparHtml(colegiadoTexto)}</div>
      <div><strong>Período:</strong> ${escaparHtml(periodoTexto)}</div>
      <div><strong>Emitido em:</strong> ${escaparHtml(agora)}</div>
    </div>
  </div>
  <div class="resumo">
    <div class="card"><div class="card-label">Docentes no Relatório</div><div class="card-val">${totalDocentes}</div></div>
    <div class="card"><div class="card-label">Média de Assiduidade</div><div class="card-val">${mediaAssiduidade}%</div></div>
    <div class="card card-alerta"><div class="card-label">Em Alerta de Punição</div><div class="card-val">${totalAlerta}</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Docente</th>
        <th>SIAPE</th>
        <th>Colegiado</th>
        <th class="num">Convocações</th>
        <th class="num">Presenças</th>
        <th class="num">Faltas</th>
        <th class="num">Justificadas</th>
        <th class="num">Consecutivas</th>
        <th class="num">Assiduidade</th>
        <th>Situação</th>
      </tr>
    </thead>
    <tbody>
      ${linhasHtml}
    </tbody>
  </table>
  <div class="footer">Documento gerado pelo Sistema de Presença Docente (SPD) • UFPB</div>
</body>
</html>`;
}

export function baixarPdfRelatorio(indices, filtros = {}) {
  const html = gerarHtmlImpressaoRelatorio(indices, filtros);
  imprimirHtmlViaIframe(html);
}

export function baixarCsvRelatorioIndividual(dados) {
  const historico = dados?.historico_presencas || [];
  const cabecalho = ['Reunião', 'Data', 'Horário', 'Tipo', 'Pauta', 'Situação', 'Justificativa'];
  const linhas = historico.map((p) => {
    const situacao =
      p.status === 'PRESENTE'
        ? 'PRESENTE'
        : p.status === 'JUSTIFICADA'
        ? 'FALTA JUSTIFICADA'
        : 'FALTA NÃO JUSTIFICADA';
    const just = p.justificativa || p.justificativa_solicitacao || '';
    return [
      `#${p.reuniao_numero || '-'}`,
      formatarData(p.reuniao_data),
      p.reuniao_horario ? formatarHora24(p.reuniao_horario) : '-',
      p.reuniao_tipo || '-',
      p.reuniao_pauta || 'Pauta regular',
      situacao,
      just,
    ]
      .map(escaparCelulaCsv)
      .join(';');
  });

  const csv = `\uFEFF${[cabecalho.map(escaparCelulaCsv).join(';'), ...linhas].join('\r\n')}`;
  const nomeArquivo = montarNomeArquivoRelatorio('meu_relatorio_assiduidade_spd', 'csv');
  dispararDownloadBlob(csv, 'text/csv;charset=utf-8;', nomeArquivo);
}

export function baixarPdfRelatorioIndividual(dados) {
  const historico = dados?.historico_presencas || [];
  const agora = new Date().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const linhasHtml = historico
    .map((p) => {
      const situacao =
        p.status === 'PRESENTE'
          ? 'PRESENTE'
          : p.status === 'JUSTIFICADA'
          ? 'FALTA JUSTIFICADA'
          : 'FALTA NÃO JUSTIFICADA';
      const just = p.justificativa || p.justificativa_solicitacao || '-';
      return `
      <tr>
        <td><strong>#${escaparHtml(p.reuniao_numero || '-')}</strong></td>
        <td>${escaparHtml(formatarData(p.reuniao_data))} às ${escaparHtml(
        p.reuniao_horario ? formatarHora24(p.reuniao_horario) : '-'
      )}</td>
        <td>${escaparHtml(p.reuniao_tipo || '-')}</td>
        <td>${escaparHtml(p.reuniao_pauta || 'Pauta regular')}</td>
        <td>${escaparHtml(situacao)}</td>
        <td>${escaparHtml(just)}</td>
      </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Extrato Individual de Assiduidade — SPD / UFPB</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; font-size: 11px; }
    .header { border-bottom: 2px solid #284977; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
    .header h1 { margin: 0 0 4px 0; font-size: 15px; color: #284977; }
    .header p { margin: 0; color: #475569; }
    .meta { text-align: right; font-size: 10px; color: #475569; }
    .resumo { display: flex; gap: 10px; margin-bottom: 14px; }
    .card { flex: 1; border: 1px solid #cbd5e1; border-radius: 4px; padding: 8px; background: #f8fafc; }
    .card-label { font-size: 9px; text-transform: uppercase; color: #475569; font-weight: bold; }
    .card-val { font-size: 14px; font-weight: bold; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: left; }
    th { background: #284977; color: #ffffff; font-size: 10px; text-transform: uppercase; }
    tr:nth-child(even) { background: #f8fafc; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Extrato Individual de Assiduidade — SPD</h1>
      <p>${escaparHtml(dados?.nome || 'Docente')} • SIAPE: ${escaparHtml(dados?.siape || '-')}</p>
    </div>
    <div class="meta">
      <div><strong>Colegiado:</strong> ${escaparHtml(dados?.colegiado_nome || '-')}</div>
      <div><strong>Emitido em:</strong> ${escaparHtml(agora)}</div>
    </div>
  </div>
  <div class="resumo">
    <div class="card"><div class="card-label">Presenças</div><div class="card-val">${dados?.total_presencas || 0}</div></div>
    <div class="card"><div class="card-label">Faltas</div><div class="card-val">${dados?.total_faltas || 0}</div></div>
    <div class="card"><div class="card-label">Consecutivas</div><div class="card-val">${dados?.faltas_consecutivas_atuais || 0}</div></div>
    <div class="card"><div class="card-label">Assiduidade</div><div class="card-val">${parseFloat(dados?.taxa_assiduidade_geral || 0).toFixed(1)}%</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Reunião</th>
        <th>Data e Horário</th>
        <th>Tipo</th>
        <th>Pauta</th>
        <th>Situação</th>
        <th>Justificativa</th>
      </tr>
    </thead>
    <tbody>
      ${linhasHtml || '<tr><td colspan="6" style="text-align:center;">Nenhum registro encontrado.</td></tr>'}
    </tbody>
  </table>
</body>
</html>`;

  imprimirHtmlViaIframe(html);
}

export function gerarCsvOcorrenciasConsecutivas(ocorrencias) {
  const cabecalho = [
    'Docente',
    'SIAPE',
    'Colegiado',
    'Faltas Consecutivas',
    'Data Início',
    'Data Fim',
    'Reuniões',
    'Status da Ocorrência',
    'Classificação',
  ];

  const linhas = (ocorrencias || []).map((o) => {
    const reunioesStr = (o.reunioes || [])
      .map((r) => `#${r.numero} (${formatarData(r.data)})`)
      .join(', ');
    const motivoEnc =
      o.reuniao_encerramento?.motivo === 'JUSTIFICADA' ? 'justificativa' : 'presença';
    const statusStr = o.em_andamento
      ? 'Em andamento'
      : o.reuniao_encerramento
      ? `Encerrada por ${motivoEnc} na #${o.reuniao_encerramento.numero} (${formatarData(o.reuniao_encerramento.data)})`
      : 'Encerrada';
    const classificacao = o.gravidade === 'INFRACAO' ? 'Infração (3+ faltas)' : 'Alerta Risco (2 faltas)';

    return [
      o.docente_nome || '-',
      o.docente_siape || '-',
      o.colegiado_nome || '-',
      o.quantidade_faltas || 0,
      formatarData(o.data_inicio),
      formatarData(o.data_fim),
      reunioesStr,
      statusStr,
      classificacao,
    ]
      .map(escaparCelulaCsv)
      .join(';');
  });

  return `\uFEFF${[cabecalho.map(escaparCelulaCsv).join(';'), ...linhas].join('\r\n')}`;
}

export function baixarCsvOcorrenciasConsecutivas(ocorrencias, filtros = {}) {
  const csv = gerarCsvOcorrenciasConsecutivas(ocorrencias);
  const nomeArquivo = montarNomeArquivoRelatorio('ocorrencias_faltas_consecutivas_spd', 'csv', filtros);
  dispararDownloadBlob(csv, 'text/csv;charset=utf-8;', nomeArquivo);
}

export function gerarHtmlImpressaoOcorrenciasConsecutivas(
  ocorrencias,
  { dataInicio = '', dataFim = '', colegiadoNome = '', minConsecutivas = 2 } = {}
) {
  const lista = ocorrencias || [];
  const totalOcorrencias = lista.length;
  const docentesAfetados = new Set(lista.map((o) => o.docente_id)).size;
  const totalInfracoes = lista.filter((o) => o.gravidade === 'INFRACAO').length;
  const totalEmAndamento = lista.filter((o) => o.em_andamento).length;

  const agora = new Date().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const periodoTexto =
    dataInicio && dataFim
      ? `${dataInicio} a ${dataFim}`
      : dataInicio
      ? `A partir de ${dataInicio}`
      : dataFim
      ? `Até ${dataFim}`
      : 'Todo o período registrado';
  const colegiadoTexto = colegiadoNome || 'Todos os Colegiados';

  const linhasHtml = lista
    .map((o) => {
      const reunioesStr = (o.reunioes || [])
        .map((r) => `#${r.numero} (${formatarData(r.data)})`)
        .join(', ');
      const motivoEnc =
        o.reuniao_encerramento?.motivo === 'JUSTIFICADA' ? 'justificativa' : 'presença';
      const statusStr = o.em_andamento
        ? 'Em andamento'
        : o.reuniao_encerramento
        ? `Encerrada por ${motivoEnc} em #${o.reuniao_encerramento.numero} (${formatarData(o.reuniao_encerramento.data)})`
        : 'Encerrada';
      const isInfracao = o.gravidade === 'INFRACAO';
      const classificacao = isInfracao ? 'Infração (3+ faltas)' : 'Alerta Risco (2 faltas)';

      return `
      <tr>
        <td><strong>${escaparHtml(o.docente_nome || '-')}</strong></td>
        <td>${escaparHtml(o.docente_siape || '-')}</td>
        <td>${escaparHtml(o.colegiado_nome || '-')}</td>
        <td>${escaparHtml(formatarData(o.data_inicio))} a ${escaparHtml(formatarData(o.data_fim))}</td>
        <td>${escaparHtml(reunioesStr)}</td>
        <td class="num risco">${o.quantidade_faltas || 0}</td>
        <td>${escaparHtml(statusStr)}</td>
        <td><span class="badge ${isInfracao ? 'badge-infracao' : 'badge-risco'}">${escaparHtml(classificacao)}</span></td>
      </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Ocorrências de Faltas Consecutivas — SPD / UFPB</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 0; font-size: 11px; }
    .header { border-bottom: 2px solid #284977; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
    .header h1 { margin: 0 0 4px 0; font-size: 16px; color: #284977; }
    .header p { margin: 0; color: #475569; font-size: 11px; }
    .meta { text-align: right; font-size: 10px; color: #475569; }
    .resumo { display: flex; gap: 12px; margin-bottom: 14px; }
    .card { flex: 1; border: 1px solid #cbd5e1; border-radius: 4px; padding: 8px 10px; background: #f8fafc; }
    .card-label { font-size: 9px; text-transform: uppercase; color: #475569; font-weight: bold; }
    .card-val { font-size: 15px; font-weight: bold; color: #0f172a; margin-top: 2px; }
    .card-alerta .card-val { color: #c2410c; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 7px; text-align: left; }
    th { background: #284977; color: #ffffff; font-size: 10px; text-transform: uppercase; }
    tr:nth-child(even) { background: #f8fafc; }
    .num { text-align: center; }
    .risco { color: #c2410c; font-weight: bold; }
    .badge { display: inline-block; padding: 2px 6px; border-radius: 3px; font-size: 9px; font-weight: bold; }
    .badge-risco { background: #fff7ed; color: #c2410c; border: 1px solid #ff9900; }
    .badge-infracao { background: #fee2e2; color: #b91c1c; border: 1px solid #ef4444; }
    .footer { margin-top: 14px; font-size: 9px; color: #64748b; text-align: right; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Sistema de Presença Docente (SPD) — Ocorrências de Faltas Consecutivas</h1>
      <p>Gestão de Assiduidade de Colegiado • UFPB (Mínimo: ${escaparHtml(minConsecutivas)} ou mais faltas seguidas)</p>
    </div>
    <div class="meta">
      <div><strong>Colegiado:</strong> ${escaparHtml(colegiadoTexto)}</div>
      <div><strong>Período:</strong> ${escaparHtml(periodoTexto)}</div>
      <div><strong>Emitido em:</strong> ${escaparHtml(agora)}</div>
    </div>
  </div>
  <div class="resumo">
    <div class="card"><div class="card-label">Total de Ocorrências</div><div class="card-val">${totalOcorrencias}</div></div>
    <div class="card"><div class="card-label">Docentes Afetados</div><div class="card-val">${docentesAfetados}</div></div>
    <div class="card card-alerta"><div class="card-label">Infrações (3+ Faltas)</div><div class="card-val">${totalInfracoes}</div></div>
    <div class="card card-alerta"><div class="card-label">Em Andamento</div><div class="card-val">${totalEmAndamento}</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Docente</th>
        <th>SIAPE</th>
        <th>Colegiado</th>
        <th>Período da Sequência</th>
        <th>Reuniões</th>
        <th class="num">Faltas</th>
        <th>Status</th>
        <th>Classificação</th>
      </tr>
    </thead>
    <tbody>
      ${linhasHtml || '<tr><td colspan="8" style="text-align:center;">Nenhuma ocorrência de faltas consecutivas encontrada no período.</td></tr>'}
    </tbody>
  </table>
  <div class="footer">Documento gerado pelo Sistema de Presença Docente (SPD) • UFPB</div>
</body>
</html>`;
}

export function baixarPdfOcorrenciasConsecutivas(ocorrencias, filtros = {}) {
  const html = gerarHtmlImpressaoOcorrenciasConsecutivas(ocorrencias, filtros);
  imprimirHtmlViaIframe(html);
}
