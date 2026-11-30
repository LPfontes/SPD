import { useEffect, useState } from 'react';
import { API_BASE, authFetch, formatarData, formatarHora24 } from '../services/api.js';

export default function VisitanteReunioesPage() {
  const [reunioes, setReunioes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function carregar() {
      setCarregando(true);
      setErro('');
      try {
        const res = await authFetch(`${API_BASE}/reunioes?status=AGENDADA`);
        if (!res.ok) throw new Error('Falha ao listar próximas reuniões marcadas.');
        const data = await res.json();
        if (!cancelled) setReunioes(data);
      } catch (err) {
        if (!cancelled) setErro(err.message);
      } finally {
        if (!cancelled) setCarregando(false);
      }
    }
    carregar();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section
      id="sectionReunioesAgendadas"
      className="view-section active tab-visitante-view"
      role="tabpanel"
      aria-labelledby="btnNavReunioesAgendadas"
    >
      <div className="section-title-bar">
        <h3 className="section-heading">Próximas Reuniões Marcadas do Colegiado</h3>
      </div>

      <div className="table-responsive">
        <table className="table-minimal">
          <thead>
            <tr>
              <th>Nº Reunião</th>
              <th>Colegiado</th>
              <th>Data</th>
              <th>Horário</th>
              <th>Tipo</th>
              <th>Local / Link</th>
              <th>Pauta</th>
            </tr>
          </thead>
          <tbody id="tbodyReunioesAgendadasDocente">
            {carregando ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}>
                  Buscando reuniões agendadas...
                </td>
              </tr>
            ) : erro ? (
              <tr>
                <td colSpan="7" style={{ color: 'var(--accent-amber)', textAlign: 'center', padding: '1.5rem' }}>
                  {erro}
                </td>
              </tr>
            ) : reunioes.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}>
                  Nenhuma reunião futura agendada no momento.
                </td>
              </tr>
            ) : (
              reunioes.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong>#{r.numero}</strong>
                  </td>
                  <td>{r.colegiado_nome || '-'}</td>
                  <td>{formatarData(r.data)}</td>
                  <td>{r.horario ? formatarHora24(r.horario) : '-'}</td>
                  <td>
                    <span
                      className={`badge-text ${
                        r.tipo === 'EXTRAORDINARIA' ? 'badge-risco' : 'badge-presente'
                      }`}
                    >
                      {r.tipo}
                    </span>
                  </td>
                  <td>{r.local_link || 'A definir'}</td>
                  <td>{r.pauta || 'Pauta regular'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

