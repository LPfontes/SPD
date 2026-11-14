import { formatarData } from '../services/api.js';

export default function AvisosJustificativas({ pendentes, onValidar }) {
  if (!Array.isArray(pendentes) || pendentes.length === 0) {
    return null;
  }

  return (
    <section
      id="painelAvisosJustificativas"
      className="avisos-justificativas-panel"
      aria-label="Avisos de Justificativa"
    >
      <div className="avisos-justificativas-header">
        <div className="avisos-justificativas-title-group">
          <h3 className="avisos-justificativas-title">Avisos de Justificativa para Validação</h3>
          <span id="badgeTotalAvisosJustificativas" className="badge-text badge-risco">
            {pendentes.length} pendente{pendentes.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>
      <div id="listaAvisosJustificativas" className="avisos-justificativas-list">
        {pendentes.map((item) => (
          <div
            key={item.presenca_id}
            className="aviso-justificativa-item"
            data-presenca-id={item.presenca_id}
          >
            <div className="aviso-justificativa-info">
              <div>
                <strong>{item.docente_nome}</strong>
                {item.docente_siape ? (
                  <span className="aviso-justificativa-meta"> (SIAPE: {item.docente_siape})</span>
                ) : null}
                {' \u2014 '}
                <strong>Reunião #{item.reuniao_numero || '-'}</strong>
                <span className="aviso-justificativa-meta"> ({formatarData(item.reuniao_data)})</span>
              </div>
              <div>
                Justificativa solicitada: <em>"{item.justificativa_solicitacao || ''}"</em>
              </div>
            </div>
            <div className="aviso-justificativa-actions">
              <button
                type="button"
                className="btn-table-action btn-table-edit"
                onClick={() => onValidar(item.presenca_id, 'APROVAR')}
              >
                Aprovar
              </button>
              <button
                type="button"
                className="btn-table-action btn-table-delete"
                onClick={() => onValidar(item.presenca_id, 'REJEITAR')}
              >
                Rejeitar
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

