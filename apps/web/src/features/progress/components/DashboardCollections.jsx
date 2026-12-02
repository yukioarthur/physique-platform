import React, { useEffect, useState } from 'react';
import { Avatar } from '../../../shared/ui/presentation.jsx';
import { Icon, Modal, Notice } from '../../../shared/ui/PortalUI.jsx';
import ErrorFeedback from '../../../shared/ui/Feedback.jsx';
import { usePanelQuery } from '../model/usePanelQuery.js';
import gold from '../../../shared/assets/trofeu-physique-ouro.png';
import silver from '../../../shared/assets/trofeu-physique-prata.png';
import bronze from '../../../shared/assets/trofeu-physique-bronze.png';

const statuses = { ATENCAO: ['Atenção', 'triangleAlert', 'warning'], PREPARAR: ['Preparar publicação', 'document', 'neutral'], EM_DIA: ['Em dia', 'circleCheck', 'positive'] };
const tags = { RASCUNHO: 'Rascunho a publicar', SEM_PUBLICACAO: 'Sem publicação registrada', OBJETIVO: 'Objetivo atualizado', SEM_REGISTRO: 'Sem registro há 7 dias', VENCIDO: 'Treino vencido', A_VENCER: 'Treino a vencer', FINANCEIRO: 'Saldo em atraso' };
const tagIcons = { VENCIDO: 'circleAlert', A_VENCER: 'clock', RASCUNHO: 'edit', SEM_PUBLICACAO: 'document', OBJETIVO: 'target', SEM_REGISTRO: 'clock', FINANCEIRO: 'bank' };
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('');
const date = value => value ? value.split('-').reverse().join('/') : 'Sem registro';
const paramsFor = (range, rest = {}) => range ? { start: range.start, end: range.end, ...rest } : null;
export function PanelBlock({ title, icon, children, className = '' }) {
  return <section className={'portal-panel stack ' + className}><div className="row between"><h2>{title}</h2>{icon && <Icon name={icon} />}</div>{children}</section>;
}
function QueryFeedback({ query, range, empty = 'Nenhum registro neste período.' }) {
  return <>{!range && <p className="muted">Selecione um intervalo válido no cabeçalho.</p>}
    {query.busy && <p role="status">Consultando registros…</p>}
    {query.error && <ErrorFeedback error={query.error} onRetry={query.retry} />}
    {query.data?.items.length === 0 && <p className="muted" role="status">{empty}</p>}</>;
}
function Pagination({ data, page, onPage, label }) {
  if (!data || data.totalPages < 2) return null;
  return <nav className="row between" aria-label={label}>
    <button className="btn tonal" disabled={page === 0} onClick={() => onPage(page - 1)}>Anterior</button>
    <span className="small">{page + 1} de {data.totalPages}</span>
    <button className="btn tonal" disabled={page + 1 >= data.totalPages} onClick={() => onPage(page + 1)}>Próxima</button>
  </nav>;
}
function StudentStatus({ value }) {
  const [label, icon, tone] = statuses[value];
  return <span className="dashboard-status" data-tone={tone}><Icon name={icon} size={15} />{label}</span>;
}
function StudentTags({ values }) {
  return values.length ? <span className="row dashboard-tags">{values.map(tag => <Notice key={tag.codigo} accent={tag.nivel === 'CRITICO' ? 'negative' : tag.nivel === 'ATENCAO' ? 'warning' : 'neutral'}><Icon name={tagIcons[tag.codigo] || 'document'} size={13} />{tag.rotulo}</Notice>)}</span> : <span className="muted">—</span>;
}
export function DashboardPending({ api, range, onAuthError, onOpenStudent }) {
  const [expanded, setExpanded] = useState(false);
  return <PanelBlock title="Treinos a resolver" icon="weight">
    <PendingList api={api} range={range} onAuthError={onAuthError} onOpenStudent={onOpenStudent} />
    <button className="btn quiet" onClick={() => setExpanded(true)}>Ver todas as pendências <Icon name="arrow" /></button>
    {expanded && <Modal title="Treinos a resolver" onClose={() => setExpanded(false)}><PendingList api={api} range={range} full onAuthError={onAuthError} onOpenStudent={onOpenStudent} /></Modal>}
  </PanelBlock>;
}
function PendingList({ api, range, full, onAuthError, onOpenStudent }) {
  const [page, setPage] = useState(0);
  const query = usePanelQuery(api, 'dashboardPortfolio', paramsFor(range, { page, size: full ? 10 : 3, pendingOnly: true }), onAuthError);
  return <><p className="small muted">Situação atual · vigência, publicações e objetivos a revisar</p>
    {query.data && <p role="status">{query.data.totalElements} {query.data.totalElements === 1 ? 'aluno com pendência' : 'alunos com pendências'}</p>}
    <QueryFeedback query={query} range={range} empty="Nenhuma pendência de vigência, publicação ou objetivo." />
    <ul className="portal-rows">{query.data?.items.map(item => <li key={item.alunoId}>
      <button className="portal-line-button pending-student" onClick={() => onOpenStudent(item.alunoId, 'prescription')}>
        <Icon name="document" /><span className="stack"><strong>{item.nome}</strong><StudentTags values={item.etiquetas.filter(tag => !['SEM_REGISTRO','FINANCEIRO'].includes(tag.codigo))} /></span><Icon name="arrow" />
      </button></li>)}</ul>
    {full && <Pagination data={query.data} page={page} onPage={setPage} label="Páginas de pendências" />}</>;
}
export function DashboardPortfolio({ api, range, onAuthError, onOpenStudent, onCreate, onList }) {
  const [filters, setFilters] = useState({ query: '', situation: '', tag: '', order: 'PRIORIDADE', page: 0 });
  const [text, setText] = useState('');
  useEffect(() => { const timer = setTimeout(() => setFilters(current => current.query === text ? current : { ...current, query: text, page: 0 }), 250); return () => clearTimeout(timer); }, [text]);
  const query = usePanelQuery(api, 'dashboardPortfolio', paramsFor(range, { ...filters, size: 10 }), onAuthError);
  const change = (key, value) => setFilters(current => ({ ...current, [key]: value, page: 0 }));
  return <PanelBlock title="Alunos em acompanhamento" className="dashboard-students lit-panel">
    <div className="row between"><p className="small muted">Situação atual · conclusões no período do cabeçalho</p><button className="btn quiet" onClick={onCreate}><Icon name="plus" /> Cadastrar aluno</button></div>
    <div className="row filters-row">
      <label className="portal-search"><Icon name="search" /><input type="search" maxLength={120} aria-label="Buscar aluno no acompanhamento" placeholder="Buscar por nome ou objetivo" value={text} onChange={event => setText(event.target.value)} /></label>
      <select className="portal-select" aria-label="Situação da carteira" value={filters.situation} onChange={event => change('situation', event.target.value)}><option value="">Situação: todas</option>{Object.entries(statuses).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}</select>
      <select className="portal-select" aria-label="Etiqueta da carteira" value={filters.tag} onChange={event => change('tag', event.target.value)}><option value="">Etiqueta: todas</option>{Object.entries(tags).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
      <select className="portal-select" aria-label="Ordenação da carteira" value={filters.order} onChange={event => change('order', event.target.value)}><option value="PRIORIDADE">Ordenar: prioridade</option><option value="NOME">Ordenar: nome</option></select>
      <button className="btn quiet" onClick={onList}>Abrir carteira <Icon name="arrow" /></button>
    </div>
    <QueryFeedback query={query} range={range} empty="Nenhum aluno corresponde aos filtros." />
    {query.data?.items.length > 0 && <><p className="small muted">{query.data.totalElements} {query.data.totalElements === 1 ? 'aluno encontrado' : 'alunos encontrados'}</p><div className="portal-table-wrap"><table className="portal-table"><thead><tr>{['Aluno', 'Último treino', 'Conclusões no período', 'Situação', 'Etiquetas', 'Ação'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{query.data.items.map(item => <tr key={item.alunoId}><th scope="row"><button className="btn quiet" onClick={() => onOpenStudent(item.alunoId, 'overview')}>{item.nome}</button><small className="muted">{item.objetivo}</small></th><td>{date(item.ultimoTreino)}</td><td>{item.treinos}</td><td><StudentStatus value={item.situacao} /></td><td><StudentTags values={item.etiquetas} /></td><td><button className="btn quiet" onClick={() => onOpenStudent(item.alunoId, item.etiquetas.some(tag => !['SEM_REGISTRO','FINANCEIRO'].includes(tag.codigo)) ? 'prescription' : 'overview')}>{item.etiquetas.some(tag => !['SEM_REGISTRO','FINANCEIRO'].includes(tag.codigo)) ? 'Revisar treino' : 'Abrir ficha'} <Icon name="arrow" /></button></td></tr>)}</tbody>
    </table></div></>}
    <Pagination data={query.data} page={filters.page} onPage={page => setFilters(current => ({ ...current, page }))} label="Páginas do acompanhamento" />
  </PanelBlock>;
}
export function DashboardRanking({ api, range, onAuthError, onOpenStudent, compact = false }) {
  const [metric, setMetric] = useState('SESSOES');
  const [expanded, setExpanded] = useState(false);
  return <PanelBlock title={compact ? 'Top 5 alunos' : 'Ranking dos alunos'} icon="trophy" className={compact ? '' : 'student-ranking'}>
    <label className="row"><span className="small">Ordenar por</span><select className="portal-select" aria-label="Métrica do ranking" value={metric} onChange={event => setMetric(event.target.value)}><option value="SESSOES">Sessões concluídas</option><option value="DIAS">Dias com treino</option></select></label>
    <p className="small muted">{range ? `${date(range.start)} a ${date(range.end)}` : 'Período do cabeçalho'} · empates por nome e identificação</p>
    <RankingList key={`${range?.start}:${range?.end}:${metric}`} api={api} range={range} metric={metric} compact={compact} onAuthError={onAuthError} onOpenStudent={onOpenStudent} />
    <button className="btn quiet" onClick={() => setExpanded(true)}><Icon name="chart" /> Expandir ranking</button>
    {expanded && <Modal title="Ranking dos alunos" className="ranking-expanded" onClose={() => setExpanded(false)}>
      <p className="muted">{range ? `${date(range.start)} a ${date(range.end)}` : 'Selecione um período'} · {metric === 'DIAS' ? 'Dias com treino' : 'Sessões concluídas'}</p>
      <RankingList api={api} range={range} metric={metric} onAuthError={onAuthError} onOpenStudent={onOpenStudent} />
    </Modal>}
  </PanelBlock>;
}
function RankingList({ api, range, metric, compact, onAuthError, onOpenStudent }) {
  const [page, setPage] = useState(0);
  const query = usePanelQuery(api, 'dashboardRanking', paramsFor(range, { metric, page, size: compact ? 5 : 20 }), onAuthError);
  const label = item => metric === 'DIAS' ? `${item.diasComTreino} ${item.diasComTreino === 1 ? 'dia' : 'dias'}` : `${item.treinos} ${item.treinos === 1 ? 'sessão' : 'sessões'}`;
  return <><QueryFeedback query={query} range={range} empty="Nenhum aluno com treino concluído neste período." />
    {!compact && page === 0 && query.data?.items.length > 0 && <ol className="podium" aria-label="Três primeiras posições">{query.data.items.slice(0, 3).map((item, index) => <li key={item.alunoId} className="podium-place" data-place={index + 1}>
      <div className="podium-award"><span className="podium-position">{item.posicao}º lugar</span><img className="trophy" src={[gold, silver, bronze][index]} alt="" /></div>
      <button className="podium-photo" aria-label={'Abrir ficha de ' + item.nome} onClick={() => onOpenStudent(item.alunoId, 'overview')}><Avatar txt={initials(item.nome)} /></button>
      <div className="podium-score"><strong>{item.nome}</strong><span>{label(item)}</span></div></li>)}</ol>}
    <ol className="portal-rows ranking-simple" start={page * 20 + 1}>{query.data?.items.map(item => <li key={item.alunoId}><span>{item.posicao}. {item.nome}</span><strong>{label(item)}</strong><button className="icon-btn tonal" title={'Abrir ficha de ' + item.nome} aria-label={'Abrir ficha de ' + item.nome} onClick={() => onOpenStudent(item.alunoId, 'overview')}><Icon name="arrow" /></button></li>)}</ol>
    {!compact && <Pagination data={query.data} page={page} onPage={setPage} label="Páginas do ranking" />}</>;
}
export function DashboardRecent({ api, range, onAuthError, onOpenStudent }) {
  const query = usePanelQuery(api, 'dashboardRecent', paramsFor(range, { size: 5 }), onAuthError);
  return <PanelBlock title="Últimos treinos" className="dashboard-recent"><p className="small muted">Conclusões no período · do mais recente ao mais antigo</p><QueryFeedback query={query} range={range} />
    <ul className="portal-rows">{query.data?.items.map(item => <li key={item.resultadoId}><button className="portal-line-button" onClick={() => onOpenStudent(item.alunoId, 'history')}><span className="stack"><strong>{item.nome}</strong><small>{item.treino}</small></span><span>{date(item.data)}</span><Icon name="arrow" /></button></li>)}</ul>
  </PanelBlock>;
}
