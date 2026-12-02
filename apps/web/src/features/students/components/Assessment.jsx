import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AssessmentSummary } from '../../../shared/ui/presentation.jsx';
import ErrorFeedback, { FieldFeedback, useRetrySeconds } from '../../../shared/ui/Feedback.jsx';

const toDraft = a => ({ objetivo: a.objetivoAtual, experiencia: a.experiencia || '', diasSemana: a.diasSemana ?? '', duracaoMinutos: a.duracaoMinutos ?? '', localTreino: a.localTreino || '', restricoes: a.restricoes || '', observacoes: a.observacoes || '', metodologiaId: a.metodologia?.id ?? '' });
const emptyMethod = { nome: '', objetivo: '', descricao: '' };

export default function Assessment({ api, student, guardRef, onSaved, onError }) {
  const [saved, setSaved] = useState(null), [draft, setDraft] = useState(null), [editing, setEditing] = useState(false);
  const [methods, setMethods] = useState({ items: [], page: 0, totalPages: 0 }), [method, setMethod] = useState(emptyMethod), [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(null), [conflict, setConflict] = useState(false), [notice, setNotice] = useState('');
  const active = useRef(null), lock = useRef(false);
  const original = saved ? toDraft(saved) : null;
  const dirty = editing && (
    (draft && original && Object.keys(original).some(key => String(original[key]) !== String(draft[key]))) ||
    Object.keys(emptyMethod).some(key => method[key] !== emptyMethod[key])
  );
  useImperativeHandle(guardRef, () => ({
    async requestLeave(ask) {
      if (lock.current) {
        await ask({
          title: 'Aguarde a anamnese',
          message: 'Há uma operação em andamento. Aguarde a conclusão antes de sair da ficha.',
          notice: true,
          confirmLabel: 'Voltar à ficha',
        });
        return false;
      }
      if (!dirty) return true;
      const discarded = await ask({
        title: 'Sair da anamnese sem salvar?',
        message: 'Há alterações na anamnese ou na nova metodologia. Você pode continuar editando ou descartá-las.',
        cancelLabel: 'Continuar editando',
        confirmLabel: 'Descartar alterações',
      });
      return discarded && !lock.current;
    },
  }), [dirty]);
  useEffect(() => {
    const beforeUnload = event => {
      if (!dirty && !lock.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);
  const waiting = useRetrySeconds(error?.cause.retryAt) > 0;
  const fail = (cause, form) => { setError({ cause, form }); if (cause.status === 401) onError(cause); };
  const assessmentError = error?.form === 'assessment' ? error.cause : null;
  const methodError = error?.form === 'method' ? error.cause : null;
  async function load(signal) {
    setBusy(true); setError(null);
    try {
      const [a, m] = await Promise.all([api.assessment(student.id, signal), api.methodologies(0, signal)]);
      if (signal.aborted) return;
      setSaved(a); setDraft(toDraft(a)); setMethods(m); setEditing(!a.registrada); setConflict(false); setAdding(false); setMethod(emptyMethod); setNotice(''); onSaved(a.objetivoAtual);
    } catch (e) { if (!signal.aborted) fail(e); }
    finally { if (!signal.aborted) setBusy(false); }
  }
  useEffect(() => {
    const controller = new AbortController(); active.current = controller;
    load(controller.signal);
    return () => controller.abort();
  }, [student.id]);
  async function perform(fn, form) {
    if (lock.current || waiting) return;
    lock.current = true; setBusy(true); setError(null); setNotice('');
    const signal = active.current.signal;
    try { await fn(signal); } catch (e) { if (!signal.aborted) fail(e, form); }
    finally { lock.current = false; if (!signal.aborted) setBusy(false); }
  }
  async function save(e) {
    e.preventDefault();
    await perform(async signal => {
      try {
        const a = await api.saveAssessment(student.id, { ...draft, versao: saved.versao, objetivoAnterior: saved.objetivoAtual,
          diasSemana: draft.diasSemana === '' ? null : Number(draft.diasSemana), duracaoMinutos: draft.duracaoMinutos === '' ? null : Number(draft.duracaoMinutos), metodologiaId: draft.metodologiaId === '' ? null : Number(draft.metodologiaId) });
        if (signal.aborted) return;
        setSaved(a); setDraft(toDraft(a)); setEditing(false); setConflict(false); setNotice('Anamnese e metodologia salvas.'); onSaved(a.objetivoAtual);
      } catch (e) { if (!signal.aborted && e.status === 409) setConflict(true); throw e; }
    }, 'assessment');
  }
  const set = (key, value) => setDraft(d => ({ ...d, [key]: value }));
  const options = saved?.metodologia && !methods.items.some(m => m.id === saved.metodologia.id) ? [saved.metodologia, ...methods.items] : methods.items;
  return <div className="stack assessment">
    <section className="card stack"><div className="row between"><h2>Anamnese e metodologia</h2>{saved?.registrada && !editing && <button className="btn" disabled={busy} onClick={() => { setEditing(true); setNotice(''); }}>Editar anamnese</button>}</div>
      <p className="muted">Registro do seu acompanhamento. Campos opcionais vazios ficam como não informados.</p>
      {busy && <p role="status">{saved ? 'Salvando ou consultando…' : 'Carregando…'}</p>}
      {error && (!methodError || !adding) && <ErrorFeedback error={error.cause} mode={error.form ? 'write' : 'read'} />}
      {notice && <p className="info" role="status">{notice}</p>}
      {!saved && !busy && ![403, 404].includes(error?.cause.status) && <button className="btn" disabled={waiting} onClick={() => load(active.current.signal)}>Tentar carregar novamente</button>}
      {saved?.revisaoNecessaria && <p className="alert warn">O objetivo atual mudou desde a sua última avaliação. Revise o acompanhamento antes de salvar.</p>}
      {conflict && <div className="stack"><p>Sua edição foi mantida. Recarregar substitui os campos pelos dados atuais do servidor.</p><button className="btn" disabled={busy || waiting} onClick={() => load(active.current.signal)}>Recarregar e substituir esta edição</button></div>}
      {editing && draft && <form className="stack" onSubmit={save}>
        <fieldset disabled={busy} className="assessment-fields stack">
          <label className="professional-field">Objetivo<FieldFeedback error={assessmentError} field="objetivo"><input required maxLength={120} value={draft.objetivo} onChange={e => set('objetivo', e.target.value)} /></FieldFeedback></label>
          <label className="professional-field">Experiência de treino<FieldFeedback error={assessmentError} field="experiencia"><textarea rows={2} maxLength={400} value={draft.experiencia} onChange={e => set('experiencia', e.target.value)} /></FieldFeedback></label>
          <div className="professional-fields"><label className="professional-field">Dias por semana<FieldFeedback error={assessmentError} field="diasSemana"><input type="number" min={1} max={7} step={1} value={draft.diasSemana} onChange={e => set('diasSemana', e.target.value)} /></FieldFeedback></label>
            <label className="professional-field">Minutos por sessão<FieldFeedback error={assessmentError} field="duracaoMinutos"><input type="number" min={5} max={240} step={1} value={draft.duracaoMinutos} onChange={e => set('duracaoMinutos', e.target.value)} /></FieldFeedback></label></div>
          <label className="professional-field">Local de treino<FieldFeedback error={assessmentError} field="localTreino"><input maxLength={120} value={draft.localTreino} onChange={e => set('localTreino', e.target.value)} /></FieldFeedback></label>
          <div className="info stack"><strong>Dados de saúde</strong><p>Registre somente as restrições necessárias para orientar o treino. Evite incluir laudos, exames, documentos ou dados de terceiros.</p>
            <a href="?documento=privacidade" target="_blank" rel="noopener noreferrer">Aviso de Privacidade (abre em nova aba)</a>
          </div>
          <label className="professional-field">Lesões e restrições relatadas<FieldFeedback error={assessmentError} field="restricoes"><textarea rows={3} maxLength={2000} value={draft.restricoes} onChange={e => set('restricoes', e.target.value)} /></FieldFeedback></label>
          <label className="professional-field">Observações do acompanhamento<FieldFeedback error={assessmentError} field="observacoes"><textarea rows={3} maxLength={2000} value={draft.observacoes} onChange={e => set('observacoes', e.target.value)} /></FieldFeedback></label>
          <label className="professional-field">Metodologia escolhida<FieldFeedback error={assessmentError} field="metodologiaId"><select value={draft.metodologiaId} onChange={e => set('metodologiaId', e.target.value)}><option value="">Não definida</option>{options.map(m => <option value={m.id} key={m.id}>{m.nome}{!m.ativo ? ' (arquivada)' : ''}</option>)}</select></FieldFeedback></label>
          {options.find(m => String(m.id) === String(draft.metodologiaId)) && <p className="assessment-text muted">{options.find(m => String(m.id) === String(draft.metodologiaId)).descricao}</p>}
          {methods.page + 1 < methods.totalPages && <button type="button" className="btn" onClick={() => perform(async signal => { const next = await api.methodologies(methods.page + 1, signal); if (!signal.aborted) setMethods(m => ({ ...next, items: [...m.items, ...next.items.filter(n => !m.items.some(x => x.id === n.id))] })); })}>Carregar mais metodologias</button>}
          <button type="button" className="btn" onClick={() => setAdding(a => !a)}>{adding ? 'Fechar nova metodologia' : 'Cadastrar metodologia'}</button>
          <div className="row"><button className="btn primary" disabled={conflict || waiting}>Salvar anamnese</button>{saved.registrada && <button type="button" className="btn" onClick={() => { setDraft(toDraft(saved)); setEditing(false); setError(null); setConflict(false); setAdding(false); setMethod(emptyMethod); }}>Cancelar edição</button>}</div>
        </fieldset>
      </form>}
    </section>
    {editing && adding && <section className="card stack"><h3>Nova metodologia</h3><p className="muted">Descreva sua orientação. A escolha é manual; este registro não gera prescrições automaticamente.</p>{methodError && <ErrorFeedback error={methodError} mode="write" />}<form className="stack" onSubmit={e => { e.preventDefault(); perform(async signal => {
      const created = await api.createMethodology(method);
      if (signal.aborted) return;
      setMethods(m => ({ ...m, items: [created, ...m.items] })); set('metodologiaId', created.id); setMethod(emptyMethod); setAdding(false); setNotice('Metodologia cadastrada. Salve a anamnese para associá-la ao aluno.');
    }, 'method'); }}><fieldset disabled={busy} className="assessment-fields stack">
      <label className="professional-field">Nome da metodologia<FieldFeedback error={methodError} field="nome"><input required maxLength={120} value={method.nome} onChange={e => setMethod(m => ({ ...m, nome: e.target.value }))} /></FieldFeedback></label>
      <label className="professional-field">Objetivo da metodologia<FieldFeedback error={methodError} field="objetivo"><input required maxLength={120} value={method.objetivo} onChange={e => setMethod(m => ({ ...m, objetivo: e.target.value }))} /></FieldFeedback></label>
      <label className="professional-field">Orientação da metodologia<FieldFeedback error={methodError} field="descricao"><textarea required rows={4} maxLength={2000} value={method.descricao} onChange={e => setMethod(m => ({ ...m, descricao: e.target.value }))} /></FieldFeedback></label><button className="btn primary" disabled={waiting}>Cadastrar metodologia e selecionar</button>
    </fieldset></form></section>}
    {saved?.registrada && !editing && <><AssessmentSummary assessment={saved} />
      {saved.metodologia && <section className="card stack"><h3>{saved.metodologia.nome}</h3><p>Objetivo: {saved.metodologia.objetivo}</p><p className="assessment-text">{saved.metodologia.descricao}</p></section>}</>}
  </div>;
}
