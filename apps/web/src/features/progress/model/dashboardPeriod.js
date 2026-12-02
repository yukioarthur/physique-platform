import { parseChartDate } from './dashboardChart.js';

const day = 86_400_000;
const iso = time => new Date(time).toISOString().slice(0, 10);
const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const todayFormat = new Intl.DateTimeFormat('en', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
export function dashboardToday() {
  const parts = Object.fromEntries(todayFormat.formatToParts(new Date()).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function dashboardMonths(today = dashboardToday()) {
  const date = new Date(parseChartDate(today));
  return Array.from({ length: 12 }, (_, index) => {
    const time = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - index, 1);
    const text = monthFormat.format(time).replace(' de ', ' ');
    return { value: iso(time).slice(0, 7), label: text[0].toUpperCase() + text.slice(1) };
  });
}

export function dashboardPeriod(period, interval, today = dashboardToday()) {
  if (period === 'Personalizado') {
    if (!interval.start || !interval.end || interval.start > interval.end) return null;
    const start = parseChartDate(interval.start), end = parseChartDate(interval.end);
    return Number.isFinite(start) && Number.isFinite(end)
      ? { start: interval.start, end: interval.end, comparison: 'INTERVALO' } : null;
  }
  const now = parseChartDate(today);
  if (period === 'Semanal') {
    const offset = interval.Semanal === 'Semana anterior' ? 7 : 0;
    const weekday = (new Date(now).getUTCDay() + 6) % 7;
    return { start: iso(now - (weekday + offset) * day),
      end: iso(offset ? now - (weekday + 1) * day : now), comparison: 'SEMANAL' };
  }
  if (!/^\d{4}-\d{2}$/.test(interval.Mensal || '')) return null;
  const start = interval.Mensal + '-01';
  const date = new Date(parseChartDate(start));
  if (!Number.isFinite(date.getTime()) || iso(date).slice(0, 7) !== interval.Mensal) return null;
  const end = Math.min(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) - day, now);
  return end >= date.getTime() ? { start, end: iso(end), comparison: 'MENSAL' } : null;
}

export function dashboardPreset(mode, end, first) {
  const anchor = parseChartDate(end);
  if (!Number.isFinite(anchor)) return null;
  if (mode === 'all') return first && first <= end ? { start: first, end } : null;
  if (mode === 'weeks' || mode === 'four-weeks')
    return { start: iso(anchor - ((mode === 'weeks' ? 6 : 4) * 7 - 1) * day), end };
  const months = { month: 1, quarter: 3, semester: 6, year: 12 }[mode];
  if (!months) return null;
  const date = new Date(anchor);
  return { start: iso(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - months + 1, 1)), end };
}

export function dashboardKpiValues(data) {
  if (!data) return null;
  const values = row => ({ Alunos: row.alunos, Treinos: row.treinosConcluidos, SemRegistro: row.semRegistro,
    Fila: row.fila, Financeiro: row.recebido, AReceber: row.aReceber, Cancelado: row.cancelado });
  return { current: { start: parseChartDate(data.atual.inicio), end: parseChartDate(data.atual.fim) },
    previous: { start: parseChartDate(data.anterior.inicio), end: parseChartDate(data.anterior.fim) },
    value: values(data.atual.indicadores), baseline: values(data.anterior.indicadores) };
}
