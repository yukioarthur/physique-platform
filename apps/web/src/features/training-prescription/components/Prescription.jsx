import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPrescriptionEditor, newSeries, newSession, seriesForNewExercise, youtubeVideo, prescriptionValidityIssue } from '@physique/api';
import YoutubeVideo from './YoutubeVideo.jsx';
import ValidityFields, { ValiditySummary } from './ValidityFields.jsx';
import LoadSimulator from './LoadSimulator.jsx';
import ErrorFeedback, { useRetrySeconds } from '../../../shared/ui/Feedback.jsx';
import { Icon, Modal } from '../../../shared/ui/PortalUI.jsx';

const stages = [['start', 'Começar'], ['sessions', 'Montar sessões'], ['review', 'Revisar']];
const presets = [
  ['Base geral', '3', '10', '60'], ['Força', '4', '6', '120'], ['Hipertrofia', '4', '10', '60'],
  ['Bodybuilding', '5', '8–12', '60'], ['Resistência muscular', '3', '15', '60'], ['Potência', '3', '5', '120'],
  ['Condicionamento', '3', '12', '45'], ['Pessoa idosa', '2', '8', '60'], ['Treino adaptado', '1', '8–12', '60'],
];
const seriesFields = [
  ['repeticoesMin', 'Repetições mínimas', 'Rep. mín.', 1, 100, true],
  ['repeticoesMax', 'Repetições máximas', 'Rep. máx.', 1, 100, true],
  ['cargaSugerida', 'Carga (kg)', 'Carga (kg)', 0, 2000, false, 'any'],
  ['descansoSegundos', 'Descanso (s)', 'Pausa (s)', 0, 1800, false],
  ['rir', 'RIR', 'RIR', 0, 10, false],
];
const quantity = (count, unit, plural = unit + 's') => count + ' ' + (count === 1 ? unit : plural);
const sessionName = (item, index) => item.nome.trim() || 'Sessão ' + (index + 1);
const exerciseName = (names, id) => names[id] || 'Exercício ' + id;
const asNumber = value => value === '' ? null : Number(value);
const initialPattern = { count: '3', repetitions: '8–12', rest: '60', rir: '', orientation: '' };

