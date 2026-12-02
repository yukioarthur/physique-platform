import React, { useCallback, useMemo, useState } from 'react';
import { Avatar } from '../../../shared/ui/presentation.jsx';
import { Icon, Notice } from '../../../shared/ui/PortalUI.jsx';
import DashboardChart from './DashboardChart.jsx';
import { usePanelQuery } from '../model/usePanelQuery.js';
import { PanelBlock as Block, DashboardPending, DashboardPortfolio, DashboardRanking, DashboardRecent } from './DashboardCollections.jsx';
import { dashboardKpiDelta, formatChartDate, parseChartDate } from '../model/dashboardChart.js';
import { dashboardPeriod, dashboardKpiValues, dashboardToday } from '../model/dashboardPeriod.js';
import ErrorFeedback from '../../../shared/ui/Feedback.jsx';
import { ProposalsPanel } from '../../proposals';
import { FinanceManager } from '../../finance';
import { StudentFlowSummary } from './StudentFlowPlot.jsx';
const headlineMetrics = [
  { key: 'Alunos', label: 'Alunos e treinos', icon: 'users', detail: 'Carteira ativa até o fechamento' },
  { key: 'Treinos', label: 'Treinos concluídos', icon: 'circleCheck' },
  { key: 'Fila', label: 'Alunos na fila', icon: 'list', detail: 'Solicitações de alunos no fechamento', neutral: true },
  { key: 'SemRegistro', label: 'Sem registro', icon: 'clock', detail: 'Há 7 dias ou mais no fechamento', tone: 'warning', lowerIsBetter: true },
];
const financialMetrics = [
  { key: 'Financeiro', count: 'alunosRecebido', label: 'Recebido', icon: 'cashIn', tone: 'positive' },
  { key: 'AReceber', count: 'alunosAReceber', label: 'A receber', icon: 'clock', tone: 'warning', detail: 'Saldo no fechamento', neutral: true },
  { key: 'Cancelado', count: 'alunosCancelado', label: 'Cancelado', icon: 'circleClose', tone: 'negative', lowerIsBetter: true },
];
const amount = new Intl.NumberFormat('pt-BR');
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const datesLabel = ({ start, end }) => `${formatChartDate(start)} a ${formatChartDate(end)}`;
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('');

function KpiTrend({ metric, value, baseline, format }) {
  const delta = dashboardKpiDelta(value, baseline);
  if (delta === null) return <small className="dashboard-kpi-trend"><Icon name="minus" size={13} />{value == null ? 'Sem dados' : 'Sem comparação'}</small>;
  if (delta === 0) return <small className="dashboard-kpi-trend"><Icon name="minus" size={13} />Sem variação</small>;
  const up = delta > 0;
  const tone = metric.neutral ? undefined : up === Boolean(metric.lowerIsBetter) ? 'negative' : 'positive';
  return <small className="dashboard-kpi-trend" data-tone={tone}><Icon name={up ? 'trendUp' : 'trendDown'} size={14} />
    <span><span className="visually-hidden">{up ? 'Alta de ' : 'Queda de '}</span>{up ? '+' : '−'}{format.format(Math.abs(delta))}</span>
  </small>;
}

