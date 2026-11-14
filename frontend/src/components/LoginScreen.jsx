import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setErro('');
    setCarregando(true);
    try {
      await login(email.trim(), senha);
    } catch (err) {
      setErro(err.message || 'Falha ao realizar login.');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <section id="modalLogin" className="login-screen" aria-label="Tela de Login">
      <div className="login-card">
        <div className="login-header">
          <h2 className="login-title">SPD &mdash; Acesso ao Sistema</h2>
          <p className="login-subtitle">
            Entre com suas credenciais de Administrador ou Docente para acessar o sistema.
          </p>
        </div>
        <form id="formLoginModal" className="login-form" onSubmit={handleSubmit}>
          <div className="filtro-form-group">
            <label className="filtro-field-label" htmlFor="inputLoginEmail">
              E-mail ou SIAPE
            </label>
            <input
              type="text"
              id="inputLoginEmail"
              className="filtro-field-input"
              placeholder="ex: docente@ufpb.br ou 1234567"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="filtro-form-group">
            <label className="filtro-field-label" htmlFor="inputLoginSenha">
              Senha
            </label>
            <input
              type="password"
              id="inputLoginSenha"
              className="filtro-field-input"
              placeholder="Sua senha"
              required
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
          </div>
          {erro && (
            <div id="loginErrorMsg" className="login-error-box" role="alert">
              {erro}
            </div>
          )}
          <button
            type="submit"
            id="btnSubmitLogin"
            className="btn-primary login-submit-btn"
            disabled={carregando}
          >
            {carregando ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </div>
    </section>
  );
}

