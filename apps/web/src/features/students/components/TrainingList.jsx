import React, { useEffect, useState } from 'react';
import { Icon, Modal, Notice } from '../../../shared/ui/PortalUI.jsx';
import ErrorFeedback from '../../../shared/ui/Feedback.jsx';

const scopes = [['all', 'Todos'], ['current', 'Atuais'], ['draft', 'Rascunhos'], ['previous', 'Anteriores']];

function useStudentTraining(api, studentId, onError) {
  const [state, setState] = useState({ busy: true, data: null, error: null, attempt: 0 });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api.prescription(studentId, signal).then(data => {
      if (!signal.aborted) setState(current => ({ ...current, data, busy: false, error: null }));
    }).catch(error => {
      if (signal.aborted) return;
      if (error.status === 401) onError(error);
      else setState(current => ({ ...current, error, busy: false }));
    });
    return () => controller.abort();
  }, [api, studentId, state.attempt]);
  const retry = () => setState(current => ({ ...current, busy: true, error: null, attempt: current.attempt + 1 }));
  return { ...state, retry };
}

export function TrainingOverview({ api, student, onEdit, onList, onError }) {
  const state = useStudentTraining(api, student.id, onError);
  const published = state.data?.ultimaPublicacao;
  const plan = published && published.versao === state.data.versao ? state.data.plano : null;
  return <section className="profile-panel stack">
    <h3>Treino em andamento</h3><div className="row training-overview-actions">
      <button className="btn primary" disabled={state.busy || !!state.error} onClick={onEdit}><Icon name={state.data?.plano ? 'edit' : 'plus'} /> {state.data?.plano ? 'Editar treino' : 'Novo treino'}</button>
      {published && <button className="btn quiet" onClick={onList}>Abrir treino <Icon name="arrow" /></button>}
    </div>
    {state.busy && <p className="muted" role="status">Consultando plano publicado…</p>}
    {state.error && <ErrorFeedback error={state.error} onRetry={state.retry} />}
    {!state.busy && !state.error && !published && <p className="muted">Nenhum treino publicado para este aluno.</p>}
    {published && <strong>{plan?.nome || 'Publicação #' + published.id}</strong>}
    {plan && <ul>{plan.sessoes.map((item, index) => <li key={index}><span>{item.nome}</span><span className="muted">{item.exercicios.length} exercício(s)</span></li>)}</ul>}
  </section>;
}

export default function TrainingList({ api, student, onEdit, onError }) {
  const [scope, setScope] = useState('all');
  const [opened, setOpened] = useState(null);
  const state = useStudentTraining(api, student.id, onError);

  const draft = state.data?.plano;
  const published = state.data?.ultimaPublicacao;
  const corresponding = draft && published?.versao === state.data?.versao;
  const cards = [
    ...(published ? [{ kind: 'current', label: 'Atual', title: corresponding ? draft.nome : 'Publicação #' + published.id, plan: corresponding ? draft : null }] : []),
    ...(draft && !corresponding ? [{ kind: 'draft', label: 'Rascunho', title: draft.nome, plan: draft }] : []),
  ].filter(item => scope === 'all' || scope === item.kind);
  return <section className="stack training-list">
    <div className="row between"><h2>Treinos</h2><button className="btn primary" disabled={state.busy} onClick={onEdit}><Icon name={draft ? 'edit' : 'plus'} />{draft ? 'Editar rascunho' : 'Novo treino'}</button></div>
    <div className="portal-tabs" role="group" aria-label="Filtrar treinos">{scopes.map(([id,label]) => <button key={id} aria-pressed={id === scope} onClick={() => setScope(id)}>{label}</button>)}</div>
    {state.busy && <p role="status">Consultando treinos…</p>}
    {state.error && <ErrorFeedback error={state.error} onRetry={state.retry} />}
    {!state.busy && !state.error && !cards.length && <p className="portal-empty">{scope === 'previous' ? 'A API mantém as versões publicadas. A consulta de todos os planos anteriores ainda depende de integração.' : 'Nenhum treino neste recorte.'}</p>}
    {cards.map(item => <article className="training-card row between" key={item.kind}><div className="row"><Icon name="weight" /><div><h3>{item.title}</h3><p className="muted">{item.plan ? item.plan.sessoes.length + ' sessão(ões)' : 'Versão publicada'}</p></div></div><div className="stack"><Notice accent={item.kind === 'current' ? 'positive' : 'neutral'}>{item.label}</Notice><div className="row"><button className="btn quiet" onClick={() => setOpened(item)}>Abrir treino <Icon name="next" /></button>{(item.kind === 'draft' || corresponding) && <button className="btn tonal" onClick={onEdit}><Icon name="edit" /> Editar</button>}</div></div></article>)}
    {opened && <Modal title={opened.title} onClose={() => setOpened(null)}>{opened.plan ? <>
      <p className="muted">{opened.plan.objetivo}</p><ul className="portal-rows">{opened.plan.sessoes.map((item,index) => <li key={index} className="row between"><strong>{item.nome}</strong><span>{item.exercicios.length} exercício(s)</span></li>)}</ul>
    </> : <p>A referência da publicação está disponível. O detalhamento desta versão precisa de uma consulta própria.</p>}</Modal>}
  </section>;
}
