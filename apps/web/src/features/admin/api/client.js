export function createAdminClient(fetcher = fetch) {
  let csrf = '';
  async function request(path, { body, method = 'GET', signal } = {}) {
    let response;
    try {
      response = await fetcher(`/profissional/admin${path}`, {
        method, signal, credentials: 'same-origin', cache: 'no-store',
        headers: body === undefined && method === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) { if (error.name === 'AbortError') throw error; throw Object.assign(new Error('Sem resposta. Preserve o trabalho e tente novamente.'), { uncertain: method !== 'GET' }); }
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw Object.assign(new Error(data?.message || 'Não foi possível concluir a solicitação.'), {
      status: response.status, retry: Math.max(0, Number(response.headers.get('Retry-After')) || 0), uncertain: method !== 'GET' && response.status >= 500,
    });
    if (data?.csrfToken) csrf = data.csrfToken;
    return data;
  }
  return { request, session: () => request('/sessao'), login: body => request('/login', { method: 'POST', body }),
    logout: () => request('/logout', { method: 'POST' }), enqueue: body => request('/trabalhos', { method: 'POST', body }) };
}
