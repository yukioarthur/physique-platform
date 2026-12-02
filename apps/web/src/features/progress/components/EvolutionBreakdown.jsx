import React,{useEffect,useState,useSyncExternalStore} from 'react';
import {createEvolutionReader} from '@physique/api';
import ErrorFeedback from '../../../shared/ui/Feedback.jsx';
const groups=[['EXERCICIO','Exercício'],['GRUPO','Grupo muscular'],['METODOLOGIA','Metodologia']];
const number=n=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2});
export default function EvolutionBreakdown({api,studentId,onError}) {
  const [open,setOpen]=useState(false),[weeks,setWeeks]=useState(8),[group,setGroup]=useState('EXERCICIO'),[page,setPage]=useState(0);
  return <div className="stack"><button type="button" className="btn sm" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Ocultar detalhamento da evolução':'Detalhar por exercício, grupo ou metodologia'}</button>
    {open&&<><div className="row"><label className="professional-field">Período do detalhamento<select aria-label="Período do detalhamento" value={weeks} onChange={e=>{setWeeks(Number(e.target.value));setPage(0);}}>{[4,8,12,26].map(n=><option key={n} value={n}>{n} semanas</option>)}</select></label>
      <label className="professional-field">Agrupar evolução por<select aria-label="Agrupar evolução por" value={group} onChange={e=>{setGroup(e.target.value);setPage(0);}}>{groups.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label></div>
      <BreakdownPage key={`${studentId}/${weeks}/${group}/${page}`} load={()=>api.evolutionDetails(studentId,weeks,group,page)} onError={onError} onPage={setPage}/></>}
  </div>;
}
function BreakdownPage({load,onError,onPage}){
  const [reader]=useState(()=>createEvolutionReader({load,onAuthError:onError}));const s=useSyncExternalStore(reader.subscribe,reader.getSnapshot),data=s.data;
  useEffect(()=>{reader.resume();reader.read();return()=>reader.dispose();},[reader]);
  return <div className="stack">{s.busy&&<p role="status">Consultando detalhamento…</p>}{s.errorDetails&&<ErrorFeedback error={s.errorDetails} onRetry={reader.read}/>}
    {data&&<><p className="small muted">Atual: {data.inicio} a {data.fim}. Anterior equivalente: {data.anteriorInicio} a {data.anteriorFim}. Volume é carga × repetições, não ganho de força; carga máxima registrada não é 1RM. Grupos usam o catálogo atual; metodologia é o texto gravado no treino. Não compare cargas de exercícios/equipamentos diferentes.</p>
      {!!(data.semDetalhamentoAtual||data.semDetalhamentoAnterior)&&<p className="info">Sem séries detalhadas: {data.semDetalhamentoAtual} treino(s) no atual e {data.semDetalhamentoAnterior} no anterior, sem classificação ou volume inferido.</p>}
      {!data.items.length?<p>Nenhuma série detalhada neste recorte.</p>:<div className="evolution-table" tabIndex={0} role="region" aria-label="Detalhamento da evolução"><table><caption>Dados registrados por grupo selecionado</caption><thead><tr>{['Nome','Sessões','Dias','Séries','Repetições','Volume atual (kg·rep)','Volume anterior (kg·rep)','Variação de volume','Maior carga atual (kg)'].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead><tbody>
        {data.items.map(row=><tr key={row.chave}><th scope="row">{row.nome}</th><td>{row.treinos}</td><td>{row.dias}</td><td>{row.series}</td><td>{number(row.repeticoes)}</td><td>{number(row.volumeRegistrado)}</td><td>{number(row.volumeAnterior)}</td><td>{row.variacaoVolumePercentual==null?'Sem base anterior positiva':`${row.variacaoVolumePercentual>0?'+':''}${number(row.variacaoVolumePercentual)}%`}</td><td>{row.cargaMaxima==null?'Sem série no atual':number(row.cargaMaxima)}</td></tr>)}
      </tbody></table></div>}
      <div className="row"><button type="button" className="btn sm" disabled={s.busy||!data.page} onClick={()=>onPage(data.page-1)}>Grupos anteriores</button><button type="button" className="btn sm" disabled={s.busy||data.page+1>=data.totalPages} onClick={()=>onPage(data.page+1)}>Mais grupos</button><button type="button" className="btn sm" disabled={s.busy} onClick={reader.read}>Atualizar detalhamento</button></div>
    </>}
  </div>;
}
