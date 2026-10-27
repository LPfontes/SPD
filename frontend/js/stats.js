/**
 * SPD - Carregamento de Estatísticas do Painel Superior
 */

import { API_BASE } from './config.js';
import { state } from './state.js';

export async function carregarEstatisticas() {
  try {
    // 1. Docentes
    const resDocentes = await fetch(`${API_BASE}/docentes`);
    if (resDocentes.ok) {
      const docs = await resDocentes.json();
      state.docentesList = docs;
      const el = document.getElementById('statTotalDocentes');
      if (el) el.textContent = docs.length;
    }

    // 2. Reuniões Concluídas
    const resReunioes = await fetch(`${API_BASE}/reunioes?status=CONCLUIDA`);
    if (resReunioes.ok) {
      const reunioes = await resReunioes.json();
      const el = document.getElementById('statReunioesConcluidas');
      if (el) el.textContent = reunioes.length;
    }

    // 3. Indicadores de Risco de Perda de Mandato
    const resIndices = await fetch(`${API_BASE}/indices`);
    if (resIndices.ok) {
      const indices = await resIndices.json();
      state.indicesList = indices;
      const emRisco = indices.filter((i) => i.alerta_perda_mandato);
      const el = document.getElementById('statDocentesRisco');
      if (el) el.textContent = emRisco.length;
    }
  } catch (err) {
    console.warn('Erro ao carregar estatísticas do backend:', err.message);
  }
}
