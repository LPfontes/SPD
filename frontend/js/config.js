/**
 * SPD - Configurações de API e Funções Utilitárias Globais
 */

// Configuração da URL da API: aponta para a porta 3000 quando em ambiente local desacoplado (ex: porta 5000)
export const BACKEND_BASE = (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && window.location.port !== '3000')
  ? 'http://localhost:3000'
  : '';

export const API_BASE = BACKEND_BASE ? `${BACKEND_BASE}/api` : '/api';

/**
 * Converte qualquer caminho de arquivo de upload para a URL completa acessível no servidor
 */
export function formatarUrlUpload(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  let pathLimpo = url.trim();
  if (!pathLimpo.startsWith('/')) {
    pathLimpo = `/${pathLimpo}`;
  }
  if (!pathLimpo.startsWith('/uploads/')) {
    pathLimpo = `/uploads${pathLimpo}`;
  }
  return `${BACKEND_BASE}${pathLimpo}`;
}

/**
 * Sanitiza texto para evitar XSS
 */
export function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Normaliza qualquer formato de data retornado pelo backend para YYYY-MM-DD
 */
export function normalizarDataParaIso(dataVal) {
  if (!dataVal) return '';
  const str = dataVal.toString().trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const matchBr = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (matchBr) {
    const [, dia, mes, ano] = matchBr;
    return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
  }
  return str;
}

/**
 * Formata data ISO (YYYY-MM-DD) para padrão brasileiro dia/mês/ano (DD/MM/AAAA)
 */
export function formatarDataParaBr(isoOuBr) {
  if (!isoOuBr) return '';
  const trimmed = String(isoOuBr).trim();
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) {
    const [d, m, y] = trimmed.split('/');
    return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
  }
  const match = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    const [, ano, mes, dia] = match;
    return `${dia.padStart(2, '0')}/${mes.padStart(2, '0')}/${ano}`;
  }
  const d = new Date(isoOuBr);
  if (!isNaN(d.getTime())) {
    const dia = String(d.getDate()).padStart(2, '0');
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    return `${dia}/${mes}/${d.getFullYear()}`;
  }
  return trimmed;
}

export function formatarData(dataIso) {
  if (!dataIso) return '-';
  return formatarDataParaBr(dataIso);
}

/**
 * Aplica máscara DD/MM/AAAA em um campo de texto de data
 */
export function aplicarMascaraData(input) {
  if (!input) return;
  input.addEventListener('input', (e) => {
    let v = e.target.value.replace(/\D/g, '');
    if (v.length > 8) v = v.slice(0, 8);

    if (v.length > 4) {
      v = `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4)}`;
    } else if (v.length > 2) {
      v = `${v.slice(0, 2)}/${v.slice(2)}`;
    }
    e.target.value = v;
  });
}
