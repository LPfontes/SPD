import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import ModalManualUsuario from './ModalManualUsuario.jsx';

export default function Header() {
  const { isAuthenticated, isAdmin, usuario, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [manualAberto, setManualAberto] = useState(false);

  const gatewayUrl =
    import.meta.env?.VITE_GATEWAY_URL ||
    (typeof window !== 'undefined' && !['localhost', '127.0.0.1'].includes(window.location.hostname)
      ? `${window.location.protocol}//gateway.${window.location.hostname.replace(/^spd\./, '')}`
      : 'http://localhost:4000');

  return (
    <>
      <header className="app-header">
        <div className="header-container">
          <div className="header-titles">
            <h1 className="app-title">Sistema de Presença Docente (SPD)</h1>
            <span className="app-subtitle">Gestão de Assiduidade de Colegiado • UFPB</span>
          </div>
          <div className="header-actions">
            <a
              href={gatewayUrl}
              className="btn-theme-toggle"
              style={{ textDecoration: 'none' }}
              title="Voltar ao Portal Gateway Unificado"
            >
              Portal Gateway
            </a>
            <button
              id="btnManualUsuario"
              type="button"
              className="btn-theme-toggle"
              title="Abrir Manual do Usuário do SPD"
              onClick={() => setManualAberto(true)}
            >
              Manual do Usuário
            </button>
            {isAuthenticated && (
              <div id="userBadge" className="header-user-badge">
                <span className="header-user-status-dot" aria-hidden="true"></span>
                <span id="userBadgeName" className="header-user-name">
                  {usuario?.nome || usuario?.email}
                </span>
                <span
                  id="userBadgeRole"
                  className="header-user-role"
                  style={{ color: isAdmin ? 'var(--primary-blue)' : 'var(--badge-presente-text)' }}
                >
                  {isAdmin ? 'Administrador' : 'Docente'}
                </span>
                <button
                  id="btnAuthAction"
                  type="button"
                  className="btn-theme-toggle"
                  onClick={logout}
                >
                  Sair
                </button>
              </div>
            )}
            <button
              id="btnThemeToggle"
              className="btn-theme-toggle"
              type="button"
              aria-label="Alternar tema claro/escuro"
              onClick={toggleTheme}
            >
              {theme === 'dark' ? 'Modo Claro' : 'Modo Escuro'}
            </button>
          </div>
        </div>
      </header>
      <ModalManualUsuario aberto={manualAberto} onClose={() => setManualAberto(false)} />
    </>
  );
}

