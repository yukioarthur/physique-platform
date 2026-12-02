import React, { useEffect, useRef, useState } from 'react';
import { describePerformedEffort, estimateOneRepMax } from '@physique/api';
import ErrorFeedback, { useRetrySeconds } from '../../../shared/ui/Feedback.jsx';

export default function ResultSets({ api, studentId, resultId, onError }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState(null);
  const waiting = useRetrySeconds(error?.retryAt) > 0;
  const requestedPage = useRef(0);
  const [estimates, setEstimates] = useState(false);
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), [studentId, resultId]);
  async function read(page = 0) {
    if (busy || waiting) return;
    requestedPage.current = page;
    request.current?.abort(); const controller = new AbortController(); request.current = controller;
    setBusy(true); setError(null);
    try { const next = await api.resultSets(studentId, resultId, page, controller.signal); if (!controller.signal.aborted) setData(next); }
    catch (e) { if (!controller.signal.aborted) { setError(e); if ([403, 404].includes(e.status)) setData(null); if (e.status === 401) onError(e); } }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  return <div className="stack" style={{ marginTop: 12 }}><button className="btn sm" aria-expanded={open} onClick={() => { setOpen(v => !v); if (!open && !data && !busy && !error) read(); }}>{open ? 'Fechar detalhes' : 'Detalhes das séries'}</button>
    {open && <>{busy && <p role="status">Consultando séries…</p>}{error && <ErrorFeedback error={error} onRetry={() => read(requestedPage.current)} onBack={() => setOpen(false)} />}
      {data && <><p className="small muted">{data.totalElements} séries detalhadas</p>{!data.items.length && <p className="muted">Este registro não possui séries detalhadas. O resumo original permanece no histórico.</p>}
        {!!data.items.length && <button type="button" className="btn sm" aria-pressed={estimates} onClick={() => setEstimates(value => !value)}>{estimates ? 'Ocultar estimativas de 1RM' : 'Ver estimativas de 1RM'}</button>}
        {estimates && <p className="small muted">Brzycki: carga ÷ (1,0278 − 0,0278 × repetições). Carga positiva, 1–10 repetições e RIR zero informado. Use somente em movimentos dinâmicos com carga externa; não em isometria, assistência ou peso corporal. Estimativa, não teste de força nem prescrição. Não compare exercícios ou equipamentos.</p>}
        <div className="list">{data.items.map(row => <div key={row.id} className="professional-result"><strong>{row.exercicio} · série {row.numeroSerie}</strong><p>{row.repeticoes} repetições × {row.peso} kg</p>{describePerformedEffort(row) && <p className="small muted">{describePerformedEffort(row)}</p>}
          {estimates && <p className="small muted">{estimateOneRepMax(row) == null ? 'Estimativa indisponível nesta série.' : `1RM estimado: ≈ ${estimateOneRepMax(row).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg`}</p>}</div>)}</div>
        <div className="row"><button className="btn sm" disabled={busy || waiting || !data.page} onClick={() => read(data.page - 1)}>Séries anteriores</button><button className="btn sm" disabled={busy || waiting || data.page + 1 >= data.totalPages} onClick={() => read(data.page + 1)}>Mais séries</button></div>
      </>}
    </>}
  </div>;
}
