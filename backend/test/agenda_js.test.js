import { describe, it, expect } from 'vitest';

/**
 * Função utilitária de normalização de datas extraída da lógica de app.js
 */
function normalizarDataParaIso(dataVal) {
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
 * Simula a lógica de transição de mês da agenda
 */
function calcularTransicaoMes(mesAtual, anoAtual, delta) {
  let novoMes = mesAtual + delta;
  let novoAno = anoAtual;

  if (novoMes < 0) {
    novoMes = 11;
    novoAno--;
  } else if (novoMes > 11) {
    novoMes = 0;
    novoAno++;
  }

  return { mes: novoMes, ano: novoAno };
}

/**
 * Simula o cálculo da grade de células do calendário
 */
function calcularGradeDias(ano, mes) {
  const primeiroDiaSemana = new Date(ano, mes, 1).getDay(); // 0 = Domingo
  const totalDiasMes = new Date(ano, mes + 1, 0).getDate();
  const totalDiasMesAnterior = new Date(ano, mes, 0).getDate();

  const celulas = [];

  // Dias do mês anterior
  for (let i = primeiroDiaSemana - 1; i >= 0; i--) {
    celulas.push({
      dia: totalDiasMesAnterior - i,
      tipo: 'outside-prev'
    });
  }

  // Dias do mês atual
  for (let d = 1; d <= totalDiasMes; d++) {
    const mesFmt = String(mes + 1).padStart(2, '0');
    const diaFmt = String(d).padStart(2, '0');
    celulas.push({
      dia: d,
      dataIso: `${ano}-${mesFmt}-${diaFmt}`,
      tipo: 'current'
    });
  }

  // Dias do mês posterior (para fechar semanas completas em múltiplos de 7)
  const celulasAtuais = primeiroDiaSemana + totalDiasMes;
  const celulasRestantes = (celulasAtuais % 7 === 0) ? 0 : 7 - (celulasAtuais % 7);

  for (let j = 1; j <= celulasRestantes; j++) {
    celulas.push({
      dia: j,
      tipo: 'outside-next'
    });
  }

  return {
    primeiroDiaSemana,
    totalDiasMes,
    totalCelulas: celulas.length,
    celulas
  };
}

describe('Fase 3 - Lógica JavaScript da Agenda e do Calendário', () => {
  describe('normalizarDataParaIso', () => {
    it('deve normalizar data em formato ISO completo com timestamp', () => {
      expect(normalizarDataParaIso('2026-10-26T14:30:00.000Z')).toBe('2026-10-26');
    });

    it('deve manter data que já está no formato YYYY-MM-DD', () => {
      expect(normalizarDataParaIso('2026-05-15')).toBe('2026-05-15');
    });

    it('deve converter data no padrão brasileiro DD/MM/AAAA para YYYY-MM-DD', () => {
      expect(normalizarDataParaIso('26/10/2026')).toBe('2026-10-26');
      expect(normalizarDataParaIso('05/02/2026')).toBe('2026-02-05');
    });

    it('deve retornar vazio se a data for nula ou indefinida', () => {
      expect(normalizarDataParaIso(null)).toBe('');
      expect(normalizarDataParaIso(undefined)).toBe('');
      expect(normalizarDataParaIso('')).toBe('');
    });
  });

  describe('Navegação e Transição de Meses', () => {
    it('deve avançar corretamente para o próximo mês dentro do mesmo ano', () => {
      const resultado = calcularTransicaoMes(4, 2026, 1); // Maio -> Junho
      expect(resultado).toEqual({ mes: 5, ano: 2026 });
    });

    it('deve avançar de Dezembro (11) para Janeiro (0) do ano seguinte', () => {
      const resultado = calcularTransicaoMes(11, 2026, 1);
      expect(resultado).toEqual({ mes: 0, ano: 2027 });
    });

    it('deve retroceder de Janeiro (0) para Dezembro (11) do ano anterior', () => {
      const resultado = calcularTransicaoMes(0, 2026, -1);
      expect(resultado).toEqual({ mes: 11, ano: 2025 });
    });
  });

  describe('Cálculo da Grade Mensal do Calendário', () => {
    it('deve calcular corretamente a grade de Outubro de 2026', () => {
      // 01/10/2026 é uma Quinta-feira (índice 4: Dom=0, Seg=1, Ter=2, Qua=3, Qui=4)
      // Outubro tem 31 dias.
      const grade = calcularGradeDias(2026, 9); // mês 9 = Outubro (0-indexed)

      expect(grade.primeiroDiaSemana).toBe(4); // Quinta-feira
      expect(grade.totalDiasMes).toBe(31);
      // Total de células deve ser múltiplo exato de 7 (ex: 35)
      expect(grade.totalCelulas % 7).toBe(0);
      expect(grade.totalCelulas).toBe(35); // 4 dias de Setembro + 31 dias de Outubro + 0 de Novembro

      // Primeiro dia do mês corrente deve bater com 01/10/2026
      const primeiroDiaAtual = grade.celulas.find(c => c.tipo === 'current');
      expect(primeiroDiaAtual.dataIso).toBe('2026-10-01');
      expect(primeiroDiaAtual.dia).toBe(1);
    });

    it('deve calcular corretamente meses com transição de 42 células', () => {
      // Maio de 2026: 01/05/2026 é Sexta-feira (índice 5), 31 dias -> 5 + 31 = 36 células -> precisa de 6 para 42
      const grade = calcularGradeDias(2026, 4); // Maio
      expect(grade.totalCelulas).toBe(42);
      expect(grade.totalCelulas % 7).toBe(0);
    });
  });

  describe('Agrupamento de Reuniões por Data', () => {
    it('deve associar reuniões à sua data correspondente', () => {
      const reunioesMock = [
        { id: 1, numero: 30, tipo: 'ORDINARIA', data: '2026-10-05', horario: '09:00', status: 'CONCLUIDA' },
        { id: 2, numero: 31, tipo: 'EXTRAORDINARIA', data: '2026-10-15', horario: '14:30', status: 'AGENDADA' },
        { id: 3, numero: 32, tipo: 'ORDINARIA', data: '2026-10-15', horario: '16:00', status: 'AGENDADA' }
      ];

      const mapa = new Map();
      reunioesMock.forEach(r => {
        const iso = normalizarDataParaIso(r.data);
        if (!mapa.has(iso)) mapa.set(iso, []);
        mapa.get(iso).push(r);
      });

      expect(mapa.get('2026-10-05')).toHaveLength(1);
      expect(mapa.get('2026-10-15')).toHaveLength(2);
      expect(mapa.has('2026-10-20')).toBe(false);
    });
  });
});
