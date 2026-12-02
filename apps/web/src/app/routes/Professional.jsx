import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import actionTokens from '../../../../../packages/design-tokens/src/actions.json';
import { createProfessionalClient } from '@physique/api';
import { Avatar, Pill } from '../../shared/ui/presentation.jsx';
import { Assessment, StudentDirectory, TrainingList, TrainingOverview, EndLinkDialog } from '../../features/students';
import { Prescription } from '../../features/training-prescription';
import { ResultSets } from '../../features/training-history';
import { Evolution } from '../../features/progress';
import { PortalDashboard, StudentDashboard } from '../../features/progress/components/PortalDashboard.jsx';
import MessageCenter from '../../features/messages/components/MessageCenter.jsx';
import PortalSettings from '../../features/settings/components/PortalSettings.jsx';
import { LegalLinks } from '../../features/settings/components/LegalDocuments.jsx';
import { PersonalHeader, PersonalSidebar } from '../layouts/PersonalShell.jsx';
import { Icon } from '../../shared/ui/PortalUI.jsx';
import { dashboardMonths } from '../../features/progress/model/dashboardPeriod.js';
import '../../features/students/components/professional.css';
import '../../shared/styles/portal.css';
import { useEditorDialog } from '../../shared/ui/EditorDialog.jsx';
import ErrorFeedback, { FieldFeedback, useRetrySeconds } from '../../shared/ui/Feedback.jsx';

const api = createProfessionalClient();
const Showcase = lazy(() => import('../../features/showcase/components/Showcase.jsx'));
const emptyList = { items: [], page: 0, totalPages: 0, totalElements: 0 };
const emptyForm = { nome: '', email: '', senha: '', idade: '', pesoCorporal: '', objetivo: '' };
const initialFilters = { query: '', order: 'NOME_ASC' };
const initialInterval = { Mensal: dashboardMonths()[0].value, Semanal: 'Semana atual', start: '', end: '' };
const accessDenied = error => [403, 404].includes(error?.status);
const actionStyles = Object.fromEntries(Object.entries(actionTokens).map(([theme, colors]) => [theme, {
  '--action': colors.accent, '--action-fill': colors.fill, '--action-on': colors.onFill,
  '--action-fill-hover': colors.fillPressed, '--action-surface': colors.surface, '--action-hover': colors.surfacePressed,
  '--control-neutral': colors.neutral, '--control-neutral-hover': colors.neutralPressed,
  '--control-on-neutral': colors.onNeutral, '--whatsapp-mark': colors.whatsapp,
}]));

