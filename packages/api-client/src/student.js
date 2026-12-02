import { ApiError } from './client.js';
import { validPerformedEffort, performedEffortPayload } from './effort.js';
import { startCountdown, changeCountdown } from './countdown.js';
import { studentRequestBody, readStudentRequest } from './student-requests.js';

const positiveId = value => Number.isSafeInteger(value) && value > 0;
const parseLocal = raw => {
  try { return JSON.parse(raw); } catch { throw new Error('Não foi possível ler os dados salvos. Eles foram preservados para conferência.'); }
};
const number = value => Number(String(value).replace(',', '.'));
const trainingTime = (date, zone) => {
  if (!zone) throw new Error('Não foi possível identificar o fuso do aparelho. Confira as configurações de data e hora.');
  const parts = new Intl.DateTimeFormat('en', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = name => parts.find(p => p.type === name).value;
  return { data: `${part('year')}-${part('month')}-${part('day')}`, realizadoEm: date.toISOString(), fusoHorario: zone };
};
const validSet = s => /^\d+$/.test(s.repeticoes) && number(s.repeticoes) > 0 && Number.isSafeInteger(number(s.repeticoes)) &&
  /^\d+(?:[.,]\d+)?$/.test(s.peso) && Number.isFinite(number(s.peso)) && number(s.peso) >= 0 && validPerformedEffort(s);

export function makeDraft(workout, now = new Date()) {
  if (!positiveId(workout?.id) || !Array.isArray(workout.exercicios)) throw new Error('A prescrição recebida é inválida.');
  const sets = workout.exercicios.flatMap(e => {
    if (!positiveId(e.id)) throw new Error('Exercício sem identificação na prescrição.');
    if (e.quantidadeSeries != null && (!Number.isInteger(e.quantidadeSeries) || e.quantidadeSeries < 0 || e.quantidadeSeries > 1000)) throw new Error('A quantidade de séries recebida não pode ser exibida neste aparelho.');
    const prescription = e.series?.length ? e.series : Array.from({ length: e.quantidadeSeries || 0 }, (_, i) => ({
      numeroSerie: i + 1, repeticoesMin: e.repeticoesMin ?? e.repeticoes, repeticoesMax: e.repeticoesMax ?? e.repeticoes,
      descansoSegundos: e.descansoSegundos,
    }));
    return prescription.map(s => ({
      exercicioId: e.id, numeroSerie: s.numeroSerie, nome: e.nome,
      alvo: [s.repeticoesMin, s.repeticoesMax].filter(v => v != null).join('–'),
      descansoSegundos: s.descansoSegundos ?? e.descansoSegundos,
      observacao: s.observacao, rir: s.rir, tempoExecucao: s.tempoExecucao,
      repeticoes: s.repeticoesMin == null ? '' : String(s.repeticoesMin),
      peso: s.cargaSugerida == null ? '' : String(s.cargaSugerida), done: false,
      rirExecutado: '', rpeExecutado: '',
    }));
  });
  const ids = sets.map(s => `${s.exercicioId}.${s.numeroSerie}`);
  if (sets.some(s => !positiveId(s.numeroSerie)) || new Set(ids).size !== sets.length) throw new Error('A prescrição contém séries inconsistentes.');
  return { version: 1, workout, startedAt: now.toISOString(), phase: 'draft', sets };
}

export function createStudentApp({ client, storage, uuid, now = () => new Date(), timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone }) {
  // A URL completa faz parte do escopo; duas APIs com IDs iguais não compartilham sessão/treino.
  const scope = 'physique.v1.' + Array.from(client.baseUrl, c => c.codePointAt(0).toString(16).padStart(4, '0')).join('');
  const sessionKey = scope + '.session';
  const workKey = id => scope + '.user.' + id;
  const proposalKey = id => workKey(id) + '.proposal';
  const listeners = new Set();
  let session = null, flight = null, writes = Promise.resolve();
  let state = { phase: 'loading', busy: false, saving: 0, user: null, dashboard: null, workout: null,
    available: [], history: [], page: 0, totalPages: 0, draft: null, proposalOperation: null, error: null, notice: null, updatedAt: null, retryAt: 0 };
  const emit = patch => { state = { ...state, ...patch }; listeners.forEach(fn => fn()); };
  const persist = draft => {
    const key = workKey(session.usuarioId);
    const serialized = draft === null ? null : JSON.stringify(draft);
    emit({ saving: state.saving + 1 });
    const result = writes.catch(() => {}).then(() => serialized === null ? storage.removeItem(key) : storage.setItem(key, serialized));
    writes = result;
    return result.finally(() => emit({ saving: state.saving - 1 }));
  };
  const persistProposal = operation => {
    const key=proposalKey(session.usuarioId),raw=operation===null?null:JSON.stringify(operation);
    const result=writes.catch(()=>{}).then(()=>raw===null?storage.removeItem(key):storage.setItem(key,raw));
    writes=result;return result;
  };
  async function sendProposal(operation) {
    if(operation.kind==='request'&&(await app.proposals(0))?.codigoApresentacaoDisponivel!==true)
      throw new Error('A API ainda não habilitou o código de apresentação. Atualize o servidor antes de solicitar acompanhamento.');
    await persistProposal(operation);emit({proposalOperation:operation});
    let result;
    try {result=operation.kind==='request'?await client.requestProfessionalRaw(session,operation.body):await client.cancelProposal(session,operation.id);}
    catch(error){
      if([400,404,409].includes(error.status)){const rejected={...operation,rejected:error.status};await persistProposal(rejected);emit({proposalOperation:rejected});}
      throw error;
    }
    if(!positiveId(result?.id)||result.alunoId!==operation.owner||!['PENDENTE','CANCELADA','APROVADA','RECUSADA'].includes(result.estado)||
      operation.kind==='request'&&result.profissionalId!==JSON.parse(operation.body).profissionalId)throw new Error('Resposta inválida. A solicitação foi preservada para nova consulta.');
    await persistProposal(null);emit({proposalOperation:null,notice:'Solicitação atualizada. Confira o estado na lista.'});
  }
  async function report(error) {
    const message = error instanceof ApiError || error?.message ? error.message : 'Não foi possível salvar no aparelho. Tente novamente.';
    emit({ error: { status: error.status || 0, message, code: error.code, fieldErrors: error.fieldErrors, retryAt: error.retryAt }, retryAt: error.retryAt || (error.retryAfter ? now().getTime() + error.retryAfter * 1000 : state.retryAt) });
    if (error.status === 401) {
      session = null;
      emit({ phase: 'guest', user: null, dashboard: null, workout: null, available: [], history: [], draft: null, proposalOperation:null });
      // Se a remoção falhar, a chave inválida será recusada outra vez pelo servidor; não expor dados locais.
      await storage.removeItem(sessionKey).catch(() => {});
    }
  }
  const run = fn => {
    if (flight) return flight;
    emit({ busy: true, error: null, notice: null });
    flight = Promise.resolve().then(fn).catch(report).finally(() => { flight = null; emit({ busy: false }); });
    return flight;
  };
  async function expireFromRead(current, error) {
    // Leituras paralelas não interrompem uma operação principal que guarda ou envia treino.
    if (session === current && error.status === 401 && !flight) await run(() => report(error));
  }
  async function readDraft(user) {
    const raw = await storage.getItem(workKey(user.usuarioId));
    if (raw === null) return null;
    const d = parseLocal(raw);
    if (d?.version !== 1 || !['draft', 'pending', 'confirmed'].includes(d.phase) || !positiveId(d.workout?.id) ||
        !Array.isArray(d.workout.exercicios) || !Array.isArray(d.sets) || d.sets.some(s => !s || !positiveId(s.exercicioId) || !positiveId(s.numeroSerie) ||
          s.adicional !== undefined && typeof s.adicional !== 'boolean' || typeof s.repeticoes !== 'string' || typeof s.peso !== 'string' || typeof s.done !== 'boolean' ||
          ['rirExecutado', 'rpeExecutado'].some(key => s[key] !== undefined && typeof s[key] !== 'string'))) {
      throw new Error('O treino salvo precisa ser conferido. Os dados locais foram preservados.');
    }
    if (d.phase !== 'draft') {
      const body = parseLocal(d.operation?.body);
      if (!d.operation?.key || body.usuarioId !== user.usuarioId || body.treinoId !== d.workout.id || !Array.isArray(body.series)) {
        throw new Error('A operação salva não corresponde a esta conta. Não foi enviada.');
      }
      if (d.phase === 'confirmed' && !positiveId(d.receipt?.resultadoTreinoId)) throw new Error('A confirmação salva é inválida.');
    }
    return d;
  }
  async function acceptSession(next) {
    if (!positiveId(next?.usuarioId) || !next.apiKey || next.accessPlan !== 'ALUNO') throw new Error('Este acesso está disponível para contas de aluno.');
    const draft = await readDraft(next);
    const proposalOperation=readStudentRequest(await storage.getItem(proposalKey(next.usuarioId)),next.usuarioId);
    await storage.setItem(sessionKey, JSON.stringify(next));
    session = next;
    emit({ phase: 'student', user: { id: next.usuarioId, nome: next.nome, email: next.email }, dashboard: null, workout: null, history: [], available: [], draft, proposalOperation, updatedAt: null, retryAt: 0 });
  }
  async function refresh() {
    const current = session;
    const dashboard = await client.dashboard(current);
    if (dashboard?.usuario?.id !== current.usuarioId) throw new Error('O painel retornado não corresponde à sua conta.');
    let workout;
    try { workout = await client.workout(current); } catch (error) { if (error.status !== 404) throw error; workout = null; }
    const history = await client.history(current, 0);
    const items = history._embedded?.resultadoTreinoList || [];
    if (items.some(item => item.usuario?.id !== current.usuarioId)) throw new Error('O histórico retornado contém dados de outra conta.');
    const available = client.availableWorkouts ? await client.availableWorkouts(current) : [];
    emit({ dashboard, workout, available, history: items, page: 0, totalPages: history.page?.totalPages || 0, updatedAt: now().toISOString() });
  }
  const app = {
    getSnapshot: () => state,
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    boot: () => run(async () => {
      const raw = await storage.getItem(sessionKey);
      if (!raw) { emit({ phase: 'guest' }); return; }
      await acceptSession(parseLocal(raw));
      await refresh();
    }).finally(() => { if (state.phase === 'loading') emit({ phase: 'guest' }); }),
    login: (email, senha) => run(async () => {
      if (session) return;
      await acceptSession(await client.login(email.trim(), senha));
      await refresh();
    }),
    refresh: () => run(refresh),
    async proposals(page=0){
      const current=session;if(!current)throw new ApiError(401,'Entre para consultar solicitações.');
      if(!Number.isInteger(page)||page<0||page>100000)throw new Error('Página inválida.');
      try{const data=await client.proposals(current,page);if(session!==current)throw new Error('Consulta encerrada ao trocar de conta.');
        if(!Array.isArray(data?.items)||data.items.some(row=>row.alunoId!==current.usuarioId))throw new Error('A lista retornada não corresponde à sua conta.');return data;}
      catch(error){await expireFromRead(current,error);throw error;}
    },
    requestProfessional: inputs=>run(async()=>{
      if(!session)return;if(state.proposalOperation)throw new Error('Confira o envio salvo antes de criar outra solicitação.');
      if(state.retryAt>now().getTime())throw new Error('Aguarde o prazo informado antes de solicitar novamente.');
      await sendProposal({version:1,owner:session.usuarioId,kind:'request',body:studentRequestBody(inputs,uuid())});
    }),
    cancelProposal: id=>run(async()=>{
      if(!session)return;if(state.proposalOperation||!positiveId(id))throw new Error('Confira o envio salvo e a solicitação antes de cancelar.');
      if(state.retryAt>now().getTime())throw new Error('Aguarde o prazo informado antes de cancelar.');
      await sendProposal({version:1,owner:session.usuarioId,kind:'cancel',id});
    }),
    retryProposal: ()=>run(async()=>{
      if(!session||!state.proposalOperation)return;
      if(state.proposalOperation.rejected)throw new Error('O servidor recusou a operação. Atualize a lista antes de revisar.');
      if(state.retryAt>now().getTime())throw new Error('Aguarde o prazo informado para reenviar.');
      await sendProposal(state.proposalOperation);
    }),
    dismissRejectedProposal: ()=>run(async()=>{
      if(!session||!state.proposalOperation?.rejected)return;
      await persistProposal(null);emit({proposalOperation:null,notice:'Tentativa recusada encerrada. Confira o estado atual antes de solicitar novamente.'});
    }),
    async evolutionDetails(weeks,group,page){
      const current=session;if(!current)throw new ApiError(401,'Entre para consultar a evolução.');
      try{const data=await client.evolutionDetails(current,weeks,group,page);if(session!==current)throw new Error('Consulta encerrada ao trocar de conta.');return data;}
      catch(error){await expireFromRead(current,error);throw error;}
    },
    async resultSets(id, page = 0) {
      const current = session;
      if (!current) throw new ApiError(401, 'Entre novamente para consultar as séries.');
      try {
        const data = await client.resultSets(current, id, page);
        if (session !== current) throw new ApiError(0, 'Consulta encerrada ao trocar de conta.');
        return data;
      } catch (error) { await expireFromRead(current, error); throw error; }
    },
    async evolution(weeks = 8) {
      const current = session;
      if (!current) throw new ApiError(401, 'Entre novamente para consultar a evolução.');
      try {
        const data = await client.evolution(current, weeks);
        if (session !== current) throw new ApiError(0, 'Consulta encerrada ao trocar de conta.');
        return data;
      } catch (error) { await expireFromRead(current, error); throw error; }
    },
    async dashboardMetrics() {
      const current = session;
      if (!current) return null;
      const [profile, evolution, walks] = await Promise.allSettled([
        client.studentProfile(current), client.evolution(current, 10), client.recentWalks(current),
      ]);
      if (session !== current) return null;
      const expired = [profile, evolution, walks].find(result => result.status === 'rejected' && result.reason?.status === 401);
      if (expired) {
        await expireFromRead(current, expired.reason);
        return null;
      }
      return {
        weight: profile.status === 'fulfilled' && profile.value?.id === current.usuarioId ? profile.value.pesoCorporal : null,
        evolution: evolution.status === 'fulfilled' ? evolution.value : null,
        walks: walks.status === 'fulfilled' ? walks.value : null,
      };
    },
    selectWorkout: id => run(async () => {
      if (!session) return;
      if (state.draft) throw new Error('Conclua o treino salvo antes de trocar de sessão.');
      if (!state.available?.some(w => w.id === id)) throw new Error('Sessão não encontrada entre seus treinos disponíveis.');
      await client.selectWorkout(session, id); await refresh();
    }),
    nextHistory: () => run(async () => {
      if (!session || state.page + 1 >= state.totalPages) return;
      const page = state.page + 1, data = await client.history(session, page);
      const items = data._embedded?.resultadoTreinoList || [];
      if (items.some(item => item.usuario?.id !== session.usuarioId)) throw new Error('O histórico não corresponde à sua conta.');
      emit({ history: [...state.history, ...items], page, totalPages: data.page?.totalPages || 0 });
    }),
    start: (id) => run(async () => {
      if (!session || state.draft) return;
      if (id != null && id !== state.workout?.id && !state.available.some(w => w.id === id)) {
        throw new Error('Sessão não encontrada entre seus treinos disponíveis.');
      }
      let workout;
      try { workout = await client.workout(session); }
      catch (error) { if (error.status !== 404 || id == null) throw error; }
      if (id != null && workout?.id !== id) {
        if (!state.available.some(w => w.id === id)) throw new Error('A sessão ativa foi alterada. Atualize seus treinos antes de iniciar.');
        // Consultar antes de trocar também recupera uma troca confirmada cuja resposta se perdeu.
        await client.selectWorkout(session, id);
        workout = await client.workout(session);
        if (workout?.id !== id) throw new Error('A sessão ativa foi alterada. Atualize seus treinos antes de iniciar.');
      }
      const draft = makeDraft(workout, now());
      if (!draft.sets.length) throw new Error('Este treino ainda não tem séries prescritas.');
      await persist(draft); emit({ workout, draft });
    }),
    async edit(index, patch) {
      if (!session || state.busy || state.draft?.phase !== 'draft') return;
      const current = state.draft.sets[index];
      if (!current) return;
      const allowed = {};
      if (('rirExecutado' in patch || 'rpeExecutado' in patch) && state.draft.workout.registroEsforcoDisponivel !== true) {
        await report(new Error('O treino carregado não habilitou o registro de esforço. Atualize os treinos antes de iniciar outra sessão.')); return;
      }
      if ('repeticoes' in patch) allowed.repeticoes = String(patch.repeticoes);
      if ('peso' in patch) allowed.peso = String(patch.peso);
      for (const key of ['rirExecutado', 'rpeExecutado']) if (key in patch) allowed[key] = String(patch[key]);
      // Alterar valores depois de confirmar exige nova confirmação explícita.
      allowed.done = 'done' in patch ? !!patch.done : false;
      const updated = { ...current, ...allowed };
      if (updated.done && !validSet(updated)) { await report(new Error('Confira repetições e carga. Esforço é opcional: RIR inteiro de 0 a 10; RPE de 1 a 10, em passos de 0,5.')); return; }
      const draft = { ...state.draft, sets: state.draft.sets.map((s, i) => i === index ? updated : s) };
      emit({ draft, error: null });
      try { await persist(draft); } catch { await report(new Error('Não foi possível guardar as séries no aparelho. Mantenha o app aberto e tente salvar novamente.')); }
    },
    addSet: exerciseId => run(async () => {
      if (!session || state.draft?.phase !== 'draft') return;
      const current = state.draft;
      if (current.workout.seriesAdicionaisDisponiveis !== true) throw new Error('Atualize a API e inicie outra sessão para adicionar séries.');
      if (!current.workout.exercicios.some(e => e.id === exerciseId)) throw new Error('Exercício fora deste treino.');
      const rows = current.sets.filter(row => row.exercicioId === exerciseId);
      const maximum = Math.max(0, ...rows.filter(row => !row.adicional).map(row => row.numeroSerie));
      const next = Math.max(0, ...rows.map(row => row.numeroSerie)) + 1;
      if (next > maximum + 10 || current.sets.length >= 400) throw new Error('Limite de séries adicionais atingido.');
      const exercise = current.workout.exercicios.find(e => e.id === exerciseId);
      const set = { exercicioId: exerciseId, numeroSerie: next, nome: exercise.nome, adicional: true, alvo: '',
        descansoSegundos: rows.at(-1)?.descansoSegundos, repeticoes: '', peso: '', done: false, rirExecutado: '', rpeExecutado: '' };
      const draft = { ...current, sets: [...current.sets, set] };
      await persist(draft); emit({ draft });
    }),
    timer: (action, options = {}) => run(async () => {
      if (!session || state.draft?.phase !== 'draft') return;
      const current = state.draft.timer;
      if (options.draft !== state.draft) throw new Error('O treino mudou. Confira o tempo atual antes de continuar.');
      const at = now().getTime();
      let timer;
      if (action === 'start') {
        if (!state.draft.sets[options.setIndex]) throw new Error('Escolha uma série deste treino.');
        timer = startCountdown(options, at);
      } else if (action === 'clear') timer = undefined;
      else if (['pause', 'resume'].includes(action)) timer = changeCountdown(current, action, at);
      else throw new Error('Ação de temporizador inválida.');
      // Persist on transitions, never each second. Same protected, account/API-scoped checkpoint.
      const draft = { ...state.draft, timer };
      await persist(draft);
      emit({ draft });
    }),
    finish: () => run(async () => {
      if (!session || !state.draft) return;
      if (state.retryAt > now().getTime()) throw new Error('Aguarde o prazo informado antes de reenviar.');
      let draft = state.draft;
      if (draft.phase === 'confirmed') return;
      if (draft.phase === 'draft') {
        const completed = draft.sets.filter(s => s.done);
        if (!completed.length || completed.some(s => !validSet(s))) throw new Error('Confirme ao menos uma série válida antes de finalizar.');
        if (draft.workout.registroEsforcoDisponivel !== true && completed.some(s => Object.keys(performedEffortPayload(s)).length))
          throw new Error('O treino salvo não confirma suporte ao esforço executado. Os dados foram preservados.');
        if (draft.workout.seriesAdicionaisDisponiveis !== true && completed.some(s => s.adicional))
          throw new Error('O treino salvo não confirma suporte a séries adicionais. Os dados foram preservados.');
        const body = JSON.stringify({ usuarioId: session.usuarioId, treinoId: draft.workout.id, ...trainingTime(now(), timeZone()),
          series: completed.map(s => ({ exercicioId: s.exercicioId, numeroSerie: s.numeroSerie, repeticoes: number(s.repeticoes), peso: number(s.peso), ...performedEffortPayload(s), ...(s.adicional ? { serieAdicional: true } : {}) })) });
        draft = { ...draft, timer: undefined, phase: 'pending', operation: { key: uuid(), body } };
      }
      // Persistir primeiro: timeout, kill do processo e resposta perdida repetem exatamente bytes/chave.
      await persist(draft); emit({ draft });
      let receipt;
      try { receipt = await client.finish(session, draft.operation); }
      catch (error) {
        if (error.status === 400) {
          draft = { ...draft, rejection: { status: 400, operationKey: draft.operation.key } };
          await persist(draft); emit({ draft });
        }
        throw error;
      }
      if (!positiveId(receipt?.resultadoTreinoId)) throw new Error('A confirmação recebida é inválida. O envio foi preservado para nova consulta.');
      draft = { ...draft, phase: 'confirmed', receipt };
      emit({ draft, notice: 'Treino confirmado pelo servidor.' });
      await persist(draft);
      try { await refresh(); } catch (error) {
        if (error.status === 401) throw error;
        emit({ error: { status: error.status || 0, message: 'Treino confirmado. Para recarregar os dados, vá em Início e toque no ícone da conta → Atualizar painel.' } });
      }
    }),
    reviseRejected: () => {
      return run(async () => {
        if (state.draft?.phase !== 'pending' || state.draft.rejection?.status !== 400 || state.draft.rejection?.operationKey !== state.draft.operation?.key)
          throw new Error('Somente um envio recusado definitivamente pelo servidor pode ser revisado.');
        const draft = { ...state.draft, phase: 'draft', rejectedOperation: { ...state.draft.operation, responseStatus: 400 } };
        delete draft.operation;
        delete draft.rejection;
        await persist(draft);
        emit({ draft, error: null, notice: 'Envio recusado preservado. Revise as séries; a próxima confirmação criará outra operação.' });
      });
    },
    acknowledge: () => run(async () => {
      if (state.draft?.phase !== 'confirmed') return;
      await persist(null); emit({ draft: null });
    }),
    logout: () => run(async () => {
      await writes.catch(() => {});
      if (state.draft) await persist(state.draft);
      await storage.removeItem(sessionKey);
      session = null;
      emit({ phase: 'guest', user: null, dashboard: null, workout: null, available: [], history: [], draft: null, proposalOperation:null, updatedAt: null, retryAt: 0,
        notice: 'Você saiu. Um treino salvo só será recuperado ao entrar novamente nesta conta.' });
    }),
  };
  return app;
}
