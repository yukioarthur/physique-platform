import React, { useState } from 'react';
import { Icon, Notice } from '../../../shared/ui/PortalUI.jsx';
import { chartMetrics, chartPeriods, chartScale, chartTick, parseChartDate, formatChartDate } from '../model/dashboardChart.js';
import { dashboardPreset } from '../model/dashboardPeriod.js';
import StudentFlowPlot from './StudentFlowPlot.jsx';

const bucketLabels = { day: 'Dia', week: 'Semana', month: 'Mês', quarter: 'Trimestre', year: 'Ano' };
const dateLabel = point => point.start === point.end ? formatChartDate(point.end) : `${formatChartDate(point.start)} a ${formatChartDate(point.end)}`;

export function TrendPlot({ points, unit, format, formatTick, max, grouping = 'week', showTable = true, compare = false }) {
  const [activeId, setActiveId] = useState(null);
  const scale = chartScale(points, max);
  const active = points.find(point => point.id === activeId) ?? points.at(-1);
  const asHeight = value => 100 * value / scale.max + '%';
  if (!active) return <p className="portal-empty">Sem registros no período selecionado.</p>;
  const showAverage = scale.average !== null;
  const isBelow = point => showAverage && !point.partial && point.value < scale.average;
  const previous = points[points.indexOf(active) - 1];
  const change = compare && previous && !previous.partial && !active.partial ? active.value - previous.value : null;
  return <figure className="trend-figure" aria-label={unit}>
    <div className="trend-summary row between" aria-live="polite">
      <div><strong>{format(active.value)}</strong> <span>{unit}</span>
        {change !== null && <span className="trend-comparison">{change === 0
          ? 'Igual ao período anterior'
          : `${format(Math.abs(change))} a ${change > 0 ? 'mais' : 'menos'} que no período anterior`}</span>}
      </div>
      <span>{dateLabel(active)}{active.partial && ' · Período parcial'}{isBelow(active) && <strong className="trend-below-text"> · Abaixo da média</strong>}</span>
    </div>
    <div className="trend-chart" style={{ '--points': points.length }}>
      <div className="trend-axis" aria-hidden="true">{[0, 1, 2, 3, 4].map(tick => <span key={tick} style={{ bottom: tick * 25 + '%' }}>{formatTick(tick * scale.max / 4)}</span>)}</div>
      <div className="trend-plot" role="group" aria-label="Valores por período">
        {showAverage && <div className="trend-average" aria-hidden="true" style={{ bottom: asHeight(scale.average) }} />}
        {points.map(point => {
          const below = isBelow(point);
          return <button type="button" key={point.id} className="trend-point" data-below={below} data-partial={point.partial}
            aria-pressed={active.id === point.id} aria-label={`${dateLabel(point)}, ${format(point.value)}${point.partial ? ', período parcial' : ''}${below ? ', abaixo da média' : ''}`}
            onClick={() => setActiveId(point.id)} style={{ '--value': asHeight(point.value) }}>
            <span className="trend-bar" aria-hidden="true" />
            <span className="trend-value" aria-hidden="true">{formatTick(point.value)}</span>
          </button>;
        })}
      </div>
      <div className="trend-dates" aria-hidden="true">{points.map(point => <span key={point.id}>{point.label}</span>)}</div>
    </div>
    <figcaption className="trend-legend">
      {showAverage && <><span><i className="trend-dash" /> Média de {format(scale.average)} por {bucketLabels[grouping].toLowerCase()}</span><span><i className="trend-diamond" /> Abaixo da média</span></>}
      {points.some(point => point.partial) && <span><i className="trend-partial" /> Período parcial, fora da média</span>}
      {showTable && <details className="trend-data">
        <summary>Ver dados <Icon name="chevron" size={13} /></summary>
        <div className="portal-table-wrap"><table className="portal-table">
          <thead><tr><th scope="col">{bucketLabels[grouping]}</th><th scope="col">Período dos registros</th><th scope="col">{unit}</th></tr></thead>
          <tbody>{points.map(point => <tr key={point.id}><th scope="row">{point.label}</th><td>{dateLabel(point)}</td><td>{format(point.value)}</td></tr>)}</tbody>
        </table></div>
      </details>}
    </figcaption>
  </figure>;
}

