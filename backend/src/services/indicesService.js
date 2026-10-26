/**
 * Serviço de cálculo e atualização do Índice de Faltas dos Docentes
 * Implementa o Mecanismo de Atualização descrito na Seção 3 do Plano de Projeto
 */
export async function recalcularIndiceDocente(client, docenteId) {
  // 1. Obtém o estado anterior da flag histórica para preservá-la
  const prevIndiceRes = await client.query(
    'SELECT atingiu_tres_faltas_historico FROM indice_faltas_docente WHERE docente_id = $1',
    [docenteId]
  );
  let atingiuTresFaltasHistorico =
    prevIndiceRes.rows.length > 0
      ? prevIndiceRes.rows[0].atingiu_tres_faltas_historico
      : false;

  // 2. Busca todas as presenças do docente em reuniões concluídas, em ordem cronológica
  const presencasRes = await client.query(
    `SELECT p.status, p.justificativa, r.data, r.horario
     FROM presenca p
     JOIN reuniao r ON p.reuniao_id = r.id
     WHERE p.docente_id = $1 AND r.status = 'CONCLUIDA'
     ORDER BY r.data ASC, r.horario ASC, r.id ASC`,
    [docenteId]
  );

  let totalReunioesConvocadas = presencasRes.rows.length;
  let totalPresencas = 0;
  let totalFaltas = 0;
  let totalJustificadas = 0;
  let faltasConsecutivasAtuais = 0;

  for (const row of presencasRes.rows) {
    if (row.status === 'FALTA') {
      totalFaltas += 1;
      faltasConsecutivasAtuais += 1;
      if (faltasConsecutivasAtuais >= 3) {
        atingiuTresFaltasHistorico = true;
      }
    } else if (row.status === 'PRESENTE') {
      totalPresencas += 1;
      faltasConsecutivasAtuais = 0; // Reinicializa faltas consecutivas
    } else if (row.status === 'JUSTIFICADA') {
      totalJustificadas += 1;
      faltasConsecutivasAtuais = 0; // Reinicializa faltas consecutivas
    }
  }

  // 3. Recálculo da taxa de assiduidade geral: (total_presencas / total_reunioes_convocadas) * 100
  let taxaAssiduidadeGeral = 0.0;
  if (totalReunioesConvocadas > 0) {
    taxaAssiduidadeGeral = Number(
      ((totalPresencas / totalReunioesConvocadas) * 100).toFixed(2)
    );
  }

  // 4. Grava no banco de dados na tabela indice_faltas_docente
  await client.query(
    `INSERT INTO indice_faltas_docente (
       docente_id, total_reunioes_convocadas, total_presencas,
       total_faltas, total_justificadas, faltas_consecutivas_atuais,
       atingiu_tres_faltas_historico, taxa_assiduidade_geral, ultima_atualizacao
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
     ON CONFLICT (docente_id) DO UPDATE SET
       total_reunioes_convocadas = EXCLUDED.total_reunioes_convocadas,
       total_presencas = EXCLUDED.total_presencas,
       total_faltas = EXCLUDED.total_faltas,
       total_justificadas = EXCLUDED.total_justificadas,
       faltas_consecutivas_atuais = EXCLUDED.faltas_consecutivas_atuais,
       atingiu_tres_faltas_historico = EXCLUDED.atingiu_tres_faltas_historico,
       taxa_assiduidade_geral = EXCLUDED.taxa_assiduidade_geral,
       ultima_atualizacao = CURRENT_TIMESTAMP`,
    [
      docenteId,
      totalReunioesConvocadas,
      totalPresencas,
      totalFaltas,
      totalJustificadas,
      faltasConsecutivasAtuais,
      atingiuTresFaltasHistorico,
      taxaAssiduidadeGeral,
    ]
  );

  return {
    docente_id: docenteId,
    total_reunioes_convocadas: totalReunioesConvocadas,
    total_presencas: totalPresencas,
    total_faltas: totalFaltas,
    total_justificadas: totalJustificadas,
    faltas_consecutivas_atuais: faltasConsecutivasAtuais,
    atingiu_tres_faltas_historico: atingiuTresFaltasHistorico,
    taxa_assiduidade_geral: taxaAssiduidadeGeral,
  };
}
