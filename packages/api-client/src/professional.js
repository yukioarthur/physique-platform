import { ApiError, apiErrorFromResponse, createLoginRetryGate } from './errors.js';
import { evolutionWindow, evolutionDetailQuery } from './evolution.js';

// Cookies stay HttpOnly in the browser. Only the CSRF token is held in memory.
export function createProfessionalClient({ fetchImpl = globalThis.fetch, timeoutMs = 15000, mode = 'web', baseUrl = '', allowHttp = false } = {}) {
  const native = mode === 'mobile';
  let base = '', token = null, csrf = null;
  const loginGate = createLoginRetryGate();
  if (native) {
    const url = new URL(baseUrl);
    if (url.username || url.password || url.search || url.hash || !(url.protocol === 'https:' || (allowHttp && url.protocol === 'http:'))) throw new Error('Configure uma URL HTTPS para a API.');
    base = url.href.replace(/\/+$/, '');
  }
  async function request(path, { method = 'GET', body, signal } = {}) {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    if (signal?.aborted) controller.abort();
    const timer = setTimeout(cancel, timeoutMs);
    try {
      const headers = { Accept: 'application/json', 'X-API-Version': '1' };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (method !== 'GET' && csrf) headers['X-CSRF-Token'] = csrf;
      if (native && token && path !== '/mobile/login') headers.Authorization = 'Bearer ' + token;
      const response = await fetchImpl(base + '/profissional' + path, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal,
        credentials: native ? 'omit' : 'same-origin', cache: 'no-store', redirect: 'error',
      });
      if (response.status === 204) return null;
      let data;
      try { data = JSON.parse(await response.text()); } catch { data = null; }
      if (!response.ok) {
        throw apiErrorFromResponse(response.status, data, response.headers.get('Retry-After'), { login: path.endsWith('/login') });
      }
      if (data === null) throw new ApiError(502, 'Resposta inválida do servidor.');
      return data;
    } catch (error) {
      if (signal?.aborted) throw Object.assign(new Error('Consulta cancelada'), { name: 'AbortError' });
      if (error instanceof ApiError) throw error;
      throw new ApiError(0, method === 'GET' ? 'Sem resposta do servidor. Verifique se a API está iniciada.' : 'Não foi possível confirmar o envio. Atualize a lista antes de tentar novamente.');
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
  }
  function dashboardCollection(resource, { start, end, page = 0, size = 10, query = '', situation, tag, order, pendingOnly, metric }, signal) {
    const params = new URLSearchParams({ inicio: start, fim: end, page: String(page), size: String(size) });
    if (query.trim()) params.set('q', query.trim());
    if (situation) params.set('situacao', situation);
    if (tag) params.set('etiqueta', tag);
    if (order) params.set('ordem', order);
    if (pendingOnly) params.set('apenasPendencias', 'true');
    if (metric) params.set('metrica', metric);
    return request(`/painel/${resource}?${params}`, { signal });
  }
  const client = {
    baseUrl: base,
    restoreToken(value) { if (!native || !/^[A-Za-z0-9_-]{43}$/.test(value || '')) throw new Error('Acesso salvo inválido. Entre novamente.'); token = value; },
    async session() { if (native) return { profissional: await request('/mobile/sessao') }; const data = await request('/sessao'); csrf = data.csrfToken; return data; },
    async login(email, senha) {
      loginGate.check();
      try {
        if (native) { const data = await request('/mobile/login', { method: 'POST', body: { email: email.trim(), senha } }); token = data.token; loginGate.clear(); return data; }
        await client.session();
        const data = await request('/auth/login', { method: 'POST', body: { email: email.trim(), senha } });
        csrf = data.csrfToken; loginGate.clear(); return data;
      } catch(e) { loginGate.record(e); throw e; }
    },
    async logout() {
      if (native) { try { await request('/mobile/logout', { method: 'POST' }); } catch (e) { if (e.status !== 401) throw e; } token = null; return; }
      try { await request('/auth/logout', { method: 'POST' }); }
      catch (error) {
        if (![401, 403].includes(error.status)) throw error;
        // A previous logout may have succeeded with its response lost, or the session expired.
        await client.session(); await request('/auth/logout', { method: 'POST' });
      }
      csrf = null;
    },
    students: (page = 0, signal, { query = '', order, size } = {}) => {
      const params = new URLSearchParams({ page: String(page) });
      if (query.trim()) params.set('q', query.trim());
      if (order) params.set('ordem', order);
      if (size != null) params.set('size', String(size));
      return request(`/alunos?${params}`, { signal });
    },
    student: (id, signal) => request(`/alunos/${id}`, { signal }),
    history: (id, page = 0, signal) => request(`/alunos/${id}/historico?page=${page}`, { signal }),
    dashboard: ({ start, end, comparison = 'INTERVALO' }, signal) => {
      const params = new URLSearchParams({ inicio: start, fim: end, comparacao: comparison });
      return request(`/painel?${params}`, { signal });
    },
    dashboardPortfolio: (params, signal) => dashboardCollection('carteira', params, signal),
    dashboardRanking: (params, signal) => dashboardCollection('ranking', params, signal),
    dashboardRecent: (params, signal) => dashboardCollection('recentes', params, signal),
    proposals: ({ page = 0, size = 5, state } = {}, signal) => {
      const params = new URLSearchParams({ page: String(page), size: String(size) });
      if (state) params.set('estado', state);
      return request(`/propostas?${params}`, { signal });
    },
    createLead: body => request('/propostas', { method: 'POST', body }),
    decideProposal: (id, body) => request(`/propostas/${id}/decisao`, { method: 'PUT', body }),
    financeEntries: ({ page = 0, size = 10, filter = 'TODOS' } = {}, signal) => request(`/financeiro?${new URLSearchParams({ page: String(page), size: String(size), filtro: filter })}`, { signal }),
    createFinanceEntry: body => request('/financeiro', { method: 'POST', body }),
    recordFinanceMovement: (id, body) => request(`/financeiro/${id}/movimentos`, { method: 'POST', body }),
    financeMovements: ({ id, page = 0 }, signal) => request(`/financeiro/${id}/movimentos?page=${page}`, { signal }),
    endStudentLink: (id, body) => request(`/alunos/${id}/encerramento`, { method: 'PUT', body }),
    evolution: (id, weeks = 8, signal) => request(`/alunos/${id}/evolucao?semanas=${evolutionWindow(weeks)}`, { signal }),
    evolutionDetails: (id,weeks,group,page,signal)=>request(`/alunos/${id}/evolucao/detalhes?${evolutionDetailQuery(weeks,group,page)}`,{signal}),
    resultSets: (id, resultId, page = 0, signal) => request(`/alunos/${id}/historico/${resultId}/series?page=${page}`, { signal }),
    createStudent: body => request('/alunos', { method: 'POST', body }),
    assessment: (id, signal) => request(`/alunos/${id}/avaliacao`, { signal }),
    saveAssessment: (id, body) => request(`/alunos/${id}/avaliacao`, { method: 'PUT', body }),
    methodologies: (page = 0, signal) => request(`/metodologias?page=${page}`, { signal }),
    createMethodology: body => request('/metodologias', { method: 'POST', body }),
    methodology: (id, signal) => request(`/metodologias/${id}`, { signal }),
    prescription: (id, signal) => request(`/alunos/${id}/prescricao`, { signal }),
    savePrescription: (id, body) => request(`/alunos/${id}/prescricao`, { method: 'PUT', body }),
    publishPrescription: (id, body) => request(`/alunos/${id}/prescricao/publicacoes`, { method: 'POST', body }),
    exercises: (q = '', page = 0, signal) => request(`/exercicios?q=${encodeURIComponent(q)}&page=${page}`, { signal }),
  };
  return client;
}
