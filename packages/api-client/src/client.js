import { evolutionWindow, evolutionDetailQuery } from './evolution.js';
import { ApiError, apiErrorFromResponse, createLoginRetryGate } from './errors.js';
export { ApiError } from './errors.js';

export function createClient({ baseUrl, allowHttp = false, fetchImpl = globalThis.fetch, timeoutMs = 15000 }) {
  const url = new URL(baseUrl);
  if (url.username || url.password || url.search || url.hash ||
      !(url.protocol === 'https:' || (allowHttp && url.protocol === 'http:'))) {
    throw new Error('Configure uma URL HTTPS para a API. HTTP é permitido somente no desenvolvimento.');
  }
  const base = url.href.replace(/\/+$/, '');
  const loginGate = createLoginRetryGate();
  async function request(path, { key, method = 'GET', body, rawBody, operationKey } = {}) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeoutMs);
    try {
      const headers = { Accept: 'application/json', 'X-API-Version': '1' };
      if (key) headers['X-API-Key'] = key;
      if (operationKey) headers['Idempotency-Key'] = operationKey;
      if (body !== undefined || rawBody !== undefined) headers['Content-Type'] = 'application/json';
      const response = await fetchImpl(base + path, {
        method, headers, body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
        signal: abort.signal, redirect: 'error', credentials: 'omit', cache: 'no-store',
      });
      const content = await response.text();
      let data;
      try { data = content ? JSON.parse(content) : null; } catch { data = null; }
      if (!response.ok) {
        throw apiErrorFromResponse(response.status, data, response.headers.get('Retry-After'), { login: path === '/auth/login' });
      }
      if (data === null) throw new ApiError(502, 'A API retornou uma resposta inválida.');
      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(0, 'Sem resposta da API. Verifique a conexão e tente novamente. Seu envio pode ter sido recebido.');
    } finally { clearTimeout(timer); }
  }
  return { baseUrl: base,
    // Login deliberadamente não aceita uma chave de sessão anterior.
    async login(email, senha) {
      loginGate.check();
      try { const result = await request('/auth/login', { method: 'POST', body: { email, senha } }); loginGate.clear(); return result; }
      catch (e) { loginGate.record(e); throw e; }
    },
    dashboard: (session) => request(`/dashboard/${session.usuarioId}`, { key: session.apiKey }),
    studentProfile: session => request(`/usuarios/${session.usuarioId}`, { key: session.apiKey }),
    recentWalks: session => request(`/usuarios/${session.usuarioId}/caminhadas`, { key: session.apiKey }),
    evolution: (session, weeks = 8) => request(`/usuarios/${session.usuarioId}/evolucao?semanas=${evolutionWindow(weeks)}`, { key: session.apiKey }),
    evolutionDetails: (session, weeks, group, page) => request(`/usuarios/${session.usuarioId}/evolucao/detalhes?${evolutionDetailQuery(weeks,group,page)}`, { key: session.apiKey }),
    workout: (session) => request(`/usuarios/${session.usuarioId}/treino-atual`, { key: session.apiKey }),
    availableWorkouts: session => request(`/usuarios/${session.usuarioId}/treinos-disponiveis`, { key: session.apiKey }),
    selectWorkout: (session, id) => request(`/usuarios/${session.usuarioId}/treinos/${id}/iniciar`, { key: session.apiKey, method: 'POST' }),
    history: (session, page = 0) => request(`/resultados-treino?usuarioId=${session.usuarioId}&page=${page}&size=10&sort=data,desc&sort=id,desc`, { key: session.apiKey }),
    resultSets: (session, id, page = 0) => request(`/usuarios/${session.usuarioId}/resultados/${id}/series?page=${page}`, { key: session.apiKey }),
    proposals: (session, page = 0) => request(`/aluno/propostas?page=${page}&size=10`, { key: session.apiKey }),
    requestProfessional: (session, body) => request('/aluno/propostas', { key: session.apiKey, method: 'POST', body }),
    requestProfessionalRaw: (session, rawBody) => request('/aluno/propostas', { key: session.apiKey, method: 'POST', rawBody }),
    cancelProposal: (session, id) => request(`/aluno/propostas/${id}`, { key: session.apiKey, method: 'DELETE' }),
    finish: (session, operation) => request('/treinos/finalizar', {
      key: session.apiKey, method: 'POST', rawBody: operation.body, operationKey: operation.key,
    }),
  };
}