function configuredSeries({ count, repetitions, rest, rir, orientation }) {
  const amount = Number(count), seconds = asNumber(rest), reserve = asNumber(rir);
  if (!Number.isInteger(amount) || amount < 1 || amount > 20) return null;
  if (seconds != null && (!Number.isInteger(seconds) || seconds < 0 || seconds > 1800)) return null;
  if (reserve != null && (!Number.isInteger(reserve) || reserve < 0 || reserve > 10)) return null;
  const parts = repetitions.trim().split(/\s*\/\s*/);
  if (parts.length !== 1 && parts.length !== amount) return null;
  const ranges = parts.map(part => part.match(/^(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?$/));
  if (ranges.some(range => !range || Number(range[1]) < 1 || Number(range[2] || range[1]) > 100 || Number(range[1]) > Number(range[2] || range[1]))) return null;
  return Array.from({ length: amount }, (_, index) => {
    const [, min, max = min] = ranges[index % ranges.length];
    return { ...newSeries(), repeticoesMin: Number(min), repeticoesMax: Number(max), descansoSegundos: seconds, rir: reserve, observacao: orientation.trim() };
  });
}

function restorePattern(saved) {
  const reps = saved.series.map(row => row.repeticoesMin === row.repeticoesMax ? String(row.repeticoesMin) : row.repeticoesMin + '–' + row.repeticoesMax);
  return { count: String(reps.length), repetitions: reps.every(rep => rep === reps[0]) ? reps[0] : reps.join(' / '),
    rest: String(saved.descansoSegundos ?? ''), rir: String(saved.rir ?? ''), orientation: saved.orientacao ?? '' };
}

function draftIssues(plan, names) {
  const issues = [];
  const validityError = prescriptionValidityIssue(plan.vigencia);
  if (validityError) issues.push({ text: validityError });
  if (!plan.nome.trim()) issues.push({ text: 'Preencha o nome do treino.' });
  if (!plan.objetivo.trim()) issues.push({ text: 'Preencha o objetivo do plano.' });
  let totalSeries = 0;
  plan.sessoes.forEach((session, index) => {
    const label = sessionName(session, index);
    if (!session.nome.trim()) issues.push({ index, text: label + ': dê um nome à sessão.' });
    if (!session.exercicios.length) issues.push({ index, text: label + ': adicione pelo menos um exercício.' });
    session.exercicios.forEach(exercise => {
      totalSeries += exercise.series.length;
      const prefix = label + ' · ' + exerciseName(names, exercise.exercicioId) + ': ';
      const id = exercise.exercicioId;
      if (exercise.series.some(row => row.repeticoesMin > row.repeticoesMax || seriesFields.some(([key, , , min, max, required, step]) => {
        const value = row[key];
        if (value == null) return required;
        return !Number.isFinite(value) || value < min || value > max || (step !== 'any' && !Number.isInteger(value));
      }))) issues.push({ index, id, text: prefix + 'revise os valores e a faixa de repetições das séries.' });
      if (exercise.videoUrl?.trim() && !youtubeVideo(exercise.videoUrl)) issues.push({ index, id, text: prefix + 'confira o link do YouTube.' });
    });
  });
  if (totalSeries > 400) issues.push({ index: 0, text: 'O plano deve ter até 400 séries. Reduza o total antes de salvar.' });
  return issues;
}

export default function Prescription({ api, student, professionalName, onError, onEditor, confirm: ask, visible = true }) {
  const [editor] = useState(() => createPrescriptionEditor({
    api, studentId: student.id, goal: student.objetivo, uuid: () => crypto.randomUUID(), onAuthError: onError,
  }));
  const state = useSyncExternalStore(editor.subscribe, editor.getSnapshot);
  const waiting = useRetrySeconds(state.errorDetails?.retryAt) > 0;
  const [stage, setStage] = useState('start');
  const [selected, setSelected] = useState(0);
  const [query, setQuery] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [usePattern, setUsePattern] = useState(false);
  const [pattern, setPattern] = useState(initialPattern);
  const [focus, setFocus] = useState('');
  const [patternMethodId, setPatternMethodId] = useState(null);
  const [templateSource, setTemplateSource] = useState('catalog');
  const [methodForm, setMethodForm] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const dragging = useRef(null);
  const stageHeading = useRef(null);
  const requestedFocus = useRef(false);
  const initializedPattern = useRef(false);

  useEffect(() => {
    onEditor?.(editor);
    editor.load();
    return () => { onEditor?.(null); editor.dispose(); };
  }, [editor, onEditor]);
  useEffect(() => {
    const before = event => {
      if (!editor.getExitState()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', before);
    return () => window.removeEventListener('beforeunload', before);
  }, [editor]);
  useEffect(() => {
    if (!requestedFocus.current) return;
    requestedFocus.current = false;
    stageHeading.current?.focus();
  }, [stage]);

  const { plan, catalog, methods, saved } = state;
  const pending = editor.hasPending();
  const disabled = state.busy || state.conflict || pending;
  const session = plan?.sessoes[selected];
  const template = usePattern ? configuredSeries(pattern) : null;
  const issues = plan ? draftIssues(plan, state.names) : [];
  const method = methods.items.find(item => String(item.id) === String(plan?.metodologiaId));
  useEffect(() => {
    if (state.loading || !plan || initializedPattern.current) return;
    initializedPattern.current = true;
    if (method?.ativo && method.padrao) restoreMethodPattern(method);
  }, [state.loading, plan, method]);
  const needsMethod = !plan?.metodologiaId || method?.ativo === false;
  const published = saved?.ultimaPublicacao;
  const isPublished = !!published && published.versao === saved.versao && !state.dirty;
  const publishDisabled = state.busy || waiting || state.conflict || (!pending && (
    issues.length > 0 || state.dirty || needsMethod || saved?.versao == null || isPublished
  ));
  const changePlan = (key, value) => editor.edit(current => { current[key] = value; });
  const changePattern = (key, value) => setPattern(current => ({ ...current, [key]: value }));
  const changeSession = change => editor.edit(current => change(current.sessoes[selected]));
  const selectSession = index => { setSelected(index); setExpanded(null); };

  function go(next) {
    if (next === stage) return;
    requestedFocus.current = true;
    setStage(next);
  }

  function moveSession(from, to) {
    if (disabled || from == null || from === to || to < 0 || to >= plan.sessoes.length) return;
    editor.edit(current => {
      const [moved] = current.sessoes.splice(from, 1);
      current.sessoes.splice(to, 0, moved);
    });
    if (selected === from) setSelected(to);
    else if (from < selected && selected <= to) setSelected(selected - 1);
    else if (to <= selected && selected < from) setSelected(selected + 1);
  }

  function addExercise(exerciseId, source) {
    const previous = session.exercicios.at(-1);
    const series = source === 'pattern' ? template : seriesForNewExercise({ previous: source === 'previous' ? previous?.series : undefined });
    changeSession(current => current.exercicios.push({ exercicioId: exerciseId, series }));
    setExpanded(exerciseId);
  }

  function restoreMethodPattern(next) {
    setTemplateSource('mine');
    setUsePattern(true);
    setPatternMethodId(next.id);
    setFocus(next.padrao.foco || '');
    setPattern(restorePattern(next.padrao));
  }

  function applyMethod(next) {
    if ((plan.metodologiaId || null) !== (next?.id ?? null)) changePlan('metodologiaId', next?.id ?? '');
    if (next?.padrao) restoreMethodPattern(next);
  }

  async function saveMethod(event) {
    event.preventDefault();
    if (!template || disabled || waiting) return;
    setMethodForm(current => ({ ...current, submitted: true }));
    const created = await editor.createMethodology({
      nome: methodForm.name.trim(), objetivo: methodForm.goal.trim(), descricao: methodForm.description.trim(),
      padrao: { foco: focus || null, series: template.map(({ repeticoesMin, repeticoesMax }) => ({ repeticoesMin, repeticoesMax })),
        descansoSegundos: template[0].descansoSegundos, rir: template[0].rir, orientacao: template[0].observacao || null },
    });
    if (created) { setMethodForm(null); restoreMethodPattern(created); }
  }

  async function reload() {
    if (!await editor.requestReload(ask)) return;
    const previous = state.saved;
    await editor.load();
    const refreshed = editor.getSnapshot();
    if (previous !== refreshed.saved) {
      const refreshedMethod = refreshed.methods.items.find(item => item.id === refreshed.plan.metodologiaId && item.ativo && item.padrao);
      if (refreshedMethod) restoreMethodPattern(refreshedMethod);
      else {
        setUsePattern(false);
        setPattern(initialPattern);
        setFocus('');
        setPatternMethodId(null);
        setTemplateSource('catalog');
      }
    }
    setSelected(0);
    setExpanded(null);
    setQuery('');
    setConfirm(false);
  }

  function save() {
    if (issues.length) { go('review'); return; }
    editor.save();
  }

  function openIssue(issue) {
    if (issue.index == null) { go('start'); return; }
    setSelected(issue.index);
    setExpanded(issue.id ?? null);
    go('sessions');
  }

  return <section className="prescription stack">
    <header className="training-hero row between">
      <div className="row"><span className="training-hero-icon"><Icon name="weight" size={23} /></span><div>
        <span className="muted small">{student.nome}</span><h1>{saved?.versao == null ? 'Novo treino' : 'Editar treino'}</h1>
      </div></div>
      {plan && <span className="pill good">{isPublished ? 'Publicado' : 'Rascunho'}</span>}
    </header>
    {state.errorDetails && <ErrorFeedback error={state.errorDetails} mode={state.errorMode} />}
    {state.notice && <p className="info" role="status">{state.notice}</p>}
    {state.loading && <p role="status">Carregando prescrição…</p>}
    {(state.conflict || !plan || pending) && !state.loading && <div><button className="btn tonal" disabled={state.busy || waiting} onClick={reload}>{pending ? 'Consultar publicação no servidor' : 'Recarregar prescrição do servidor'}</button></div>}
    {state.conflict && <p>Sua edição foi mantida. Recarregar substitui o rascunho aberto pelos dados atuais do servidor.</p>}
    {plan && <>
      <nav aria-label="Etapas do treino" className="training-steps">
        {stages.map(([id, label], index) => <button key={id} type="button" aria-current={stage === id ? 'step' : undefined} onClick={() => go(id)}><span>{index + 1}</span>{label}</button>)}
      </nav>
      {stage === 'start' && <section className="training-stage stack">
        <h2 tabIndex={-1} ref={stageHeading}>Começar o treino</h2>
        <fieldset className="assessment-fields training-setup" disabled={disabled}>
          <section className="training-pane stack training-setup-plan">
            <h3>Dados do treino</h3>
            <label className="professional-field">Nome do plano<input required maxLength={120} value={plan.nome} onChange={event => changePlan('nome', event.target.value)} /></label>
            <label className="professional-field">Objetivo do plano<input required maxLength={120} value={plan.objetivo} onChange={event => changePlan('objetivo', event.target.value)} /></label>
            <ValidityFields value={plan.vigencia} onChange={value => changePlan('vigencia', value)} issue={prescriptionValidityIssue(plan.vigencia)} />
            <div className="training-owner"><Icon name="user" /><div><span className="muted small">Profissional responsável</span><strong>{professionalName}</strong></div></div>
            <label className="professional-field">Metodologia do plano<select aria-label="Metodologia do plano" value={plan.metodologiaId ?? ''} onChange={event => applyMethod(methods.items.find(item => String(item.id) === event.target.value))}>
              <option value="">Selecionar metodologia</option>{methods.items.map(item => <option key={item.id} value={item.id} disabled={item.ativo === false}>{item.nome}{item.padrao ? ' · inclui padrão' : ''}</option>)}
            </select></label>
            {methods.page + 1 < methods.totalPages && <button className="btn quiet" type="button" disabled={waiting} onClick={editor.moreMethods}>Mais metodologias</button>}
            {method && <div className="training-method-detail"><p>{method.descricao}</p>{method.ativo && method.padrao && <button className="btn quiet" type="button" onClick={() => applyMethod(method)}>Aplicar padrão salvo <Icon name="arrow" /></button>}</div>}
          </section>
          <section className="training-pane stack training-setup-template">
            <div className="row between"><h3>Ponto de partida</h3><div className="portal-tabs compact" role="group" aria-label="Ponto de partida">
              <button type="button" aria-pressed={!usePattern} onClick={() => setUsePattern(false)}>Configuração livre</button>
              <button type="button" aria-pressed={usePattern} onClick={() => setUsePattern(true)}>Usar um padrão</button>
            </div></div>
            {!usePattern ? <div className="training-empty"><Icon name="sliders" size={24} /><p>Configure as séries de cada exercício na montagem ou escolha um padrão para começar.</p></div> : <>
              <div className="portal-tabs" role="group" aria-label="Origem do padrão">
                <button type="button" aria-pressed={templateSource === 'catalog'} onClick={() => setTemplateSource('catalog')}>Modelos por foco</button>
                <button type="button" aria-pressed={templateSource === 'mine'} onClick={() => setTemplateSource('mine')}>Minhas metodologias</button>
              </div>
              {templateSource === 'catalog' ? <div className="training-models" role="group" aria-label="Modelos por foco">
                {presets.map(([name, count, repetitions, rest]) => <button className="training-model" type="button" key={name} aria-pressed={patternMethodId === null && focus === name} onClick={() => { setPatternMethodId(null); setFocus(name); setPattern({ ...initialPattern, count, repetitions, rest }); }}>
                  <Icon name="weight" /><span><strong>{name}</strong><small>{quantity(Number(count), 'série')} · {repetitions} rep.</small></span>
                </button>)}
              </div> : <div className="training-models" role="group" aria-label="Minhas metodologias">
                {methods.items.filter(item => item.ativo !== false && item.padrao).map(item => <button className="training-model" type="button" key={item.id} aria-pressed={patternMethodId === item.id} onClick={() => applyMethod(item)}><Icon name="document" /><span><strong>{item.nome}</strong><small>{quantity(item.padrao.series.length, 'série')}{item.padrao.foco ? ' · ' + item.padrao.foco : ''}</small></span></button>)}
                {!methods.items.some(item => item.ativo !== false && item.padrao) && <p className="muted">Escolha um foco, ajuste o padrão e salve-o para reutilizar em outros treinos.</p>}
                {methods.page + 1 < methods.totalPages && <button className="btn quiet" type="button" disabled={waiting} onClick={editor.moreMethods}>Carregar mais metodologias</button>}
              </div>}
              <div className="training-pattern stack">
                <h3>{focus ? 'Ajustar padrão · ' + focus : 'Ajustar padrão'}</h3>
                <div className="training-pattern-fields">
                  <label className="professional-field">Séries do padrão<input type="number" min="1" max="20" value={pattern.count} onChange={event => changePattern('count', event.target.value)} /></label>
                  <label className="professional-field">Repetições do padrão<input value={pattern.repetitions} maxLength={220} onChange={event => changePattern('repetitions', event.target.value)} /></label>
                  <label className="professional-field">Pausa do padrão (s)<input type="number" min="0" max="1800" value={pattern.rest} onChange={event => changePattern('rest', event.target.value)} /></label>
                  <label className="professional-field">RIR (opcional)<input type="number" min="0" max="10" value={pattern.rir} onChange={event => changePattern('rir', event.target.value)} /></label>
                </div>
                <label className="professional-field">Método ou orientação<textarea aria-label="Método ou orientação" rows={2} maxLength={500} value={pattern.orientation} onChange={event => changePattern('orientation', event.target.value)} /></label>
                <div className="row between"><p className={template ? 'muted small' : 'field-feedback'}>{template ? 'O padrão se aplica a novas adições. A carga é individual.' : 'Confira as faixas, o intervalo de descanso e o RIR. Para séries diferentes, use 4 / 6 / 6.'}</p>
                  <button className="btn tonal" type="button" disabled={!template || waiting} onClick={() => setMethodForm({ name: '', goal: '', description: '' })}><Icon name="plus" /> Salvar como metodologia</button></div>
              </div>
            </>}
          </section>
        </fieldset>
      </section>}
      {stage === 'sessions' && <section className="training-stage stack">
        <div className="training-stage-intro row between"><div><h2 tabIndex={-1} ref={stageHeading}>Montar sessões</h2><p className="muted">Adicione exercícios à sessão ativa e ajuste as séries.</p></div>
          {usePattern && <button className="btn quiet" onClick={() => go('start')}>Ajustar padrão <Icon name="sliders" /></button>}
        </div>
        <fieldset className="assessment-fields training-workbench" disabled={disabled}>
          <section className="training-pane stack">
            <div className="row between"><h3>Sessões</h3><button type="button" className="btn quiet" disabled={plan.sessoes.length >= 14} onClick={() => { editor.edit(current => current.sessoes.push(newSession(plan.sessoes.length))); selectSession(plan.sessoes.length); }}><Icon name="plus" /> Sessão</button></div>
            <div className="training-session-list" role="group" aria-label="Sessões do plano">
              {plan.sessoes.map((item, index) => <button className="training-session" type="button" key={index} aria-pressed={selected === index}
                draggable={!disabled} onDragStart={event => { dragging.current = index; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', item.nome); }}
                onDragOver={event => { if (dragging.current != null) event.preventDefault(); }}
                onDrop={event => { event.preventDefault(); moveSession(dragging.current, index); dragging.current = null; }}
                onDragEnd={() => { dragging.current = null; }} onClick={() => selectSession(index)}>
                <span aria-hidden="true">⠿</span><span><strong>{sessionName(item, index)}</strong><small>{quantity(item.exercicios.length, 'exercício')}</small></span>
              </button>)}
            </div>
            <div className="row training-session-tools">
              <button type="button" className="btn quiet" disabled={selected === 0} onClick={() => moveSession(selected, selected - 1)}>Mover ↑</button>
              <button type="button" className="btn quiet" disabled={selected >= plan.sessoes.length - 1} onClick={() => moveSession(selected, selected + 1)}>Mover ↓</button>
              <button type="button" className="btn quiet" disabled={!session || plan.sessoes.length >= 14} onClick={() => {
                editor.edit(current => { const copy = structuredClone(current.sessoes[selected]); copy.nome = (copy.nome.slice(0, 112) + ' (cópia)').trim(); current.sessoes.push(copy); });
                selectSession(plan.sessoes.length);
              }}>Duplicar sessão</button>
              <button type="button" className="btn quiet" disabled={plan.sessoes.length <= 1} onClick={() => { editor.edit(current => current.sessoes.splice(selected, 1)); selectSession(Math.min(selected, plan.sessoes.length - 2)); }}>Remover sessão</button>
            </div>
          </section>
          <section className="training-pane stack">
            <h3>Biblioteca de exercícios</h3>
            <form className="training-search" onSubmit={event => { event.preventDefault(); if (!waiting && !disabled) editor.catalog(query.trim()); }}>
              <label className="portal-search"><Icon name="search" /><input type="search" aria-label="Buscar exercício" placeholder="Buscar exercício" value={query} maxLength={120} onChange={event => setQuery(event.target.value)} /></label>
              <button className="btn tonal" disabled={waiting}>Buscar</button>
            </form>
            {!catalog.items.length && <p className="muted">Nenhum exercício encontrado.</p>}
            <ul className="training-catalog">
              {catalog.items.map(exercise => {
                const inSession = session.exercicios.some(item => item.exercicioId === exercise.id);
                return <li key={exercise.id} className="stack"><div className="row between"><div><strong>{exercise.nome}</strong><p className="small muted">{exercise.grupo}</p></div>{inSession && <span className="pill good">Na sessão</span>}</div>
                  {!inSession && <div className="row">
                    {usePattern && <button type="button" className="btn tonal" disabled={!template || session.exercicios.length >= 30} onClick={() => addExercise(exercise.id, 'pattern')}>Usar padrão</button>}
                    <button type="button" className={'btn ' + (usePattern ? 'quiet' : 'tonal')} disabled={session.exercicios.length >= 30} onClick={() => addExercise(exercise.id, 'blank')}>Do zero</button>
                    {session.exercicios.length > 0 && <button type="button" className="btn quiet" disabled={session.exercicios.length >= 30} onClick={() => addExercise(exercise.id, 'previous')}>Copiar acima</button>}
                  </div>}
                </li>;
              })}
            </ul>
            {catalog.totalPages > 1 && <div className="row between"><button type="button" className="btn quiet" disabled={waiting || !catalog.page} onClick={() => editor.catalog(state.query, catalog.page - 1)}>Anterior</button><span className="muted small">{catalog.page + 1} / {catalog.totalPages}</span><button type="button" className="btn quiet" disabled={waiting || catalog.page + 1 >= catalog.totalPages} onClick={() => editor.catalog(state.query, catalog.page + 1)}>Próxima</button></div>}
          </section>
          <section className="training-pane training-active stack">
            <div className="row between"><h3>{sessionName(session, selected)}</h3><span className="muted small">{quantity(session.exercicios.length, 'exercício')}</span></div>
            <details className="training-session-details" open={!session.nome.trim() || undefined}><summary>Nome e orientação da sessão</summary>
              <div className="stack"><label className="professional-field">Nome da sessão<input required maxLength={120} value={session.nome} onChange={event => changeSession(current => { current.nome = event.target.value; })} /></label>
                <label className="professional-field">Orientação da sessão<textarea rows={2} maxLength={2000} value={session.orientacao || ''} onChange={event => changeSession(current => { current.orientacao = event.target.value; })} /></label></div>
            </details>
            {!session.exercicios.length && <div className="training-empty"><Icon name="weight" size={24} /><strong>Sessão sem exercícios</strong><p className="muted">Escolha um exercício da biblioteca para começar.</p></div>}
            {session.exercicios.map((exercise, position) => {
              const edit = change => changeSession(current => change(current.exercicios[position]));
              return <ExerciseEditor key={exercise.exercicioId} exercise={exercise} number={position + 1} name={exerciseName(state.names, exercise.exercicioId)} open={expanded === exercise.exercicioId} onToggle={() => setExpanded(expanded === exercise.exercicioId ? null : exercise.exercicioId)}
                loadSimulator={<LoadSimulator key={`${selected}/${exercise.exercicioId}`} editor={editor} plan={plan} sessionIndex={selected} exercise={exercise} name={exerciseName(state.names, exercise.exercicioId)} disabled={disabled} />}
                visible={visible} video={state.videos[exercise.exercicioId]} onEdit={edit} first={position === 0} last={position + 1 === session.exercicios.length}
                onMove={delta => changeSession(current => { const [moved] = current.exercicios.splice(position, 1); current.exercicios.splice(position + delta, 0, moved); })}
                onRemove={() => changeSession(current => current.exercicios.splice(position, 1))} />;
            })}
          </section>
        </fieldset>
      </section>}
      {stage === 'review' && <section className="training-stage stack">
        <div className="training-stage-intro"><h2 tabIndex={-1} ref={stageHeading}>Revisar treino</h2><p className="muted">Confira o aluno, a metodologia e a ordem das sessões.</p></div>
        <div className="training-review">
          <div className="training-pane stack">
            <div><p className="muted small">{student.nome}</p><h3>{plan.nome.trim() || 'Plano sem nome'}</h3><p className="muted">{plan.objetivo}</p></div>
            <ValiditySummary value={plan.vigencia} />
            {published && <ValiditySummary value={published.vigencia} label="Última versão publicada" />}
            <ol className="training-review-list">{plan.sessoes.map((item, index) => <li key={index}>
              <div className="row between"><strong>{sessionName(item, index)}</strong><button className="btn quiet" disabled={pending} onClick={() => openIssue({ index })}>Editar sessão</button></div>
              {item.exercicios.length ? <ul>{item.exercicios.map(exercise => <li className="row between" key={exercise.exercicioId}><span>{exerciseName(state.names, exercise.exercicioId)}</span><span className="muted small">{quantity(exercise.series.length, 'série')}</span></li>)}</ul> : <p className="muted small">Sem exercícios</p>}
            </li>)}</ol>
          </div>
          <div className="training-pane stack">
            <fieldset className="assessment-fields stack" disabled={disabled}>
              <label className="professional-field">Metodologia do plano<select aria-label="Metodologia do plano" value={plan.metodologiaId ?? ''} onChange={event => changePlan('metodologiaId', event.target.value)}>
                <option value="">Selecionar metodologia</option>{methods.items.map(item => <option key={item.id} value={item.id} disabled={item.ativo === false}>{item.nome}</option>)}
              </select></label>
              {methods.page + 1 < methods.totalPages && <button className="btn quiet" type="button" disabled={waiting} onClick={editor.moreMethods}>Mais metodologias</button>}
            </fieldset>
            <h3>Pendências</h3>
            {issues.length > 0 || needsMethod || state.dirty ? <ul className="training-checklist">
              {issues.map(issue => <li key={[issue.index, issue.id, issue.text].join('/')}><button type="button" className="training-issue" onClick={() => openIssue(issue)}>{issue.text}<Icon name="next" size={13} /></button></li>)}
              {needsMethod && <li>Selecione uma metodologia para publicar.</li>}
              {state.dirty && <li>Salve o rascunho antes da publicação.</li>}
            </ul> : <p className="muted">{isPublished ? 'Esta versão já está publicada.' : 'Tudo pronto para publicar.'}</p>}
          </div>
        </div>
      </section>}
      <footer className="training-footer">
        <span className="small muted" role="status">{isPublished ? 'Treino publicado' : state.dirty ? 'Alterações por salvar' : 'Rascunho salvo no servidor'}</span>
        <div className="row">
          {stage !== 'start' && <button className="btn quiet" onClick={() => go(stage === 'review' ? 'sessions' : 'start')}>Voltar</button>}
          <button className={'btn ' + (stage === 'review' && state.dirty ? 'primary' : 'tonal')} disabled={disabled || waiting || !state.dirty || (stage === 'review' && issues.length > 0)} onClick={save}>Salvar rascunho</button>
          {stage === 'start' && <button className="btn primary" onClick={() => go('sessions')}>Montar sessões <Icon name="arrow" /></button>}
          {stage === 'sessions' && <button className="btn primary" onClick={() => go('review')}>Revisar treino <Icon name="arrow" /></button>}
          {stage === 'review' && <button className={'btn ' + (state.dirty ? 'tonal' : 'primary')} disabled={publishDisabled} onClick={() => setConfirm(true)}>{pending ? 'Conferir publicação pendente' : 'Publicar treino'}</button>}
        </div>
      </footer>
      {confirm && <Modal title={'Publicar treino para ' + student.nome + '?'} onClose={() => { if (!state.busy) setConfirm(false); }}>
        <p><strong>{plan.nome}</strong> · {quantity(plan.sessoes.length, 'sessão', 'sessões')}</p>
        <ValiditySummary value={plan.vigencia} />
        <p className="muted">O aluno passará a consultar esta versão. Execuções e versões anteriores serão preservadas.</p>
        <div className="row publication-actions"><button className="btn quiet" disabled={state.busy} onClick={() => setConfirm(false)}>Voltar à revisão</button><button className="btn primary" disabled={state.busy || waiting} onClick={async () => { await editor.publish(); setConfirm(false); }}><Icon name="check" /> Confirmar publicação</button></div>
      </Modal>}
      {methodForm && <Modal title="Salvar metodologia reutilizável" onClose={() => { if (!state.busy) setMethodForm(null); }}>
        <p className="muted">O padrão vai para seu catálogo pessoal e poderá iniciar outros treinos.</p>
        {methodForm.submitted && state.errorDetails && (state.errorDetails.status === 409
          ? <p className="field-feedback" role="alert">Já existe uma metodologia com esse nome. Use outro nome ou consulte seu catálogo.</p>
          : <ErrorFeedback error={state.errorDetails} mode={state.errorMode} />)}
        <form className="stack" onSubmit={saveMethod}>
          <label className="professional-field">Nome da metodologia<input required maxLength={120} value={methodForm.name} onChange={event => setMethodForm({ ...methodForm, name: event.target.value })} /></label>
          <label className="professional-field">Objetivo da metodologia<input required maxLength={120} value={methodForm.goal} onChange={event => setMethodForm({ ...methodForm, goal: event.target.value })} /></label>
          <label className="professional-field">Diretrizes da metodologia<textarea required rows={3} maxLength={2000} value={methodForm.description} onChange={event => setMethodForm({ ...methodForm, description: event.target.value })} /></label>
          <button className="btn primary" disabled={state.busy || waiting}>Salvar metodologia</button>
        </form>
      </Modal>}
    </>}
  </section>;
}

function ExerciseEditor({ exercise, number, name, open, onToggle, onEdit, first, last, onMove, onRemove, video, visible, loadSimulator }) {
  return <article className="training-exercise">
    <button className="training-exercise-toggle" type="button" aria-expanded={open} onClick={onToggle}>
      <span className="training-exercise-number">{number}</span><span><strong>{name}</strong><small>{quantity(exercise.series.length, 'série')}</small></span><Icon name="chevron" />
    </button>
    {open && <div className="training-exercise-fields stack">
      <div className="training-series-table" role="region" aria-label={'Séries de ' + name} tabIndex={0}>
        <table><thead><tr><th scope="col">Série</th>{seriesFields.map(([key, , label]) => <th key={key} scope="col">{label}</th>)}<th scope="col" aria-label="Ações" /></tr></thead>
          <tbody>{exercise.series.map((row, index) => <tr key={index}><th scope="row">{index + 1}</th>
            {seriesFields.map(([key, label, , min, max, required, step = '1']) => <td key={key}><input aria-label={label + ' da série ' + (index + 1)} type="number" min={min} max={max} step={step} required={required} value={row[key] ?? ''} onChange={event => onEdit(current => { current.series[index][key] = asNumber(event.target.value); })} /></td>)}
            <td><button type="button" className="icon-btn quiet" aria-label={'Remover série ' + (index + 1)} disabled={exercise.series.length <= 1} onClick={() => onEdit(current => current.series.splice(index, 1))}><Icon name="close" size={14} /></button></td>
          </tr>)}</tbody></table>
      </div>
      <div className="row between"><button className="btn quiet" type="button" disabled={exercise.series.length >= 20} onClick={() => onEdit(current => current.series.push({ ...current.series.at(-1) }))}><Icon name="plus" /> Série</button>
        <details className="training-exercise-options"><summary>Opções do exercício</summary><div className="row">
          <button className="btn quiet" disabled={first} onClick={() => onMove(-1)}>Subir exercício</button><button className="btn quiet" disabled={last} onClick={() => onMove(1)}>Descer exercício</button><button className="btn quiet" onClick={onRemove}>Remover exercício</button>
        </div></details>
      </div>
      {loadSimulator}
      <details className="training-session-details" open={exercise.videoUrl?.trim() && !youtubeVideo(exercise.videoUrl) ? true : undefined}><summary>Orientações e vídeo</summary><div className="stack">
        {exercise.series.map((row, index) => <label className="professional-field" key={index}>Orientação da série {index + 1}<textarea rows={2} maxLength={500} value={row.observacao || ''} onChange={event => onEdit(current => { current.series[index].observacao = event.target.value; })} /></label>)}
        <label className="professional-field">Vídeo do YouTube (opcional)<input type="url" maxLength={500} value={exercise.videoUrl || ''} onChange={event => onEdit(current => { current.videoUrl = event.target.value; })} /></label>
        {visible && <YoutubeVideo source={exercise.videoUrl?.trim() ? exercise.videoUrl : video} />}
      </div></details>
    </div>}
  </article>;
}