export default function Professional() {
  const [phase, setPhase] = useState('loading'), [identity, setIdentity] = useState(null);
  const [error, setError] = useState(null), [busy, setBusy] = useState(false), [notice, setNotice] = useState('');
  const [list, setList] = useState(emptyList), [selected, setSelected] = useState(null), [creating, setCreating] = useState(false);
  const [filters, setFilters] = useState(initialFilters), [page, setPage] = useState(0);
  const [initialView, setInitialView] = useState('overview'), [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [version, setVersion] = useState(0);
  const [area, setArea] = useState('dashboard');
  const [theme, setTheme] = useState('dark');
  const [period, setPeriod] = useState('Mensal'), [interval, setIntervalValue] = useState(initialInterval);
  const [settingsDestination, setSettingsDestination] = useState('account');
  const [visited, setVisited] = useState([]);
  const [messageTarget, setMessageTarget] = useState(null);
  const [chosen, setChosen] = useState(() => new Map());
  const [curriculum, setCurriculum] = useState([]);
  const [closingStudent,setClosingStudent]=useState(null);
  const guards=useRef(new Map());
  const onGuard=useCallback((key,guard)=>{if(guard)guards.current.set(key,guard);else guards.current.delete(key);},[]);
  const onClosingGuard=useCallback(guard=>onGuard('closing',guard),[onGuard]);
  const [retryAt, setRetryAt] = useState(0);
  const locked = useRef(false), listGeneration = useRef(0);
  const editorRef=useRef(null), assessmentGuard=useRef(null),identityRef=useRef(null);identityRef.current=identity?.id;
  const onEditor=useCallback(editor=>{editorRef.current=editor;},[]);
  const {ask,cancel,dialog}=useEditorDialog();
  useEffect(()=>{cancel();},[phase,identity?.id,selected]);
  useEffect(()=>{setClosingStudent(null);},[identity?.id,phase]);
  async function navigate(action) {
    const owner = identityRef.current, editor = editorRef.current, assessment = assessmentGuard.current;
    const currentGuards=[...guards.current.entries()];
    for(const [,guard] of currentGuards)if(!await guard.requestLeave(ask))return;
    if (assessment && !await assessment.requestLeave(ask)) return;
    if (editor && !await editor.requestLeave(ask)) return;
    if (owner === identityRef.current && editor === editorRef.current && assessment === assessmentGuard.current && currentGuards.every(([key,guard])=>guards.current.get(key)===guard)) action();
  }

  const removeUnavailableStudent = useCallback(id => {
    setSelected(current => current === id ? null : current);
    setList(current => {
      const items = current.items.filter(student => student.id !== id);
      return items.length === current.items.length ? current : { ...current, items, totalElements: current.totalElements - 1 };
    });
    setChosen(current => { const next = new Map(current); next.delete(id); return next; });
    setNotice('O acesso à ficha desse aluno está indisponível.');
    listGeneration.current++;
    setVersion(current => current + 1);
  }, []);

  const errorRef = useRef(null), createButton = useRef(null);
  const mainRef = useRef(null);
  useEffect(() => {
    if (phase !== 'ready') return;
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [area, phase]);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  const reset = () => {
    listGeneration.current++; setIdentity(null); setList(emptyList); setSelected(null); setCreating(false); setFilters(initialFilters); setPage(0);
    setArea('dashboard'); setVisited([]); setChosen(new Map()); setCurriculum([]); setSettingsDestination('account'); setIntervalValue(initialInterval); setPeriod('Mensal');
     setMessageTarget(null);
  };
  const fail = (e, mode='read') => {
    if (e.name === 'AbortError') return;
    setError({...e,message:e.message,mode}); if(e.retryAt)setRetryAt(e.retryAt);
    if (e.status === 401) { reset(); setPhase('guest'); setBusy(false); }
  };
  useEffect(() => {
    let alive = true;
    api.session().then(data => { if (alive) { setIdentity(data.profissional); setPhase(data.profissional ? 'ready' : 'guest'); } })
      .catch(e => { if (alive) { fail(e); setPhase('guest'); } });
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (phase !== 'ready') return;
    const controller = new AbortController(), generation = ++listGeneration.current;
    setBusy(true);
    api.students(page, controller.signal, { ...filters, size: 10 }).then(data => {
      if (generation !== listGeneration.current) return;
      if (page > 0 && page >= data.totalPages) setPage(Math.max(0, data.totalPages - 1));
      else setList(data);
    })
      .catch(e => { if (generation === listGeneration.current) fail(e); })
      .finally(() => { if (generation === listGeneration.current) setBusy(false); });
    return () => { controller.abort(); listGeneration.current++; };
  }, [phase, identity?.id, version, page, filters]);
  async function perform(fn, mode='write') {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError(null); setNotice('');
    try { await fn(); } catch (e) { fail(e,mode); }
    finally { locked.current = false; setBusy(false); }
  }
  const filterStudents = useCallback(next => {
    if (next.query === filters.query && next.order === filters.order && page === 0) return;
    setError(null);
    setList(emptyList);
    setFilters(next);
    setPage(0);
  }, [filters, page]);
  const openStudent = (id, view) => {
    if (selected === id && !creating && area === 'profile') return;
    navigate(() => { setArea('profile'); setSelected(id); setInitialView(view); setCreating(false); setError(null); setNotice(''); });
  };
  const openArea = (destination, tab) => {
    if (destination === area && !tab && !creating && destination !== 'students') return;
    navigate(() => {
      setArea(destination);
      if (destination === 'profile' && !selected) {
        setSelected(list.items[0]?.id ?? null);
        setInitialView('overview');
      } else if (destination !== 'profile') setSelected(null);
      if (destination === 'settings') setSettingsDestination(typeof tab === 'string' ? tab : 'account');
      if (destination === 'messages' && typeof tab === 'string') setMessageTarget({ name: tab });
      setCreating(false); setError(null); setNotice('');
      setVisited(current => current.includes(destination) ? current : [...current, destination]);
    });
  };
  const openList = () => openArea('students');
  const createStudent = () => navigate(() => { setArea('students'); setCreating(true); setSelected(null); setError(null); });
  async function login(email, password) {
    await perform(async () => { const data = await api.login(email, password); setIdentity(data.profissional); setRetryAt(0); setPhase('ready'); },'login');
  }
  async function logout() {
    reset(); setPhase('closing');
    await perform(async () => { await api.logout(); setPhase('guest'); });
  }
  return <div data-portal-theme={theme} data-area={area} style={actionStyles[theme]} className={`physique-portal${phase === 'ready' ? ' signed-in' : ''}${sidebarCollapsed ? ' sidebar-collapsed' : ''}`}>
    <a className="skip-link" href="#main-content">Ir para o conteúdo</a>
    {phase === 'ready' && <PersonalSidebar area={area} identity={identity} collapsed={sidebarCollapsed} onCollapse={() => setSidebarCollapsed(value => !value)} onNavigate={openArea} onLogout={() => navigate(logout)} busy={busy} />}
    <div className="portal-surface">
    {phase === 'ready' ? <PersonalHeader area={area} theme={theme} onTheme={setTheme} onNavigate={openArea} period={period} interval={interval} onPeriod={setPeriod} onInterval={setIntervalValue} />
      : <header className="top portal-header"><div className="top-in"><span className="sidebar-wordmark">PHYSIQUE</span></div></header>}
    <main id="main-content" ref={mainRef} tabIndex={-1} className="professional-shell" aria-busy={busy}>
      {error && <div ref={errorRef} tabIndex={-1} className="feedback-region"><ErrorFeedback error={error} mode={error.mode} /></div>}
      {notice && <div className="info" role="status">{notice}</div>}
      {phase === 'loading' && <p role="status">Recuperando seu acesso…</p>}
      {phase === 'closing' && <section className="card stack"><h1>Saindo da sua conta</h1><p>Seus dados foram ocultados. Aguarde a confirmação do encerramento da sessão.</p><button className="btn" disabled={busy} onClick={logout}>Tentar sair novamente</button></section>}
      {phase === 'guest' && <SignIn onSubmit={login} busy={busy} retryAt={retryAt} />}
      {phase === 'ready' && <>
        {area === 'dashboard' && <PortalDashboard key={identity.id} api={api} onAuthError={fail} onGuard={onGuard} period={period} interval={interval}
          onRange={range => { setPeriod('Personalizado'); setIntervalValue(current => ({ ...current, ...range })); }} onNavigate={openArea} onOpenStudent={openStudent} onCreate={createStudent}
          onPortfolioChanged={() => setVersion(current => current + 1)} />}
        {area === 'student-dashboard' && <StudentDashboard key={identity.id} api={api} onAuthError={fail} period={period} interval={interval}
          onRange={range => { setPeriod('Personalizado'); setIntervalValue(current => ({ ...current, ...range })); }} onNavigate={openArea} onOpenStudent={openStudent}
          list={list} busy={busy} error={error} onPage={setPage} filter={filters.query} onClearFilter={() => filterStudents(initialFilters)} />}
        {visited.includes('messages') && <div hidden={area !== 'messages'}><MessageCenter target={messageTarget} /></div>}
        {visited.includes('showcase') && <div hidden={area !== 'showcase'}><Suspense fallback={<p role="status">Carregando Minha Bio…</p>}><Showcase active={area === 'showcase'} curriculum={curriculum} onCurriculum={() => openArea('settings', 'curriculum')} /></Suspense></div>}
        {visited.includes('settings') && <div hidden={area !== 'settings'}><PortalSettings identity={identity} destination={area === 'settings' ? settingsDestination : 'account'} onDestination={setSettingsDestination} theme={theme} onTheme={setTheme} curriculum={curriculum} onCurriculum={setCurriculum} onShowcase={() => openArea('showcase')} /></div>}
        {(area === 'students' || area === 'profile') && <>
        {!selected && <div className="page-head"><div className="stack"><h1>{creating ? 'Novo aluno' : area === 'profile' ? 'Selecionar aluno' : 'Lista de alunos'}</h1>{!creating && <p className="muted">Consulte a carteira e selecione alunos para preparar treinos.</p>}</div>
          {!creating && <button ref={createButton} className="btn primary" disabled={busy} onClick={createStudent}><Icon name="plus" /> Novo aluno</button>}
        </div>}
        {creating ? <NewStudent error={error?.mode === 'write' ? error : null} busy={busy} onCancel={() => { setCreating(false); requestAnimationFrame(() => createButton.current?.focus()); }} onSubmit={form => perform(async () => {
          const student = await api.createStudent(form); setArea('profile'); setCreating(false); setSelected(student.id); setInitialView('overview'); setVersion(v => v + 1); setNotice('Aluno cadastrado e vinculado à sua conta.');
        })} /> : <div className={selected ? 'professional-workspace' : undefined}>
          <StudentDirectory list={list} filters={filters} busy={busy} error={error} selected={selected} compact={!!selected} onFilter={filterStudents} onPage={setPage} onOpen={openStudent} onCreate={createStudent} onList={openList} chosen={chosen} onChoose={setChosen} />
          {selected && <StudentDetail onBack={openList} onRefresh={() => navigate(() => setVersion(v => v + 1))} key={`${identity.id}.${selected}.${version}`} id={selected} onEndLink={student=>navigate(()=>setClosingStudent(student))} professionalName={identity.nome} initialView={initialView} onEditor={onEditor} assessmentGuard={assessmentGuard} confirm={ask} onError={fail} onUnavailable={removeUnavailableStudent} onGoal={goal => setList(l => ({ ...l, items: l.items.map(s => s.id === selected ? { ...s, objetivo: goal } : s) }))} />}
        </div>}
        </>}
      </>}
    </main>
    </div>
    {closingStudent && phase==='ready' && <EndLinkDialog key={identity.id+'.'+closingStudent.id} api={api} student={closingStudent} onGuard={onClosingGuard} onAuthError={fail} onClose={()=>setClosingStudent(null)} onDone={()=>{setClosingStudent(null);setArea('students');setSelected(null);setVersion(v=>v+1);setNotice('Acompanhamento encerrado. Saldos e registros foram preservados.');}} />}
    {dialog}
  </div>;
}

function SignIn({ onSubmit, busy, retryAt }) {
  const [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const seconds=useRetrySeconds(retryAt);
  return <div className="professional-login"><section className="stack"><span className="eyebrow">Acesso do personal</span><h1>Seu acompanhamento.<br />Mais perto do aluno.</h1><p className="muted">Entre para consultar seus alunos e os treinos registrados por eles.</p></section>
    <section className="card stack"><h2>Entrar</h2><form className="stack" onSubmit={e => { e.preventDefault(); if(busy||seconds>0)return; const secret = password; setPassword(''); onSubmit(email, secret); }}>
      <label className="professional-field">E-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="username" disabled={busy} /></label>
      <label className="professional-field">Senha<input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" disabled={busy} /></label>
      <button className="btn primary block" disabled={busy || seconds>0 || !email || !password}>{busy ? 'Entrando…' : seconds>0 ? `Aguarde ${seconds} s` : 'Entrar'}</button>
    </form><LegalLinks /></section>
  </div>;
}

function NewStudent({ error, busy, onCancel, onSubmit }) {
  const [form, setForm] = useState(emptyForm);
  const waiting = useRetrySeconds(error?.retryAt) > 0;
  const fields = [['nome', 'Nome completo', 'text'], ['email', 'E-mail do aluno', 'email'], ['senha', 'Senha inicial do aluno', 'password'], ['idade', 'Idade', 'number'], ['pesoCorporal', 'Peso corporal (kg)', 'number'], ['objetivo', 'Objetivo', 'text']];
  return <section className="card stack"><h2>Cadastrar aluno</h2><p className="muted">O aluno será vinculado à sua conta. A senha inicial permite o acesso dele ao aplicativo.</p>
    <p className="info">Cadastre apenas alunos com vínculo autorizado. Informe ao aluno que o cadastro inclui idade, peso e objetivo para preparar o acompanhamento.</p>
    <LegalLinks separate />
    <form className="stack" onSubmit={e => { e.preventDefault(); if (!busy && !waiting) onSubmit({ ...form, nome: form.nome.trim(), email: form.email.trim(), idade: Number(form.idade), pesoCorporal: Number(form.pesoCorporal) }); }}>
      <div className="professional-fields">{fields.map(([key, label, type]) => <label className="professional-field" key={key}>{label}<FieldFeedback error={error} field={key}><input type={type} autoFocus={key === 'nome'} required value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} disabled={busy}
        autoComplete={key === 'senha' ? 'new-password' : 'off'} min={type === 'number' ? 1 : undefined} max={key === 'idade' ? 120 : undefined} step={key === 'pesoCorporal' ? '.1' : type === 'number' ? '1' : undefined}
        minLength={key === 'senha' ? 4 : undefined} maxLength={key === 'email' ? 160 : type !== 'number' ? 120 : undefined} /></FieldFeedback></label>)}</div>
      <div className="row"><button className="btn primary" disabled={busy || waiting}>{busy ? 'Salvando…' : 'Cadastrar e vincular'}</button><button type="button" className="btn" disabled={busy} onClick={onCancel}>Cancelar</button></div>
    </form>
  </section>;
}

function StudentDetail({ id, onEndLink, professionalName, initialView, onBack, onRefresh, onError, onUnavailable, onGoal, onEditor, assessmentGuard, confirm }) {
  const [student, setStudent] = useState(null), [history, setHistory] = useState(emptyList), [busy, setBusy] = useState(true), [error, setError] = useState(null);
  const [view, setView] = useState(initialView);
  const [trainingOpened, setTrainingOpened] = useState(initialView === 'prescription');
  const [assessmentOpened, setAssessmentOpened] = useState(initialView === 'assessment');
  const [requestVersion, setRequestVersion] = useState(0);
  const waiting = useRetrySeconds(error?.retryAt) > 0;
  const controller = useRef(null);
  const studentApi = useMemo(() => {
    const studentRequest = (method, checkStudent = false) => async (...args) => {
      const current = controller.current;
      const { signal } = current;
      const closeUnavailable = () => {
        current.abort();
        onUnavailable(id);
      };
      try {
        return await api[method](...args);
      } catch (error) {
        if (signal.aborted || !accessDenied(error)) throw error;
        if (!checkStudent) {
          closeUnavailable();
        } else {
          // A write or result may also refer to an exercise, methodology or execution that no longer exists.
          try {
            await api.student(id, signal);
          } catch (studentError) {
            if (!signal.aborted && accessDenied(studentError)) closeUnavailable();
            if (!signal.aborted && studentError.status === 401) throw studentError;
          }
        }
        throw error;
      }
    };
    return {
      ...api,
      student: studentRequest('student'),
      history: studentRequest('history'),
      evolution: studentRequest('evolution'),
      assessment: studentRequest('assessment'),
      prescription: studentRequest('prescription'),
      saveAssessment: studentRequest('saveAssessment', true),
      savePrescription: studentRequest('savePrescription', true),
      publishPrescription: studentRequest('publishPrescription', true),
      resultSets: studentRequest('resultSets', true),
    };
  }, [id, onUnavailable]);
  useEffect(() => {
    const current = new AbortController(); controller.current = current;
    setBusy(true); setError(null);
    Promise.all([studentApi.student(id, current.signal), studentApi.history(id, 0, current.signal)]).then(([profile, results]) => {
      if (!current.signal.aborted) { setStudent(profile); setHistory(results); }
    }).catch(e => { if (!current.signal.aborted) { setError(e); if (e.status === 401) onError(e); } })
      .finally(() => { if (!current.signal.aborted) setBusy(false); });
    return () => current.abort();
  }, [id, requestVersion, studentApi]);
  async function more() {
    if (busy || waiting) return; setBusy(true); setError(null);
    const { signal } = controller.current;
    try { const next = await studentApi.history(id, history.page + 1, signal); if (!signal.aborted) setHistory(h => ({ ...next, items: [...h.items, ...next.items] })); }
    catch (e) { if (!signal.aborted) { setError(e); if (e.status === 401) onError(e); } }
    finally { if (!signal.aborted) setBusy(false); }
  }
  function selectView(next) {
    if (next === 'assessment') setAssessmentOpened(true);
    if (next === 'prescription') setTrainingOpened(true);
    setView(next);
  }
  const dateLabel = value => value?.split('-').reverse().join('/') || '—';
  const latest = history.items[0];
  return <>
    {error && <ErrorFeedback error={error} onBack={onBack} onRetry={busy ? undefined : student ? more : () => setRequestVersion(v => v + 1)} />}
    {!student && busy && <section className="card" role="status">Carregando aluno…</section>}
    {student && <div className="card stack student-profile" data-view={view}>
      {view === 'prescription' ? <div className="row between"><button className="btn quiet" onClick={() => selectView('training')}><Icon name="back" /> {student.nome} / Treinos</button><button className="btn quiet" onClick={onBack}>Lista de alunos</button></div> : <>
      <div className="row profile-identity"><Avatar txt={student.nome.trim().split(/\s+/).slice(0, 2).map(name => name[0]).join('')} /><div><div className="row"><h2>{student.nome}</h2><Pill tone="good">Ativo</Pill></div><p className="muted">Objetivo · {student.objetivo}</p></div><div className="row pushed"><button className="btn quiet" onClick={onRefresh}>Atualizar</button><button className="btn quiet" onClick={()=>onEndLink(student)}>Encerrar acompanhamento</button><button className="btn tonal" onClick={() => selectView('assessment')}><Icon name="edit" /> Editar ficha</button></div></div>
      <div className="portal-tabs student-profile-tabs" role="group" aria-label="Acompanhamento do aluno">{[
        ['overview', 'Visão geral'], ['training', 'Treinos'], ['evolution', 'Evolução'], ['history', 'Histórico'],
      ].map(([key, label]) => <button key={key} aria-pressed={view === key} onClick={() => selectView(key)}>{label}</button>)}</div></>}
      {view === 'overview' && <div className="stack">
        <div className="professional-facts profile-facts"><div><span className="muted row between">Frequência semanal <Icon name="calendar" /></span><strong>—</strong><span className="muted small">Meta semanal indisponível</span></div><div><span className="muted row between">Último treino <Icon name="clock" /></span><strong>{latest ? dateLabel(latest.data) : 'Sem registro'}</strong><span className="muted small">{latest?.treino?.nome}</span></div><div><span className="muted row between">Próxima sessão <Icon name="weight" /></span><strong>—</strong><span className="muted small">Planejamento por data indisponível</span></div></div>
        <TrainingOverview api={studentApi} student={student} onEdit={() => selectView('prescription')} onList={() => selectView('training')} onError={onError} />
        <section className="profile-panel stack"><div className="row between"><h3>Atividade recente</h3><button className="btn sm" onClick={() => selectView('history')}>Ver histórico</button></div>
          {history.items.length ? <ul>{history.items.slice(0, 3).map(result => <li key={result.id}><span>{result.treino?.nome || 'Treino'}</span><span className="muted">{dateLabel(result.data)}</span></li>)}</ul> : <p className="muted">O aluno ainda não registrou treinos.</p>}
        </section>
        <section className="profile-panel row between"><div><h3>Dados e anamnese</h3><p className="muted">{student.idade} anos · {student.pesoCorporal} kg · {student.email}</p></div><button className="btn quiet" onClick={() => selectView('assessment')}>Ver ficha <Icon name="arrow" /></button></section>
      </div>}
      {trainingOpened && <div hidden={view !== 'prescription'}><Prescription api={studentApi} student={student} professionalName={professionalName} onEditor={onEditor} confirm={confirm} onError={onError} visible={view === 'prescription'} /></div>}
      {view === 'training' && <TrainingList api={studentApi} student={student} onEdit={() => selectView('prescription')} onError={onError} />}
      {assessmentOpened && <div hidden={view !== 'assessment'}><Assessment api={studentApi} student={student} guardRef={assessmentGuard} onError={onError} onSaved={goal => { setStudent(s => ({ ...s, objetivo: goal })); onGoal(goal); }} /></div>}
      {view === 'evolution' && <Evolution api={studentApi} studentId={id} onError={onError} />}
      {view === 'history' && <section className="profile-panel stack"><div className="row between"><h2>Histórico de treino</h2><Pill>{history.totalElements} registros</Pill></div>
        {!history.items.length && <p className="muted">Nenhuma execução registrada pelo aluno.</p>}
        <div className="list">{history.items.map(result => <article className="professional-result" key={result.id}><div className="row between"><h3>{result.treino?.nome || 'Treino'}</h3><span className="num small">{result.data?.split('-').reverse().join('/') || '—'}</span></div><p className="muted small">{result.fusoHorario ? `Dia local · ${result.fusoHorario}` : 'Fuso não registrado'}</p><p>{result.quantidadeSeriesTreino} séries · volume {result.volumeTotal} kg·rep</p><p className="muted small">{result.listaSerieRepeticao}</p><ResultSets api={studentApi} studentId={id} resultId={result.id} onError={onError} /></article>)}</div>
        {history.page + 1 < history.totalPages && <button className="btn" disabled={busy || waiting} onClick={more}>{busy ? 'Carregando…' : 'Carregar mais'}</button>}
      </section>}</div>}
  </>;
}
