import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './context/AuthContext.jsx';
import { API_BASE, authFetch } from './services/api.js';
import Header from './components/Header.jsx';
import LoginScreen from './components/LoginScreen.jsx';
import StatsGrid from './components/StatsGrid.jsx';
import AvisosJustificativas from './components/AvisosJustificativas.jsx';
import FrequenciaPage from './pages/FrequenciaPage.jsx';
import PresencasPage from './pages/PresencasPage.jsx';
import AgendaPage from './pages/AgendaPage.jsx';
import RelatoriosPage from './pages/RelatoriosPage.jsx';
import CadastrosPage from './pages/CadastrosPage.jsx';
import VisitantesAtividadePage from './pages/VisitantesAtividadePage.jsx';
import VisitanteMinhasFaltasPage from './pages/VisitanteMinhasFaltasPage.jsx';
import VisitanteReunioesPage from './pages/VisitanteReunioesPage.jsx';

export default function App() {
  const { isAuthenticated, isAdmin, isVisitante, verificando } = useAuth();
  const [tabAdmin, setTabAdmin] = useState('frequencia');
  const [tabVisitante, setTabVisitante] = useState('minhaFrequencia');

  const [stats, setStats] = useState({
    totalDocentes: '--',
    reunioesConcluidas: '--',
    docentesRisco: '--',
  });
  const [avisosPendentes, setAvisosPendentes] = useState([]);
  const [reuniaoParaLancar, setReuniaoParaLancar] = useState(null);

  const carregarDadosAdmin = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [resDoc, resReu, resInd, resAvi] = await Promise.all([
        authFetch(`${API_BASE}/docentes`),
        authFetch(`${API_BASE}/reunioes?status=CONCLUIDA`),
        authFetch(`${API_BASE}/indices`),
        authFetch(`${API_BASE}/reunioes/justificativas-pendentes`),
      ]);

      let totalDocentes = '--';
      let reunioesConcluidas = '--';
      let docentesRisco = '--';

      if (resDoc.ok) {
        const docs = await resDoc.json();
        totalDocentes = docs.length;
      }
      if (resReu.ok) {
        const reunioes = await resReu.json();
        reunioesConcluidas = reunioes.length;
      }
      if (resInd.ok) {
        const indices = await resInd.json();
        const emRisco = indices.filter(
          (i) =>
            Boolean(i['alerta-punicao']) ||
            Boolean(i.alerta_punicao) ||
            Boolean(i.em_situacao_risco) ||
            Boolean(i.em_risco) ||
            Number(i.faltas_consecutivas_atuais || i.faltas_consecutivas || 0) >= 2 ||
            Boolean(i.atingiu_tres_faltas_historico)
        );
        docentesRisco = emRisco.length;
      }
      setStats({ totalDocentes, reunioesConcluidas, docentesRisco });

      if (resAvi.ok) {
        setAvisosPendentes(await resAvi.json());
      }
    } catch (err) {
      console.warn('Erro ao carregar dados do painel admin:', err.message);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAuthenticated && isAdmin) {
      setTabAdmin('frequencia');
      carregarDadosAdmin();
    } else if (isAuthenticated && isVisitante) {
      setTabVisitante('minhaFrequencia');
    }
  }, [isAuthenticated, isAdmin, isVisitante, carregarDadosAdmin]);

  async function handleValidarJustificativa(presencaId, decisao) {
    try {
      const res = await authFetch(
        `${API_BASE}/reunioes/presencas/${presencaId}/validar-justificativa`,
        {
          method: 'PATCH',
          body: JSON.stringify({ decisao }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Falha ao validar justificativa.');
      await carregarDadosAdmin();
    } catch (err) {
      alert(`Erro: ${err.message}`);
    }
  }

  function handleLancarPresencasDaAgenda(reuniao) {
    setReuniaoParaLancar(reuniao);
    setTabAdmin('frequencia');
  }

  return (
    <>
      <Header />

      {verificando ? (
        <main className="main-content">
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '3rem' }}>
            Verificando sessão...
          </p>
        </main>
      ) : !isAuthenticated ? (
        <LoginScreen />
      ) : (
        <main className="main-content">
          {isAdmin && (
            <>
              <StatsGrid
                totalDocentes={stats.totalDocentes}
                reunioesConcluidas={stats.reunioesConcluidas}
                docentesRisco={stats.docentesRisco}
              />
              <AvisosJustificativas
                pendentes={avisosPendentes}
                onValidar={handleValidarJustificativa}
              />
            </>
          )}

          <nav className="hero-actions-grid tabs-header" role="tablist" aria-label="Navegação em Abas">
            {isAdmin && (
              <>
                <button
                  id="btnNavFrequencia"
                  className={`action-card-btn tab-admin${tabAdmin === 'frequencia' ? ' active' : ''}`}
                  role="tab"
                  aria-selected={tabAdmin === 'frequencia'}
                  aria-controls="sectionFrequencia"
                  type="button"
                  onClick={() => setTabAdmin('frequencia')}
                >
                  <div>
                    <h3 className="action-title">Cadastrar Frequência</h3>
                  </div>
                </button>
                <button
                  id="btnNavPresencas"
                  className={`action-card-btn tab-admin${tabAdmin === 'presencas' ? ' active' : ''}`}
                  role="tab"
                  aria-selected={tabAdmin === 'presencas'}
                  aria-controls="sectionPresencas"
                  type="button"
                  onClick={() => setTabAdmin('presencas')}
                >
                  <div>
                    <h3 className="action-title">Presenças</h3>
                  </div>
                </button>
                <button
                  id="btnNavAgenda"
                  className={`action-card-btn tab-admin${tabAdmin === 'agenda' ? ' active' : ''}`}
                  role="tab"
                  aria-selected={tabAdmin === 'agenda'}
                  aria-controls="sectionAgenda"
                  type="button"
                  onClick={() => setTabAdmin('agenda')}
                >
                  <div>
                    <h3 className="action-title">Agenda</h3>
                  </div>
                </button>
                <button
                  id="btnNavRelatorios"
                  className={`action-card-btn tab-admin${tabAdmin === 'relatorios' ? ' active' : ''}`}
                  role="tab"
                  aria-selected={tabAdmin === 'relatorios'}
                  aria-controls="sectionRelatorios"
                  type="button"
                  onClick={() => setTabAdmin('relatorios')}
                >
                  <div>
                    <h3 className="action-title">Relatórios</h3>
                  </div>
                </button>
                <button
                  id="btnNavCadastros"
                  className={`action-card-btn tab-admin${tabAdmin === 'cadastros' ? ' active' : ''}`}
                  role="tab"
                  aria-selected={tabAdmin === 'cadastros'}
                  aria-controls="sectionCadastros"
                  type="button"
                  onClick={() => setTabAdmin('cadastros')}
                >
                  <div>
                    <h3 className="action-title">Colegiados &amp; Docentes</h3>
                  </div>
                </button>
                <button
                  id="btnNavAcessosVisitantes"
                  className={`action-card-btn tab-admin${
                    tabAdmin === 'visitantesAtividade' ? ' active' : ''
                  }`}
                  role="tab"
                  aria-selected={tabAdmin === 'visitantesAtividade'}
                  aria-controls="sectionVisitantesAtividade"
                  type="button"
                  onClick={() => setTabAdmin('visitantesAtividade')}
                >
                  <div>
                    <h3 className="action-title">Acessos &amp; Justificativas</h3>
                  </div>
                </button>
              </>
            )}

            {isVisitante && (
              <>
                <button
                  id="btnNavMinhaFrequencia"
                  className={`action-card-btn tab-visitante${
                    tabVisitante === 'minhaFrequencia' ? ' active' : ''
                  }`}
                  role="tab"
                  aria-selected={tabVisitante === 'minhaFrequencia'}
                  aria-controls="sectionMinhaFrequencia"
                  type="button"
                  onClick={() => setTabVisitante('minhaFrequencia')}
                >
                  <div>
                    <h3 className="action-title">Minhas Faltas</h3>
                  </div>
                </button>
                <button
                  id="btnNavReunioesAgendadas"
                  className={`action-card-btn tab-visitante${
                    tabVisitante === 'reunioesAgendadas' ? ' active' : ''
                  }`}
                  role="tab"
                  aria-selected={tabVisitante === 'reunioesAgendadas'}
                  aria-controls="sectionReunioesAgendadas"
                  type="button"
                  onClick={() => setTabVisitante('reunioesAgendadas')}
                >
                  <div>
                    <h3 className="action-title">Próximas Reuniões</h3>
                  </div>
                </button>
              </>
            )}
          </nav>

          <div className="tabs-container">
            {isAdmin && tabAdmin === 'frequencia' && (
              <FrequenciaPage
                reuniaoAgendada={reuniaoParaLancar}
                onClearReuniaoAgendada={() => setReuniaoParaLancar(null)}
                onDataChanged={carregarDadosAdmin}
              />
            )}
            {isAdmin && tabAdmin === 'presencas' && (
              <PresencasPage onDataChanged={carregarDadosAdmin} />
            )}
            {isAdmin && tabAdmin === 'agenda' && (
              <AgendaPage
                onLancarPresencasReuniao={handleLancarPresencasDaAgenda}
                onDataChanged={carregarDadosAdmin}
              />
            )}
            {isAdmin && tabAdmin === 'relatorios' && <RelatoriosPage />}
            {isAdmin && tabAdmin === 'cadastros' && (
              <CadastrosPage onDataChanged={carregarDadosAdmin} />
            )}
            {isAdmin && tabAdmin === 'visitantesAtividade' && <VisitantesAtividadePage />}

            {isVisitante && tabVisitante === 'minhaFrequencia' && <VisitanteMinhasFaltasPage />}
            {isVisitante && tabVisitante === 'reunioesAgendadas' && <VisitanteReunioesPage />}
          </div>
        </main>
      )}
    </>
  );
}

