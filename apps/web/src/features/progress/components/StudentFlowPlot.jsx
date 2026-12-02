import React from 'react';
import {Icon} from '../../../shared/ui/PortalUI.jsx';
const number=new Intl.NumberFormat('pt-BR');
export function StudentFlowSummary({value,previous}){
  if(!value)return null;
  const change=value.churnPercentual!=null&&previous?.churnPercentual!=null?value.churnPercentual-previous.churnPercentual:null;
  return <div className="student-flow-summary">
    <div><span><Icon name="users"/>Novos alunos</span><strong>{number.format(value.novos)}</strong></div><div><span><Icon name="circleClose"/>Alunos perdidos</span><strong>{number.format(value.perdidos)}</strong><small>Encerramentos registrados</small></div>
    <div><span><Icon name="chart"/>Churn da base inicial</span><strong>{value.churnPercentual==null?'—':value.churnPercentual.toLocaleString('pt-BR',{maximumFractionDigits:2})+'%'}</strong>
      <small>{!value.historicoCompleto?'Histórico incompleto':value.baseInicial?`${value.perdidosDaBase} de ${value.baseInicial} alunos no início`:'Sem base inicial'}</small>
      {change!=null&&<small><Icon name={change>0?'trendUp':change<0?'trendDown':'minus'} size={13}/>{change>0?'+':''}{change.toLocaleString('pt-BR',{maximumFractionDigits:2})} p.p. frente ao período anterior</small>}</div>
  </div>;
}
export default function StudentFlowPlot({points,summary,previous}){
  const max=Math.max(1,...points.flatMap(p=>[p.newcomers,p.losses]));
  return <figure className="stack student-flow-plot">
    <StudentFlowSummary value={summary} previous={previous}/>
    <p className="small muted">Novos alunos e encerramentos registrados no mesmo período. Churn considera somente quem já estava na base inicial.</p>
    <div className="row small"><span data-tone="positive">● Novos alunos</span><span data-tone="negative">● Alunos perdidos</span></div>
    <div className="student-flow-scroll" role="region" aria-label="Fluxo de alunos por período" tabIndex={0}><ol className="student-flow-bars" style={{'--flow-count':points.length||1}}>
      {points.map(p=><li key={p.id}><div className="student-flow-pair" aria-label={`${p.label}: ${p.newcomers} novos e ${p.losses} perdidos`}><span data-series="new" style={{height:`${p.newcomers/max*105}px`}}><strong>{p.newcomers}</strong></span><span data-series="lost" style={{height:`${p.losses/max*105}px`}}><strong>{p.losses}</strong></span></div><small>{p.label}</small></li>)}
    </ol></div>
    {!summary?.historicoCompleto&&<p className="small" data-tone="warning">Existem vínculos antigos inativos sem data de saída. As perdas mostram apenas encerramentos registrados; o churn está indisponível.</p>}
    <details className="trend-data"><summary>Ver dados de alunos</summary><div className="portal-table-wrap"><table className="portal-table"><thead><tr><th>Período</th><th>Novos alunos</th><th>Alunos perdidos</th></tr></thead><tbody>{points.map(p=><tr key={p.id}><th scope="row">{p.period}</th><td>{p.newcomers}</td><td>{p.losses}</td></tr>)}</tbody></table></div></details>
  </figure>;
}
