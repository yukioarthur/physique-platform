import React,{useEffect,useMemo,useRef,useState} from 'react';
import {financeAmount} from '@physique/api';
import {Modal,Icon} from '../../../shared/ui/PortalUI.jsx';
import ErrorFeedback from '../../../shared/ui/Feedback.jsx';
import {useRemoteQuery} from '../../../shared/lib/useRemoteQuery.js';

const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const date=value=>value.split('-').reverse().join('/');
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export default function FinanceManager({api,onClose,onChange,onAuthError,onGuard}){
  const [filters,setFilters]=useState({page:0,size:10,filter:'TODOS'}),[mode,setMode]=useState('list'),[target,setTarget]=useState(null);
  const [form,setForm]=useState({alunoId:'',descricao:'Atendimento',emissao:today(),vencimento:today(),valor:'',data:today()});
  const [search,setSearch]=useState(''),[term,setTerm]=useState(''),[studentPage,setStudentPage]=useState(0);
  const [pending,setPending]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(null),[notice,setNotice]=useState('');
  const [historyId,setHistoryId]=useState(null),[historyPage,setHistoryPage]=useState(0);
  const locked=useRef(false),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{const timer=setTimeout(()=>{setTerm(search);setStudentPage(0);},250);return()=>clearTimeout(timer);},[search]);
  const query=useRemoteQuery(api,'financeEntries',filters,onAuthError);
  const studentApi=useMemo(()=>({choices:(p,signal)=>api.students(p.page,signal,{query:p.query,size:20})}),[api]);
  const students=useRemoteQuery(studentApi,'choices',mode==='new'?{page:studentPage,query:term}:null,onAuthError);
  const history=useRemoteQuery(api,'financeMovements',historyId?{id:historyId,page:historyPage}:null,onAuthError);
  useEffect(()=>{const guard={async requestLeave(ask){if(!locked.current&&!pending)return true;await ask({title:'Confirme o registro financeiro',message:'Há um envio em andamento ou sem confirmação. Confirme o envio anterior usando a mesma operação antes de sair.',notice:true,confirmLabel:'Voltar ao financeiro'});return false;}};onGuard?.(guard);return()=>onGuard?.(null);},[onGuard,pending]);
  useEffect(()=>{const before=e=>{if(locked.current||pending){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',before);return()=>window.removeEventListener('beforeunload',before);},[pending]);
  async function send(operation){
    if(locked.current)return;locked.current=true;setBusy(true);setPending(operation);setError(null);setNotice('');
    try{
      if(operation.kind==='new')await api.createFinanceEntry(operation.body);else await api.recordFinanceMovement(operation.id,operation.body);
      if(!alive.current)return;setPending(null);setMode('list');setHistoryId(null);setNotice('Registro confirmado. Saldos e indicadores atualizados.');query.retry();onChange();
    }catch(e){if(!alive.current)return;setError(e);if([400,403,404,409,422].includes(e.status)){setPending(null);query.retry();if(e.status===409){setMode('list');setHistoryId(null);}}if(e.status===401)onAuthError?.(e);}
    finally{locked.current=false;if(alive.current)setBusy(false);}
  }
  function submit(event){
    event.preventDefault();if(pending){send(pending);return;}
    const amount=financeAmount(form.valor);if(!amount){setError({status:400,message:'Informe um valor positivo com até duas casas decimais.'});return;}
    const operation=mode==='new'?{kind:'new',body:{operacao:crypto.randomUUID(),alunoId:Number(form.alunoId),descricao:form.descricao.trim(),emissao:form.emissao,vencimento:form.vencimento,valor:amount}}
      :{kind:mode,id:target.id,body:{operacao:crypto.randomUUID(),versao:target.versao,tipo:mode==='receive'?'RECEBIMENTO':'CANCELAMENTO',valor:amount,data:form.data}};
    send(operation);
  }
  const close=()=>{if(!busy&&!pending)onClose();};
  return <Modal title="Controle financeiro" className="finance-manager" onClose={close}>
    <p className="small muted">Valores informados por você. Registre recebimentos depois de conferir o pagamento. Cancelamentos reduzem apenas o saldo em aberto.</p>
    {notice&&<p role="status">{notice}</p>}{error&&<ErrorFeedback error={error} mode="write"/>}
    {pending&&!busy&&<button className="btn tonal" onClick={()=>send(pending)}>Confirmar envio anterior</button>}{busy&&<p role="status">Confirmando registro…</p>}
    {mode==='list'&&!historyId?<>
      <div className="row between"><select className="portal-select" aria-label="Situação financeira" value={filters.filter} onChange={e=>setFilters({...filters,filter:e.target.value,page:0})}><option value="TODOS">Todos os lançamentos</option><option value="ABERTOS">Com saldo aberto</option><option value="ENCERRADOS">Sem saldo aberto</option></select>
        <button className="btn primary" disabled={busy||!!pending} onClick={()=>{setMode('new');setError(null);setNotice('');setSearch('');setForm({alunoId:'',descricao:'Atendimento',emissao:today(),vencimento:today(),valor:'',data:today()});}}><Icon name="plus"/> Novo lançamento</button></div>
      {query.busy&&<p role="status">Consultando lançamentos…</p>}{query.error&&<ErrorFeedback error={query.error} onRetry={query.retry}/>}
      {query.data?.items.length===0&&<p className="muted">Nenhum lançamento neste filtro.</p>}
      <ul className="portal-rows finance-entries">{query.data?.items.map(item=><li className="stack" key={item.id}>
        <div className="row between"><div><strong>{item.nome}</strong><small>{item.descricao} · vence {date(item.vencimento)}{!item.vinculoAtivo?' · acompanhamento encerrado':''}</small></div><strong>{money.format(item.saldo)} <small>em aberto</small></strong></div>
        <dl className="finance-entry-values"><div><dt>Original</dt><dd>{money.format(item.valor)}</dd></div><div><dt>Recebido</dt><dd>{money.format(item.recebido)}</dd></div><div><dt>Cancelado</dt><dd>{money.format(item.cancelado)}</dd></div></dl>
        <div className="row"><button className="btn tonal" disabled={busy||!!pending||item.saldo<=0} onClick={()=>{setTarget(item);setMode('receive');setError(null);setForm(f=>({...f,valor:String(item.saldo).replace('.',','),data:today()}));}}>Registrar recebimento</button>
          <button className="btn quiet" disabled={busy||!!pending||item.saldo<=0} onClick={()=>{setTarget(item);setMode('cancel');setError(null);setForm(f=>({...f,valor:String(item.saldo).replace('.',','),data:today()}));}}>Cancelar saldo</button>
          <button className="btn quiet" onClick={()=>{setHistoryId(item.id);setHistoryPage(0);}}>Ver movimentos</button></div>
      </li>)}</ul>
      {query.data?.totalPages>1&&<div className="row between"><button className="btn tonal" disabled={filters.page===0} onClick={()=>setFilters({...filters,page:filters.page-1})}>Anterior</button><span>{filters.page+1} de {query.data.totalPages}</span><button className="btn tonal" disabled={filters.page+1>=query.data.totalPages} onClick={()=>setFilters({...filters,page:filters.page+1})}>Próxima</button></div>}
    </>:historyId?<>
      <button className="btn quiet" onClick={()=>setHistoryId(null)}>Voltar aos lançamentos</button>{history.busy&&<p role="status">Consultando movimentos…</p>}{history.error&&<ErrorFeedback error={history.error} onRetry={history.retry}/>}
      {!history.busy&&history.data?.items.length===0&&<p>Nenhum movimento registrado.</p>}
      <ul className="portal-rows">{history.data?.items.map(item=><li key={item.id}><strong>{item.tipo==='RECEBIMENTO'?'Recebimento':'Cancelamento'} · {money.format(item.valor)}</strong><small>{date(item.data)} · saldo após o registro {money.format(item.saldoApos)}</small></li>)}</ul>
      {history.data?.totalPages>1&&<div className="row between"><button className="btn tonal" disabled={historyPage===0} onClick={()=>setHistoryPage(v=>v-1)}>Anterior</button><span>{historyPage+1} de {history.data.totalPages}</span><button className="btn tonal" disabled={historyPage+1>=history.data.totalPages} onClick={()=>setHistoryPage(v=>v+1)}>Próxima</button></div>}
    </>:<form className="stack" onSubmit={submit}>
      <h3>{mode==='new'?'Novo lançamento':mode==='receive'?'Registrar recebimento':'Registrar cancelamento'}</h3>
      {mode!=='new'&&<p>{target.nome} · saldo atual {money.format(target.saldo)}</p>}
      <fieldset className="stack" disabled={busy||!!pending}>
        {mode==='new'?<>
          <label>Buscar aluno<input type="search" maxLength={120} value={search} onChange={e=>{setSearch(e.target.value);setForm({...form,alunoId:''});}}/></label>
          {students.error&&<ErrorFeedback error={students.error} onRetry={students.retry}/>}
          <label>Aluno<select required aria-label="Aluno" value={form.alunoId} disabled={students.busy} onChange={e=>setForm({...form,alunoId:e.target.value})}><option value="">{students.busy?'Consultando…':'Selecionar aluno vinculado'}</option>{students.data?.items.map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}</select></label>
          {students.data?.totalPages>1&&<div className="row"><button type="button" className="btn quiet" disabled={studentPage===0} onClick={()=>{setStudentPage(v=>v-1);setForm({...form,alunoId:''});}}>Alunos anteriores</button><button type="button" className="btn quiet" disabled={studentPage+1>=students.data.totalPages} onClick={()=>{setStudentPage(v=>v+1);setForm({...form,alunoId:''});}}>Próximos alunos</button></div>}
          <label>Descrição<input required maxLength={120} aria-describedby="finance-description-help" value={form.descricao} onChange={e=>setForm({...form,descricao:e.target.value})}/></label>
          <small id="finance-description-help" className="muted">Use apenas a identificação do atendimento. Evite informações de saúde nesta descrição.</small>
          <div className="finance-date-fields"><label>Emissão<input type="date" required min="1000-01-01" max={today()} value={form.emissao} onChange={e=>setForm({...form,emissao:e.target.value})}/></label><label>Vencimento<input type="date" required min={form.emissao} max="9999-12-31" value={form.vencimento} onChange={e=>setForm({...form,vencimento:e.target.value})}/></label></div>
        </>:<label>Data do registro<input type="date" required min={target.emissao} max={today()} value={form.data} onChange={e=>setForm({...form,data:e.target.value})}/></label>}
        <label>Valor (R$)<input required inputMode="decimal" maxLength={13} value={form.valor} onChange={e=>setForm({...form,valor:e.target.value})}/></label>
      </fieldset>
      {mode==='cancel'&&<p className="small muted">O valor cancelado será abatido do saldo. Valores recebidos permanecem registrados.</p>}
      <div className="row"><button type="button" className="btn quiet" disabled={busy||!!pending} onClick={()=>setMode('list')}>Voltar</button><button className="btn primary" disabled={busy}>{pending?'Confirmar envio anterior':'Confirmar registro'}</button></div>
    </form>}
  </Modal>;
}
