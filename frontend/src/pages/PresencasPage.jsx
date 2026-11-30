import { useCallback, useEffect, useState } from 'react';
import { API_BASE, authFetch, formatarData, formatarHora24, formatarUrlUpload } from '../services/api.js';
import ModalPresencasReuniao from '../components/ModalPresencasReuniao.jsx';

export default function PresencasPage({ onDataChanged }) {
  const [reunioes, setReunioes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [reuniaoIdModal, setReuniaoIdModal] = useState(null);

  const carregarReunioes = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const res = await authFetch(`${API_BASE}/reunioes`);
      if (!res.ok) throw new Error('Falha ao listar reuniões');
      const data = await res.json();
      setReunioes(data);
    } catch (err) {
      setErro(err.message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarReunioes();
  }, [carregarReunioes]);

  async function handlePresencasSalvas() {
    await carregarReunioes();
    if (onDataChanged) onDataChanged();
  }

  async function excluirReuniao(reuniao) {
    if (!window.confirm(`Deseja realmente excluir a Reunião #${reuniao.numero}?`)) return;
    try {
      const res = await authFetch(`${API_BASE}/reunioes/${reuniao.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Erro ao excluir reunião.');
      }
      await carregarReunioes();
      if (onDataChanged) onDataChanged();
      alert('Reunião removida com sucesso!');
    } catch (err) {
      alert(`Erro: ${err.message}`);
    }
  }

  return (
    <section
      id="sectionPresencas"
      className="view-section active tab-admin-view"
      role="tabpanel"
      aria-labelledby="btnNavPresencas"
    >
      <div className="section-title-bar">
        <h3 className="section-heading">Histórico de Reuniões</h3>
      </div>

      <div className="table-responsive">
        <table className="table-minimal">
          <thead>
            <tr>
              <th>Reunião</th>
              <th>Tipo</th>
              <th>Data</th>
              <th>Status</th>
              <th>Presentes</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody id="tbodyListaReunioes">
            {carregando ? (
              <tr>
                <td colSpan="6" className="table-state-cell">
                  Carregando reuniões...
                </td>
              </tr>
            ) : erro ? (
              <tr>
                <td colSpan="6" className="table-error-cell">
                  {erro}
                </td>
              </tr>
            ) : reunioes.length === 0 ? (
              <tr>
                <td colSpan="6" className="table-state-cell">
                  Nenhuma reunião cadastrada até o momento.
                </td>
              </tr>
            ) : (
              reunioes.map((r) => {
                const presentes =
                  r.total_presentes !== undefined && r.total_presentes !== null
                    ? Number(r.total_presentes)
                    : 0;
                const total =
                  r.total_convocados !== undefined && r.total_convocados !== null
                    ? Number(r.total_convocados)
                    : Number(r.total_docentes_colegiado || 0);
                const horarioFormatado = r.horario
                  ? ` às ${formatarHora24(r.horario)}`
                  : '';
                const imgUrl = r.folha_frequencia_url || r.imagem_ata_url;

                return (
                  <tr key={r.id}>
                    <td>
                      <strong>#{r.numero}</strong>
                    </td>
                    <td>
                      <span className="badge-text">{r.tipo}</span>
                    </td>
                    <td>
                      {formatarData(r.data)}
                      {horarioFormatado}
                    </td>
                    <td>
                      <span
                        className={`badge-text ${
                          r.status === 'CONCLUIDA' ? 'badge-presente' : 'badge-justificada'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td>
                      <strong>{presentes}</strong> / <strong>{total}</strong>
                    </td>
                    <td>
                      <div className="table-actions-cell">
                        <button
                          type="button"
                          className="btn-table-action btn-table-presencas btn-acao-presencas"
                          onClick={() => setReuniaoIdModal(r.id)}
                          title="Alterar lista de presença da reunião"
                        >
                          Editar
                        </button>
                        {imgUrl && (
                          <a
                            href={formatarUrlUpload(imgUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-table-action btn-table-imagem"
                            title="Ver Folha de Presença escaneada"
                          >
                            Imagem
                          </a>
                        )}
                        {r.ata_url ? (
                          <a
                            href={formatarUrlUpload(r.ata_url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-table-action btn-table-doc"
                            title="Ver Arquivo da Ata"
                          >
                            Ata (.pdf)
                          </a>
                        ) : (
                          <button
                            type="button"
                            className="btn-table-action btn-table-doc"
                            onClick={() =>
                              alert(
                                `Ata da Reunião #${r.numero}:\n\nPauta/Deliberações:\n${
                                  r.pauta || 'Ata ainda não lavrada.'
                                }`
                              )
                            }
                            title="Ver Ata da Reunião"
                          >
                            Ata
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-table-action btn-table-delete"
                          onClick={() => excluirReuniao(r)}
                          title="Excluir reunião"
                        >
                          Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <ModalPresencasReuniao
        reuniaoId={reuniaoIdModal}
        onClose={() => setReuniaoIdModal(null)}
        onSaved={handlePresencasSalvas}
      />
    </section>
  );
}