export default function DashboardChart({ range, data, busy, error, onRange, onPortfolio }) {
  const [metric,setMetric]=useState('Treinos');
  const rangeKey = range ? `${range.start}:${range.end}` : '';
  const [selection, setSelection] = useState({ key: '', mode: 'dashboard' });
  const mode = selection.key === rangeKey ? selection.mode : 'dashboard';
  const [dates, setDates] = useState({ start: '', end: '' });
  const grouping = { DIA: 'day', SEMANA: 'week', MES: 'month', ANO: 'year' }[data?.agrupamento] || 'week';
  const points = data?.evolucao.map(point => {
    const start = parseChartDate(point.inicio), end = parseChartDate(point.fim);
    const label = grouping === 'year' ? String(new Date(start).getUTCFullYear()) : formatChartDate(start).slice(0, 5);
    return { id: point.inicio, label, start, end, value: point.treinos, partial: point.parcial,
      newcomers:point.novosAlunos,losses:point.alunosPerdidos,period:`${formatChartDate(start)} a ${formatChartDate(end)}` };
  }) || [];
  const { title, unit, format } = chartMetrics.Treinos;
  const validDates = dates.start && dates.end && dates.start <= dates.end;
  const applyRange = (next, nextMode) => {
    if (!next) return;
    setSelection({ key: `${next.start}:${next.end}`, mode: nextMode });
    onRange(next);
  };
  const selectPeriod = value => {
    if (value === 'custom') {
      setDates({ start: range?.start || '', end: range?.end || '' });
      setSelection({ key: rangeKey, mode: value });
    } else if (value === 'dashboard') setSelection({ key: rangeKey, mode: value });
    else applyRange(dashboardPreset(value, range?.end, metric==='Alunos'?data?.primeiroVinculo:data?.primeiroRegistro), value);
  };
  return <section className="portal-panel stack dashboard-chart lit-panel" data-metric={metric} aria-busy={busy}>
    <header className="trend-header">
      <div><h2>{metric==='Treinos'?title:'Fluxo de alunos'}</h2><p className="muted small">{metric==='Treinos'?unit:'Novos alunos e perdas registradas'}{points.length > 0 && ` por ${bucketLabels[grouping].toLowerCase()}`}</p></div>
      <div className="trend-controls">
        <div className="portal-tabs compact" role="group" aria-label="Indicador do gráfico">
          <button type="button" aria-pressed={metric==='Treinos'} onClick={()=>setMetric('Treinos')}>Treinos</button>
          <button type="button" aria-pressed={metric==='Alunos'} disabled={!data?.atual.indicadores.fluxoAlunos} onClick={()=>setMetric('Alunos')}>Alunos</button>
          <button type="button" disabled title="Consulte os movimentos em Gerenciar valores" data-domain="finance">Financeiro</button>
        </div>
        <label className="trend-period"><Icon name="calendar" /><select className="portal-select" aria-label="Período do gráfico" value={mode} disabled={!range} onChange={event => selectPeriod(event.target.value)}>
          <option value="dashboard">Período do painel</option>
          {chartPeriods.map(([value, label]) => <option key={value} value={value} disabled={value === 'all' && !(metric==='Alunos'?data?.primeiroVinculo:data?.primeiroRegistro)}>{label}</option>)}
        </select></label>
      </div>
    </header>
    {mode === 'custom' && <form className="trend-custom row" onSubmit={event => { event.preventDefault(); if (validDates) applyRange(dates, 'custom'); }}>
      <label className="professional-field">De<input type="date" aria-label="Início do período do gráfico" required value={dates.start} onChange={event => setDates({ ...dates, start: event.target.value })} /></label>
      <label className="professional-field">Até<input type="date" aria-label="Fim do período do gráfico" required min={dates.start} value={dates.end} onChange={event => setDates({ ...dates, end: event.target.value })} /></label>
      <button className="btn tonal" type="submit" disabled={!validDates}>Aplicar</button>
    </form>}
    <div className="row between trend-sample"><Notice>{metric==='Treinos'?'Execuções registradas':'Vínculos registrados'}</Notice>{range
      ? <span>{formatChartDate(parseChartDate(range.start))} a {formatChartDate(parseChartDate(range.end))}</span>
      : <span>Selecione um intervalo válido no cabeçalho.</span>}</div>
    {busy && <p role="status">Consultando registros…</p>}
    {error && <p className="portal-empty">Gráfico indisponível. Use a opção de tentar novamente nos indicadores.</p>}
    {data && metric==='Treinos' && <>
      {!data.atual.indicadores.treinosConcluidos && <p className="portal-empty">Nenhum treino finalizado neste período.</p>}
      <TrendPlot key={rangeKey} points={points} unit={unit} format={format.format} formatTick={value => chartTick(value, 'Treinos')} grouping={grouping} compare />
    </>}
    {data&&metric==='Alunos'&&<StudentFlowPlot points={points} summary={data.atual.indicadores.fluxoAlunos} previous={data.anterior.indicadores.fluxoAlunos}/>}
    <div className="row"><button className="btn quiet" type="button" onClick={onPortfolio}>Ver acompanhamento da carteira <Icon name="arrow" /></button></div>
  </section>;
}
