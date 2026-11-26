import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { API_BASE, authFetch, setUnauthorizedHandler } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ssoToken = params.get('sso_token');
      if (ssoToken) {
        localStorage.setItem('spd_token', ssoToken);
        params.delete('sso_token');
        const novaQuery = params.toString();
        const novaUrl = `${window.location.pathname}${novaQuery ? `?${novaQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', novaUrl);
        return ssoToken;
      }
    } catch {
      // Ignora erro de URLSearchParams em ambientes de teste sem window
    }
    return localStorage.getItem('spd_token');
  });
  const [usuario, setUsuario] = useState(() => {
    try {
      const raw = localStorage.getItem('spd_usuario');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [verificando, setVerificando] = useState(() => Boolean(localStorage.getItem('spd_token')));

  const logout = useCallback(() => {
    setToken(null);
    setUsuario(null);
    localStorage.removeItem('spd_token');
    localStorage.removeItem('spd_usuario');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  useEffect(() => {
    let cancelled = false;
    async function verificarSessao() {
      const storedToken = localStorage.getItem('spd_token');
      if (!storedToken) {
        setVerificando(false);
        return;
      }

      try {
        const res = await authFetch(`${API_BASE}/auth/me`);
        if (cancelled) return;
        if (res.ok) {
          const user = await res.json();
          setUsuario(user);
          localStorage.setItem('spd_usuario', JSON.stringify(user));
        } else {
          logout();
        }
      } catch {
        if (!cancelled) logout();
      } finally {
        if (!cancelled) setVerificando(false);
      }
    }

    verificarSessao();
    return () => {
      cancelled = true;
    };
  }, [logout]);

  async function login(emailOuSiape, senha) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailOuSiape, senha }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'E-mail/SIAPE ou senha inválidos.');
    }

    localStorage.setItem('spd_token', data.token);
    localStorage.setItem('spd_usuario', JSON.stringify(data.usuario));
    setToken(data.token);
    setUsuario(data.usuario);
    return data.usuario;
  }

  return (
    <AuthContext.Provider
      value={{
        token,
        usuario,
        verificando,
        isAuthenticated: Boolean(token && usuario),
        isAdmin: usuario?.role === 'ADMIN',
        isVisitante: usuario?.role === 'VISITANTE',
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

