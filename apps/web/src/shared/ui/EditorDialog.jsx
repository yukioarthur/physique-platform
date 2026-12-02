import React, { useCallback, useEffect, useRef, useState } from 'react';

export function useEditorDialog() {
  const [request,setRequest]=useState(null),pending=useRef(null),sequence=useRef(0),element=useRef(null);
  const settle=useCallback(accepted=>{
    const active=pending.current;if(!active)return;
    pending.current=null;element.current?.close();setRequest(null);active.resolve(accepted===true);active.trigger?.focus();
  },[]);
  const ask=useCallback(options=>new Promise(resolve=>{
    pending.current?.resolve(false);
    const id=++sequence.current;pending.current={id,resolve,trigger:document.activeElement};setRequest({...options,id});
  }),[]);
  useEffect(()=>{if(request)element.current?.showModal();},[request]);
  useEffect(()=>()=>{pending.current?.resolve(false);pending.current=null;},[]);
  return {ask,cancel:()=>settle(false),dialog:request && <dialog key={request.id} ref={element} className="editor-dialog" aria-labelledby="editor-dialog-title" aria-describedby="editor-dialog-message" onCancel={e=>{e.preventDefault();settle(false);}} onClick={e=>{if(e.target===element.current)settle(false);}}>
    <div className="stack">{request.eyebrow && <span className="eyebrow">{request.eyebrow}</span>}<h2 id="editor-dialog-title">{request.title}</h2><p id="editor-dialog-message" className="muted">{request.message}</p><div className="row">
      {!request.notice && <button autoFocus className="btn" onClick={()=>settle(false)}>{request.cancelLabel||'Voltar'}</button>}<button autoFocus={request.notice} className="btn primary" onClick={()=>settle(true)}>{request.confirmLabel||'Confirmar'}</button>
    </div></div>
  </dialog>};
}
