import { youtubeVideo } from './youtube.js';
import { simulateLoad } from './strength-estimate.js';
import { ApiError, remainingSeconds } from './errors.js';
export const newSeries = () => ({ repeticoesMin: 8, repeticoesMax: 12, cargaSugerida: null, rir: null, descansoSegundos: 60, tempoExecucao: '', observacao: '' });
export const newSession = (index = 0) => ({ nome: `Treino ${String.fromCharCode(65 + index)}`, orientacao: '', exercicios: [] });
export function seriesForNewExercise({ pattern, previous } = {}) {
  if (pattern?.series?.length) {
    return pattern.series.map(({ repeticoesMin, repeticoesMax }) => ({
      ...newSeries(), repeticoesMin, repeticoesMax, descansoSegundos: pattern.descansoSegundos ?? null,
      rir: pattern.rir ?? null, observacao: pattern.orientacao ?? '',
    }));
  }
  if (previous?.length) return previous.map(row => ({ ...row, cargaSugerida: null }));
  return [{ ...newSeries(), repeticoesMin: null, repeticoesMax: null, descansoSegundos: null }];
}
const clone = value => JSON.parse(JSON.stringify(value));

const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '1000-01-01' &&
  Number.isFinite(Date.parse(value + 'T00:00:00Z')) && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;
export function prescriptionValidityIssue(value) {
  if (value == null || value.inicio == null && value.fim == null && value.avisoDias == null) return null;
  if (!validDate(value.inicio) || !validDate(value.fim) || value.inicio > value.fim)
    return 'Informe início e término válidos para a vigência, com início até o término.';
  if (value.avisoDias != null && (!Number.isInteger(value.avisoDias) || value.avisoDias < 0 || value.avisoDias > 30))
    return 'A antecedência do aviso deve ser de 0 a 30 dias.';
  return null;
}