export function PortalDashboard({ api, onAuthError, period, interval, onRange, onNavigate, onOpenStudent, onCreate, onPortfolioChanged, onGuard }) {
  const [revision, setRevision] = useState(0);
  const [financeOpen,setFinanceOpen]=useState(false);
  const proposalGuard=useCallback(guard=>onGuard?.('proposals',guard),[onGuard]);
  const financeGuard=useCallback(guard=>onGuard?.('finance',guard),[onGuard]);
  const [proposalFilters, setProposalFilters] = useState({ page: 0, size: 5, state: 'PENDENTE' });
  const today = dashboardToday();
  const range = useMemo(() => dashboardPeriod(period, interval, today), [period, interval, today]);
  const currentQuery = usePanelQuery(api, 'dashboard', range, onAuthError);
  const kpis = dashboardKpiValues(currentQuery.data);
  const proposalQuery = usePanelQuery(api, 'proposals', proposalFilters, onAuthError);
  const changed = () => { currentQuery.retry(); proposalQuery.retry(); setRevision(v => v + 1); onPortfolioChanged?.(); };
  return <div className="dashboard-grid">
    <h1 className="visually-hidden">Painel do personal</h1>
    <section className="dashboard-metrics" aria-label="Indicadores do painel">
      <div className="dashboard-kpi-period row between">
        <div aria-live="polite">
          {kpis ? <><strong>{datesLabel(kpis.current)}</strong>{kpis.value && kpis.baseline && <span> em comparação com {datesLabel(kpis.previous)}</span>}</>
            : range ? <strong>{datesLabel({ start: parseChartDate(range.start), end: parseChartDate(range.end) })}</strong>
              : <span>Selecione um intervalo válido no cabeçalho.</span>}
        </div>
        <Notice>Carteira vinculada</Notice>
      </div>
      {currentQuery.busy && <p role="status">Consultando indicadores…</p>}
      {currentQuery.error && <ErrorFeedback error={currentQuery.error} onRetry={currentQuery.retry} />}
      <div className="dashboard-metric-grid">
        {headlineMetrics.map(metric => {
          const value = kpis?.value?.[metric.key];
          return <dl className="dashboard-mini-metric" key={metric.key} data-emphasis={metric.tone}>
            <dt><Icon name={metric.icon} size={16} />{metric.label}</dt>
            <dd><strong data-tone={metric.tone}>{value == null ? '—' : amount.format(value)}</strong>
              <small>{metric.key === 'Fila' && value == null ? 'Integração pendente' : metric.detail}</small>
              <KpiTrend metric={metric} value={value} baseline={kpis?.baseline?.[metric.key]} format={amount} />
            </dd>
          </dl>;
        })}
        <section className="dashboard-finance" aria-labelledby="dashboard-finance-title">
          <header className="row between"><h2 id="dashboard-finance-title"><Icon name="bank" />Financeiro</h2><button className="btn quiet" onClick={()=>setFinanceOpen(true)}>Gerenciar valores <Icon name="sliders"/></button></header>
          <dl className="dashboard-finance-values">
            {financialMetrics.map(metric => {
              const value = kpis?.value?.[metric.key];
              return <div key={metric.key}><dt><Icon name={metric.icon} size={15} />{metric.label}</dt>
                <dd><strong data-tone={metric.tone}>{value == null ? '—' : currency.format(value)}</strong><small>{metric.detail}</small>
                  <small>{currentQuery.data?.atual.indicadores.financeiro?.[metric.count] == null ? 'Sem dados de alunos' : `${amount.format(currentQuery.data.atual.indicadores.financeiro[metric.count])} ${currentQuery.data.atual.indicadores.financeiro[metric.count]===1?'aluno distinto':'alunos distintos'}`}</small>
                  <KpiTrend metric={metric} value={value} baseline={kpis?.baseline?.[metric.key]} format={currency} />
                </dd></div>;
            })}
          </dl>
        </section>
      </div>
      <StudentFlowSummary value={currentQuery.data?.atual.indicadores.fluxoAlunos} previous={currentQuery.data?.anterior.indicadores.fluxoAlunos}/>
      <p className="muted small">Alunos considera vínculos atualmente ativos até o fechamento. Sem registro exige sete dias de vínculo. Fila exclui leads sem conta. Financeiro usa valores informados pelo personal: recebido/cancelado no período e saldo no fechamento.</p>
    </section>
    <DashboardPending key={revision} api={api} range={range} onAuthError={onAuthError} onOpenStudent={onOpenStudent} />
    <ProposalsPanel api={api} query={proposalQuery} filters={proposalFilters} onFilter={setProposalFilters} onChange={changed} onAuthError={onAuthError} onGuard={proposalGuard} />
    <DashboardRanking key={revision} api={api} range={range} onAuthError={onAuthError} onOpenStudent={onOpenStudent} compact />
    <DashboardPortfolio key={revision} api={api} range={range} onAuthError={onAuthError} onOpenStudent={onOpenStudent} onCreate={onCreate} onList={() => onNavigate('students')} />
    <DashboardChart range={range} data={currentQuery.data} busy={currentQuery.busy} error={currentQuery.error}
      onRange={onRange} onPortfolio={() => onNavigate('student-dashboard')} />
    <DashboardRecent key={revision} api={api} range={range} onAuthError={onAuthError} onOpenStudent={onOpenStudent} />
    {financeOpen&&<FinanceManager api={api} onClose={()=>setFinanceOpen(false)} onChange={changed} onAuthError={onAuthError} onGuard={financeGuard}/>}

  </div>;
}

export function StudentDashboard({ api, onAuthError, period, interval, onRange, onNavigate, onOpenStudent, list, busy, error, onPage, filter, onClearFilter }) {
  const today = dashboardToday();
  const range = useMemo(() => dashboardPeriod(period, interval, today), [period, interval, today]);
  const query = usePanelQuery(api, 'dashboard', range, onAuthError);
  return <div className="stack analytics-page">
    <h1>Acompanhamento dos alunos</h1>
    <DashboardChart range={range} data={query.data} busy={query.busy} error={query.error} onRange={onRange} onPortfolio={() => onNavigate('students')} />
    {query.error && <ErrorFeedback error={query.error} onRetry={query.retry} />}
    <div className="analytics-columns">
      <Block title="Acompanhamento da carteira" className="lit-panel portfolio-panel">
        <div className="row between"><span className="muted">{list.totalElements} {list.totalElements === 1 ? 'aluno vinculado' : 'alunos vinculados'}</span><button className="btn quiet" onClick={() => onNavigate('students')}>Abrir carteira <Icon name="arrow" /></button></div>
        {filter && <div className="row"><span>Busca atual · {filter}</span><button className="btn quiet" onClick={onClearFilter}>Limpar busca</button></div>}
        {busy && <p className="muted" role="status">Consultando alunos…</p>}
        {!busy && !error && !list.items.length && <p className="muted">{filter ? 'Nenhum aluno corresponde à busca.' : 'Nenhum aluno vinculado.'}</p>}
        <div className="portfolio-grid">{list.items.map(student => <article className="portal-panel raised stack" key={student.id}>
          <div className="row"><Avatar small txt={initials(student.nome)} /><div><h3>{student.nome}</h3><p className="small muted">{student.objetivo}</p></div></div>
          <button className="btn tonal" type="button" aria-label={'Abrir ficha de ' + student.nome} onClick={() => onOpenStudent(student.id, 'overview')}>Abrir ficha <Icon name="arrow" /></button>
        </article>)}</div>
        {list.totalPages > 1 && <div className="row between"><button className="btn tonal" disabled={busy || list.page === 0} onClick={() => onPage(list.page - 1)}>Anterior</button><span>Página {list.page + 1} de {list.totalPages}</span><button className="btn tonal" disabled={busy || list.page + 1 >= list.totalPages} onClick={() => onPage(list.page + 1)}>Próxima</button></div>}
      </Block>
      <DashboardRanking key={range ? range.start + ':' + range.end : 'invalid'} api={api} range={range} onAuthError={onAuthError} onOpenStudent={onOpenStudent} />
    </div>
  </div>;
}
