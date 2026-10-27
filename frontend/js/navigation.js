/**
 * SPD - Gerenciador de Navegação em Abas
 */

import { carregarHistoricoReunioes } from './historico.js';
import { carregarModuloAgenda } from './agenda.js';
import { carregarRelatorios } from './relatorios.js';
import { carregarModuloCadastros } from './cadastros.js';

export function initNavigation() {
  const tabs = [
    {
      btnId: 'btnNavFrequencia',
      secId: 'sectionFrequencia',
      onActivate: null
    },
    {
      btnId: 'btnNavPresencas',
      secId: 'sectionPresencas',
      onActivate: carregarHistoricoReunioes
    },
    {
      btnId: 'btnNavAgenda',
      secId: 'sectionAgenda',
      onActivate: carregarModuloAgenda
    },
    {
      btnId: 'btnNavRelatorios',
      secId: 'sectionRelatorios',
      onActivate: carregarRelatorios
    },
    {
      btnId: 'btnNavCadastros',
      secId: 'sectionCadastros',
      onActivate: carregarModuloCadastros
    }
  ];

  function activateTab(tabBtnId) {
    tabs.forEach(({ btnId, secId, onActivate }) => {
      const btn = document.getElementById(btnId);
      const sec = document.getElementById(secId);
      const isActive = (btnId === tabBtnId);

      if (btn) {
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      }

      if (sec) {
        sec.classList.toggle('active', isActive);
      }

      if (isActive && typeof onActivate === 'function') {
        onActivate();
      }
    });
  }

  tabs.forEach(({ btnId }) => {
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.addEventListener('click', () => {
        activateTab(btnId);
      });
    }
  });

  // Ativa a primeira aba (Cadastrar Frequência) por padrão ao iniciar
  activateTab('btnNavFrequencia');
}
