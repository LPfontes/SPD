export default function StatsGrid({ totalDocentes, reunioesConcluidas, docentesRisco }) {
  return (
    <section id="sectionStatsGrid" className="stats-grid">
      <div className="stat-box">
        <div className="stat-label">Docentes Cadastrados</div>
        <div id="statTotalDocentes" className="stat-value">
          {totalDocentes ?? '--'}
        </div>
      </div>

      <div className="stat-box stat-sucesso">
        <div className="stat-label">Reuniões Concluídas</div>
        <div id="statReunioesConcluidas" className="stat-value">
          {reunioesConcluidas ?? '--'}
        </div>
      </div>

      <div className="stat-box stat-risco">
        <div className="stat-label">Docentes em Risco </div>
        <div id="statDocentesRisco" className="stat-value">
          {docentesRisco ?? '--'}
        </div>
      </div>
    </section>
  );
}

