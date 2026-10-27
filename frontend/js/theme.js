/**
 * SPD - Gerenciador de Temas (Dark / White Mode)
 */

export function initTheme() {
  const btnToggle = document.getElementById('btnThemeToggle');
  const savedTheme = localStorage.getItem('spd_theme') || 'light';
  
  applyTheme(savedTheme);

  if (btnToggle) {
    btnToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      const next = current === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      localStorage.setItem('spd_theme', next);
    });
  }
}

export function applyTheme(theme) {
  const btnToggle = document.getElementById('btnThemeToggle');
  if (theme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
    if (btnToggle) btnToggle.textContent = 'Modo Claro';
  } else {
    document.documentElement.removeAttribute('data-theme');
    if (btnToggle) btnToggle.textContent = 'Modo Escuro';
  }
}
