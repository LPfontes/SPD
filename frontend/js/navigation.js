/**
 * SPD - Gerenciador de Navegação em Abas
 */

import { carregarHistoricoReunioes } from './historico.js';
import { carregarModuloAgenda } from './agenda.js';
import { carregarRelatorios } from './relatorios.js';
import { carregarModuloCadastros } from './cadastros.js';
import { carregarSelectDocentes, carregarListaUsuarios, carregarMinhasFaltas, carregarReunioesAgendadasDocente } from './auth.js';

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
    },
    {
      btnId: 'btnNavUsuarios',
      secId: 'sectionUsuarios',
      onActivate: () => {
        carregarSelectDocentes();
        carregarListaUsuarios();
      }
    },
    {
      btnId: 'btnNavMinhaFrequencia',
      secId: 'sectionMinhaFrequencia',
      onActivate: carregarMinhasFaltas
    },
    {
      btnId: 'btnNavReunioesAgendadas',
      secId: 'sectionReunioesAgendadas',
      onActivate: carregarReunioesAgendadasDocente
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
        sec.style.display = isActive ? 'block' : 'none';
      }

      if (isActive && typeof onActivate === 'function') {
        onActivate();
      }
    });
  }

  if (typeof window !== 'undefined') {
    window.activateTab = activateTab;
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
