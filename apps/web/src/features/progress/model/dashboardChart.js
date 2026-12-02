const day = 86_400_000;
const week = 7 * day;
const latest = Date.UTC(2026, 10, 15);
const first = latest - 67 * week;
const firstDay = first - 6 * day;
export const parseChartDate = date => Date.parse(date + 'T00:00:00Z');
const fullDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' });
const pointDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const monthDate = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' });
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

export const chartMetrics = {
  Treinos: { title: 'Evolução de treinos concluídos', unit: 'Sessões concluídas', format: number },
  Alunos: { title: 'Evolução de alunos ativos', unit: 'Alunos ativos no fechamento', format: number },
  Financeiro: { title: 'Evolução financeira', unit: 'Recebimentos em reais', format: money },
};
export const chartPeriods = [
  ['weeks', 'Últimas 6 semanas'], ['four-weeks', 'Últimas 4 semanas'], ['month', 'Último mês'], ['quarter', 'Último trimestre'],
  ['semester', 'Último semestre'], ['year', 'Último ano'], ['all', 'Desde o começo'], ['custom', 'Personalizado'],
];
export const chartDates = { start: first, end: latest };

// A série ilustrativa mantém as seis observações do wireframe e oferece histórico datado para os filtros.
const demoWeeks = Array.from({ length: 68 }, (_, index) => ({
  date: first + index * week,
  Treinos: [33, 51, 41, 57, 50, 72][index - 62] ?? 20 + Math.floor(index / 4) + (index * 13 % 29),
  Alunos: [12, 14, 14, 17, 18, 20][index - 62] ?? 8 + Math.floor(index / 6) + (index * 3 % 4),
  Financeiro: 100 * ([29, 38, 34, 51, 47, 63][index - 62] ?? 16 + Math.floor(index / 4) + (index * 19 % 27)),
  Fila: (index + 3) % 4,
  SemRegistro: 2 + (index * 3 % 5),
  AReceber: 840 + (index * 140 % 840),
  Cancelado: index % 5 * 210,
}));

const monthlyEnds = {
  'Novembro 2026': latest,
  'Outubro 2026': Date.UTC(2026, 9, 31),
  'Setembro 2026': Date.UTC(2026, 8, 30),
};

export function dashboardHeaderPeriods(period, interval) {
  if (period === 'Personalizado') {
    const start = parseChartDate(interval.start);
    const end = parseChartDate(interval.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return null;
    return { current: { start, end }, previous: { start: start - (end - start + day), end: start - day } };
  }

  if (period === 'Semanal') {
    const end = interval.Semanal === 'Semana anterior' ? latest - week : latest;
    return { current: { start: end - 6 * day, end }, previous: { start: end - 13 * day, end: end - week } };
  }

  const end = monthlyEnds[interval.Mensal] ?? latest;
  const date = new Date(end);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const start = Date.UTC(year, month, 1);
  const previousEnd = end === latest
    ? Date.UTC(year, month - 1, Math.min(date.getUTCDate(), new Date(start - day).getUTCDate()))
    : start - day;
  return { current: { start, end }, previous: { start: Date.UTC(year, month - 1, 1), end: previousEnd } };
}

const dailyShare = (total, dayIndex) => Math.floor(total / 7) + (dayIndex < total % 7 ? 1 : 0);

function dashboardTotals({ start, end }) {
  if (start < firstDay || end > latest) return null;
  const totals = { Treinos: 0, Financeiro: 0, Cancelado: 0 };
  // Distribui os totais da série ilustrativa pelos dias para preservar a soma em recortes personalizados.
  for (let time = start; time <= end; time += day) {
    const index = Math.floor((time - firstDay) / week);
    const row = demoWeeks[index];
    const offset = (time - firstDay) / day % 7;
    totals.Treinos += dailyShare(row.Treinos, offset);
    totals.Financeiro += dailyShare(row.Financeiro, offset);
    totals.Cancelado += dailyShare(row.Cancelado, offset);
  }
  const { Alunos, Fila, SemRegistro, AReceber } = demoWeeks[Math.floor((end - firstDay) / week)];
  return { ...totals, Alunos, Fila, SemRegistro, AReceber };
}

export function dashboardKpis(period, interval) {
  const periods = dashboardHeaderPeriods(period, interval);
  return periods ? { ...periods, value: dashboardTotals(periods.current), baseline: dashboardTotals(periods.previous) } : null;
}

export function dashboardKpiDelta(value, baseline) {
  return value == null || baseline == null ? null : value - baseline;
}

function cutoff(period, interval) {
  return Math.min(latest, dashboardHeaderPeriods(period, interval)?.current.end ?? latest);
}

export function dashboardRange(mode, custom, dashboardPeriod, dashboardInterval) {
  if (mode === 'custom') {
    return { start: parseChartDate(custom.start), end: parseChartDate(custom.end) };
  }
  const anchor = cutoff(dashboardPeriod, dashboardInterval);
  if (mode === 'all') return { start: first, end: anchor };
  if (mode === 'weeks' || mode === 'four-weeks') {
    const weeks = mode === 'weeks' ? 6 : 4;
    return { start: anchor - weeks * week + day, end: anchor };
  }
  const months = { month: 1, quarter: 3, semester: 6, year: 12 }[mode];
  const date = new Date(anchor);
  const month = date.getUTCMonth() - months + 1;
  return { start: Date.UTC(date.getUTCFullYear(), month, 1), end: anchor };
}

export function dashboardSeries(metric, range) {
  const rows = demoWeeks.filter(row => row.date >= range.start && row.date <= range.end);
  const grouping = rows.length <= 7 ? 'week' : rows.length > 54 ? 'quarter' : 'month';
  const groups = new Map();
  for (const row of rows) {
    const date = new Date(row.date);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    const quarter = Math.floor(month / 3);
    const id = grouping === 'week' ? row.date : Date.UTC(year, grouping === 'quarter' ? quarter * 3 : month, 1);
    const label = grouping === 'week' ? pointDate.format(id).replace(' de ', ' ')
      : grouping === 'month' ? monthDate.format(id).replace(' de ', ' ') : `T${quarter + 1}/${String(year).slice(2)}`;
    const previous = groups.get(id);
    const bucketEnd = Date.UTC(year, grouping === 'quarter' ? quarter * 3 + 3 : month + 1, 0);
    const start = previous?.start ?? row.date;
    groups.set(id, {
      id, label, start: grouping === 'week' ? start - 6 * day : start, end: row.date,
      partial: grouping !== 'week' && (start - id >= week || bucketEnd - row.date >= week),
      value: metric === 'Alunos' ? row[metric] : (previous?.value ?? 0) + row[metric],
    });
  }
  return { grouping, points: [...groups.values()] };
}

export function chartScale(points, max) {
  const largest = Math.max(1, ...points.map(point => point.value));
  const complete = points.filter(point => !point.partial);
  const step = 10 ** Math.floor(Math.log10(largest / 4));
  const tick = Math.max(1, Math.ceil(largest / 4 / step) * step);
  return {
    max: max ?? tick * 4,
    average: complete.length > 1 ? complete.reduce((sum, point) => sum + point.value, 0) / complete.length : null,
  };
}

export const formatChartDate = fullDate.format;
export const chartTick = (value, metric) => metric === 'Financeiro' ? compact.format(value) : number.format(value);
