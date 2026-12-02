import React, { useEffect, useId, useState } from 'react';
import { errorPresentation, fieldError, remainingSeconds } from '@physique/api';

export function useRetrySeconds(until) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    if (!until || until<=Date.now()) return;
    const timer = setInterval(() => {const current=Date.now();setNow(current);if(current>=until)clearInterval(timer);}, 1000);
    return () => clearInterval(timer);
  }, [until]);
  return remainingSeconds(until, now);
}

export function FieldFeedback({ error, field, children }) {
  const id = useId();
  const message = fieldError(error, field);
  if (!message) return children;
  return <>
    {React.cloneElement(children, { 'aria-invalid': true, 'aria-describedby': id })}
    <span id={id} className="small field-feedback">{message}</span>
  </>;
}

export default function ErrorFeedback({ error, mode = 'read', retryAt, onRetry, onBack }) {
  const until=retryAt||error?.retryAt,seconds=useRetrySeconds(until),feedback=errorPresentation(error,{mode,waitExpired:!!until&&seconds===0});
  return <section className="stack feedback" data-tone={feedback.tone} aria-label={feedback.title}>
    <div role="alert"><strong>{feedback.title}</strong><p>{feedback.message}</p></div>
    {seconds > 0 && <p role="timer" aria-live="off">Nova tentativa em {seconds} s.</p>}
    {feedback.action === 'retry' && onRetry && <button className="btn" disabled={seconds > 0} onClick={onRetry}>Tentar novamente</button>}
    {feedback.action === 'back' && onBack && <button className="btn" onClick={onBack}>Voltar</button>}
  </section>;
}
