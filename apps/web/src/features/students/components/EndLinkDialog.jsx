import React,{useEffect,useRef,useState} from 'react';
import {Modal} from '../../../shared/ui/PortalUI.jsx';
import ErrorFeedback from '../../../shared/ui/Feedback.jsx';
export default function EndLinkDialog({api,student,onClose,onDone,onAuthError,onGuard}){
  const [busy,setBusy]=useState(false),[error,setError]=useState(null),[pending,setPending]=useState(false);
  const operation=useRef(null),locked=useRef(false),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{const guard={async requestLeave(ask){if(!locked.current&&!pending)return true;await ask({title:'Confirme o encerramento',message:'O envio precisa ser confirmado pela mesma operação antes de sair.',notice:true,confirmLabel:'Voltar ao encerramento'});return false;}};onGuard?.(guard);return()=>onGuard?.(null);},[pending,onGuard]);
  useEffect(()=>{const before=e=>{if(locked.current||pending){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',before);return()=>window.removeEventListener('beforeunload',before);},[pending]);
  async function submit(){if(locked.current)return;locked.current=true;operation.current??={operacao:crypto.randomUUID()};setPending(true);setBusy(true);setError(null);
    try{await api.endStudentLink(student.id,operation.current);if(alive.current){setPending(false);onDone(student.id);}}
    catch(e){if(!alive.current)return;setError(e);if([400,403,404,409].includes(e.status))setPending(false);if(e.status===401)onAuthError?.(e);}
    finally{locked.current=false;if(alive.current)setBusy(false);}
  }
  return <Modal title={'Encerrar acompanhamento de '+student.nome+'?'} onClose={()=>{if(!busy&&!pending)onClose();}}>
    <p>O aluno sairá da sua carteira ativa e seu acesso à ficha e à prescrição será encerrado.</p>
    <p className="muted">A conta, o histórico e seus lançamentos financeiros serão preservados. Saldos abertos continuam no controle financeiro.</p>
    {error&&<ErrorFeedback error={error} mode="write"/>}{busy&&<p role="status">Confirmando encerramento…</p>}
    <div className="row"><button className="btn tonal" disabled={busy||pending} onClick={onClose}>Manter acompanhamento</button><button className="btn primary" disabled={busy} onClick={submit}>{pending?'Confirmar envio anterior':'Confirmar encerramento'}</button></div>
  </Modal>;
}
