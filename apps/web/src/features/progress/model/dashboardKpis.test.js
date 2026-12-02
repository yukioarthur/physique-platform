import assert from 'node:assert/strict';
import test from 'node:test';
import { dashboardHeaderPeriods, dashboardKpis, dashboardKpiDelta, dashboardSeries, parseChartDate } from './dashboardChart.js';

const range = (start, end) => ({ start: parseChartDate(start), end: parseChartDate(end) });

test('mês em andamento compara até o mesmo dia e meses encerrados usam o calendário completo', () => {
  const current = dashboardHeaderPeriods('Mensal', { Mensal: 'Novembro 2026' });
  assert.deepEqual(current.current, range('2026-11-01', '2026-11-15'));
  assert.deepEqual(current.previous, range('2026-10-01', '2026-10-15'));
  const closed = dashboardHeaderPeriods('Mensal', { Mensal: 'Outubro 2026' });
  assert.deepEqual(closed.current, range('2026-10-01', '2026-10-31'));
  assert.deepEqual(closed.previous, range('2026-09-01', '2026-09-30'));
});

test('semanas têm o mesmo comprimento e usam os totais de treino e recebimento da série', () => {
  const kpis = dashboardKpis('Semanal', { Semanal: 'Semana atual' });
  assert.deepEqual(kpis.current, range('2026-11-09', '2026-11-15'));
  assert.deepEqual(kpis.previous, range('2026-11-02', '2026-11-08'));
  for (const metric of ['Treinos', 'Financeiro']) {
    assert.equal(kpis.value[metric], dashboardSeries(metric, kpis.current).points[0].value);
  }
  assert.equal(kpis.value.Alunos, 20);
  assert.equal(dashboardKpiDelta(kpis.value.Treinos, kpis.baseline.Treinos), 22);
  assert.equal(dashboardKpiDelta(kpis.value.SemRegistro, kpis.baseline.SemRegistro), -2);
});

test('intervalo personalizado compara com o mesmo número de dias imediatamente anteriores', () => {
  const kpis = dashboardKpis('Personalizado', { start: '2026-11-07', end: '2026-11-09' });
  assert.deepEqual(kpis.current, range('2026-11-07', '2026-11-09'));
  assert.deepEqual(kpis.previous, range('2026-11-04', '2026-11-06'));
  assert.equal(kpis.value.Treinos, 25);
  assert.equal(kpis.value.Alunos, 20);
});

test('zero, falta de dados e falta de comparação são estados distintos', () => {
  const closed = dashboardKpis('Mensal', { Mensal: 'Outubro 2026' });
  assert.equal(closed.value.Fila, 0);
  assert.equal(dashboardKpiDelta(closed.value.Fila, closed.baseline.Fila), 0);
  assert.equal(dashboardKpiDelta(closed.value.Treinos, closed.baseline.Treinos), -7);
  const first = dashboardKpis('Personalizado', { start: '2025-07-28', end: '2025-07-28' });
  assert.equal(first.value.Cancelado, 0);
  assert.equal(first.baseline, null);
  assert.equal(dashboardKpiDelta(first.value.Cancelado, first.baseline?.Cancelado), null);
  const future = dashboardKpis('Personalizado', { start: '2026-11-15', end: '2026-11-16' });
  assert.equal(future.value, null);
  assert.equal(dashboardKpis('Personalizado', { start: '2026-11-16', end: '2026-11-15' }), null);
});
