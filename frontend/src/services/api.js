/**
 * SPD - Configurações de API, Autenticação HTTP e Formatadores Utilitários
 */

export const BACKEND_BASE =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
  window.location.port !== '3000' &&
  window.location.port !== '5000'
    ? 'http://localhost:3000'
    : '';

export const API_BASE = BACKEND_BASE ? `${BACKEND_BASE}/api` : '/api';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export async function authFetch(url, options = {}) {
  const token = localStorage.getItem('spd_token');
  const headers = { ...options.headers };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (!headers['Content-Type'] && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, { ...options, headers });

  if (response.status === 401 && typeof unauthorizedHandler === 'function') {
    unauthorizedHandler();
  }

  return response;
}

export function formatarUrlUpload(url) {
  if (!url) return '';
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('blob:') ||
    url.startsWith('data:')
  ) {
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

export function aplicarMascaraDataValor(valor) {
  let v = String(valor || '').replace(/\D/g, '');
  if (v.length > 8) v = v.slice(0, 8);
  if (v.length > 4) {
    v = `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4)}`;
  } else if (v.length > 2) {
    v = `${v.slice(0, 2)}/${v.slice(2)}`;
  }
  return v;
}

export function aplicarMascaraHora24(valor) {
  let v = String(valor || '').replace(/\D/g, '');
  if (v.length > 4) v = v.slice(0, 4);
  if (v.length >= 1) {
    const h1 = Number(v[0]);
    if (h1 > 2) v = `0${v}`.slice(0, 4);
  }
  if (v.length >= 2) {
    const hh = Number(v.slice(0, 2));
    if (hh > 23) v = `23${v.slice(2)}`;
  }
  if (v.length >= 3) {
    const m1 = Number(v[2]);
    if (m1 > 5) v = `${v.slice(0, 2)}5${v.slice(3)}`;
  }
  if (v.length > 2) {
    return `${v.slice(0, 2)}:${v.slice(2)}`;
  }
  return v;
}

export function formatarHora24(horario) {
  if (!horario) return '';
  const str = String(horario).trim();
  const matchAmPm = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
  if (matchAmPm) {
    let h = parseInt(matchAmPm[1], 10);
    const m = matchAmPm[2];
    const ampm = matchAmPm[3].toUpperCase();
    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${m}`;
  }
  const match24 = str.match(/^(\d{1,2})[hH:](\d{2})?/);
  if (match24) {
    const h = Math.min(23, Math.max(0, parseInt(match24[1], 10)));
    const m = Math.min(59, Math.max(0, parseInt(match24[2] || '00', 10)));
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  return str.slice(0, 5);
}

