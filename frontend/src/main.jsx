import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../css/base.css';
import '../css/layout.css';
import '../css/style.css';
import '../css/tabelas.css';
import '../css/frequencia.css';
import '../css/relatorios.css';
import '../css/cadastros.css';
import '../css/agenda.css';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>
);