// The two UIs share loading, conflict handling and publish/retry semantics, without importing the demo store.
export function createPrescriptionEditor({ api, studentId, goal, uuid, onAuthError = () => {} }) {
  let state = { loading: true, busy: false, error: null, errorDetails: null, errorMode: 'read', conflict: false, notice: '', dirty: false, changed: false, saved: null, plan: null,
    catalog: { items: [], page: 0, totalPages: 0 }, methods: { items: [], page: 0, totalPages: 0 }, names: {}, videos: {}, query: '' };
  let alive = true, flight = null, operation = null;
  const abort = new AbortController(), listeners = new Set();
  const emit = patch => { if (!alive) return; state = { ...state, ...patch }; listeners.forEach(fn => fn()); };
  async function run(fn, mode = 'read', conflictOn409 = true) {
    if (!alive) return;
    if (flight) return flight;
    if (remainingSeconds(state.errorDetails?.retryAt)) return;
    emit({ busy: true, error: null, errorDetails: null, notice: '' });
    flight = Promise.resolve().then(fn).catch(e => {
      if (!alive) return;
      emit({ error: e.message, errorDetails: e, errorMode: mode, conflict: (conflictOn409 && e.status === 409) || state.conflict });
      if (e.status === 401) onAuthError(e);
    }).finally(() => { flight = null; emit({ busy: false, loading: false }); }); return flight;
  }
  const editor = {
    getSnapshot: () => state,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    dispose() { alive = false; abort.abort(); listeners.clear(); },
    load: () => run(async () => {
      const [saved, catalog, methods] = await Promise.all([api.prescription(studentId, abort.signal), api.exercises('', 0, abort.signal), api.methodologies(0, abort.signal)]);
      if (saved.plano?.metodologiaId && !methods.items.some(m => m.id === saved.plano.metodologiaId)) methods.items.push(await api.methodology(saved.plano.metodologiaId, abort.signal));
      if (operation && saved.ultimaPublicacao?.versao !== operation.versao) throw new ApiError(422, 'A publicação ainda precisa ser conferida. Use a mesma tentativa antes de sair ou editar.');
      operation = null;
      emit({ videos: { ...Object.fromEntries(catalog.items.filter(e=>e.video).map(e=>[e.id,e.video])), ...saved.videosCatalogo } });
      emit({ saved, catalog, methods, query: '', names: { ...Object.fromEntries(catalog.items.map(e => [e.id, e.nome])), ...saved.nomesExercicios }, plan: clone(saved.plano || { nome: 'Plano individual', objetivo: goal, metodologiaId: '', sessoes: [newSession()] }), dirty: !saved.plano, changed: false, conflict: false });
    }),
    edit(fn) {
      if (!alive || !state.plan || state.busy || operation || state.conflict) return;
      const plan = clone(state.plan);
      fn(plan);
      emit({ plan, dirty: true, changed: true, notice: '' });
    },
    applyLoadSimulation({ expectedPlan, sessionIndex, exerciseId, seriesIndex, reviewed, ...inputs } = {}) {
      if (!alive || !state.plan || state.busy || operation || state.conflict) return false;
      const result = simulateLoad(inputs);
      if (state.plan !== expectedPlan || reviewed !== true || !Number.isInteger(sessionIndex) || sessionIndex < 0 ||
          !Number.isInteger(seriesIndex) || seriesIndex < 0 || !result) {
        emit({ notice: 'Confira a simulação e a série atual antes de aplicar.' }); return false;
      }
      const exercise = state.plan.sessoes[sessionIndex]?.exercicios.find(item => item.exercicioId === exerciseId);
      if (!exercise?.series[seriesIndex]) { emit({ notice: 'A série mudou. Confira o exercício antes de aplicar.' }); return false; }
      editor.edit(plan => { plan.sessoes[sessionIndex].exercicios.find(item => item.exercicioId === exerciseId).series[seriesIndex].cargaSugerida = result.kg; });
      emit({ notice: 'Carga aplicada somente à série escolhida no rascunho. Revise, salve e publique para disponibilizar ao aluno.' });
      return true;
    },
    catalog: (query, page = 0) => run(async () => {
      const catalog = await api.exercises(query, page, abort.signal);
      emit({ videos: { ...state.videos, ...Object.fromEntries(catalog.items.filter(e=>e.video).map(e=>[e.id,e.video])) } });
      emit({ catalog, query, names: { ...state.names, ...Object.fromEntries(catalog.items.map(e => [e.id, e.nome])) } });
    }),
    moreMethods: () => run(async () => { const next = await api.methodologies(state.methods.page + 1, abort.signal); emit({ methods: { ...next, items: [...state.methods.items, ...next.items.filter(n => !state.methods.items.some(m => m.id === n.id))] } }); }),
    createMethodology: body => run(async () => {
      const method = await api.createMethodology(body);
      emit({ methods: { ...state.methods, items: [method, ...state.methods.items] },
        plan: { ...state.plan, metodologiaId: method.id }, dirty: true, changed: true,
        notice: 'Metodologia salva em seu catálogo. O plano será salvo separadamente.' });
      return method;
    }, 'write', false),
    save: () => run(async () => {
      if (state.conflict || operation) throw new ApiError(400, 'Recarregue ou confirme a publicação pendente antes de editar.');
      const plan = clone(state.plan);
      const validityError = prescriptionValidityIssue(plan.vigencia);
      if (validityError) throw new ApiError(400, validityError);
      plan.metodologiaId = plan.metodologiaId == null || plan.metodologiaId === '' ? null : Number(plan.metodologiaId);
      for (const session of plan.sessoes) for (const exercise of session.exercicios) {
        if (exercise.videoUrl?.trim()) {
          const video=youtubeVideo(exercise.videoUrl); if(!video) throw new ApiError(400, 'Confira o link HTTPS do YouTube do exercício.'); exercise.videoUrl=video.url;
        } else if ('videoUrl' in exercise) exercise.videoUrl=null;
      }
      const saved = await api.savePrescription(studentId, { versao: state.saved?.versao ?? null, plano: plan });
      emit({ saved, plan: clone(saved.plano), videos: { ...state.videos, ...saved.videosCatalogo }, dirty: false, changed: false, conflict: false, notice: 'Rascunho salvo. O treino do aluno só muda ao publicar.' });
    }, 'write'),
    publish: () => run(async () => {
      if (state.dirty || state.saved?.versao == null || state.conflict) throw new ApiError(400, 'Salve o rascunho atual antes de publicar.');
      operation ||= { versao: state.saved.versao, operacao: uuid() };
      let result;
      try { result = await api.publishPrescription(studentId, operation); }
      catch (e) {
        // This endpoint checks the operation receipt before validating the draft.
        // An explicit 400/409 rejects this attempt; a lost/ambiguous reply keeps its key.
        if (e.status === 400 || e.status === 409) operation = null;
        throw e;
      }
      operation = null;
      emit({ saved: { ...state.saved, ultimaPublicacao: result }, notice: 'Publicado para o aluno. O aplicativo já pode consultar as sessões.' });
    }, 'write'),
    getExitState: () => state.busy ? 'busy' : operation ? 'pending' : state.changed ? 'dirty' : null,
    requestReload(ask) {
      // A read can confirm an uncertain publication without discarding its operation.
      if (alive && operation && !state.busy) return Promise.resolve(true);
      return editor.requestLeave(ask);
    },
    async requestLeave(ask) {
      if (!alive) return false;
      const reason=editor.getExitState();
      if (!reason) return true;
      if (reason !== 'dirty') {
        await ask({title:reason==='pending'?'Publicação pendente':'Aguarde um momento',eyebrow:'EDIÇÃO DO TREINO',message:reason==='pending'?'Confira a publicação usando a mesma tentativa antes de sair ou editar.':'Há uma consulta ou envio em andamento. Aguarde antes de sair.',notice:true,confirmLabel:'Voltar ao editor'});
        return false;
      }
      const plan=state.plan;
      const accepted=await ask({title:'Sair sem salvar?',eyebrow:'RASCUNHO DO TREINO',message:'Suas alterações ainda não foram salvas. Você pode continuar editando ou descartá-las para sair.',confirmLabel:'Descartar alterações',cancelLabel:'Continuar editando'});
      return accepted===true && alive && !state.busy && !operation && state.plan===plan;
    },
    hasPending: () => !!operation,
  };
  return editor;
}
