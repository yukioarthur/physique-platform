import { useEffect, useRef, useState } from 'react';

// Filter keys and cleanup isolate responses by query and mounted identity.
export function useRemoteQuery(api, operation, params, onAuthError) {
  const key=params?JSON.stringify(params):null;
  const [state,setState]=useState({key:null,data:null,error:null,busy:false});
  const [attempt,retry]=useState(0);const auth=useRef(onAuthError);auth.current=onAuthError;
  useEffect(()=>{
    if(!key)return;
    const controller=new AbortController();let active=true;
    setState({key,data:null,error:null,busy:true});
    api[operation](JSON.parse(key),controller.signal).then(data=>{if(active)setState({key,data,error:null,busy:false});})
      .catch(error=>{if(!active||controller.signal.aborted)return;setState({key,data:null,error,busy:false});if(error.status===401)auth.current?.(error);});
    return()=>{active=false;controller.abort();};
  },[api,operation,key,attempt]);
  const current=key&&state.key===key?state:{data:null,error:null,busy:!!key};
  return {...current,retry:()=>retry(v=>v+1)};
}
