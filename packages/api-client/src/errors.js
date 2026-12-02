// Shared interpretation only. Authorization and waiting periods are enforced by the API.
export class ApiError extends Error {
  constructor(status, message, retryAfter = 0, details = {}) {
    super(message); this.name = 'ApiError'; this.status = status; this.retryAfter = retryAfter;
    this.code = details.code || null; this.retryAt = details.retryAt || 0;
    this.fieldErrors = details.fieldErrors || [];
  }
}

export function retryAfterSeconds(value, now = Date.now()) {
  if (!value) return 0;
  const seconds = /^\d+$/.test(value) ? Number(value) : Math.ceil((Date.parse(value) - now) / 1000);
  return Number.isFinite(seconds) ? Math.min(86400, Math.max(0, seconds)) : 0;
}
export const remainingSeconds = (until, now = Date.now()) => Math.max(0, Math.ceil(((until || 0) - now) / 1000));

export function fieldError(error, field) {
  return error?.fieldErrors?.filter(item => item.field === field).map(item => item.message).join(' ') || '';
}

export function apiErrorFromResponse(status, data, retry, { login = false, now = Date.now() } = {}) {
  const fields = Array.isArray(data?.fieldErrors) ? data.fieldErrors.filter(f => typeof f?.field === 'string' && typeof f?.message === 'string')
    .map(f => ({ field: f.field.slice(0, 160), message: f.message.slice(0, 300) })) : [];
  const fallback = {
    401: login ? 'E-mail ou senha inválidos. Confira os dados e tente novamente.' : 'Sua sessão expirou. Entre novamente.',
    403: 'Este recurso não está disponível para sua conta ou seu acesso precisa ser atualizado.',
    404: 'Não encontramos este registro. Volte e atualize a lista.',
    409: 'Os dados precisam ser conferidos antes de enviar novamente.',
    422: 'O envio precisa ser conferido. Preserve os dados e não crie outra operação.',
    429: 'Muitas solicitações. Aguarde antes de tentar novamente.',
  };
  const raw = typeof data?.message === 'string' ? data.message : typeof data?.error === 'string' ? data.error : '';
  // Never display proxy HTML, internal errors or technical authentication reasons.
  const message = status >= 500 ? 'O serviço não conseguiu responder agora. Tente novamente em alguns instantes.'
    : [401,403,404,429].includes(status) ? fallback[status]
    : fields.map(f => f.message).join(' ') || raw || fallback[status] || 'Não foi possível concluir a solicitação.';
  const bodyWait = Number.isInteger(data?.retryAfterSeconds) && data.retryAfterSeconds > 0 ? Math.min(86400, data.retryAfterSeconds) : 0;
  const wait = Math.max(retryAfterSeconds(retry, now), bodyWait);
  return new ApiError(status, message, wait, { code: login && status === 401 ? 'INVALID_CREDENTIALS' : typeof data?.code === 'string' ? data.code : null,
    fieldErrors: fields, retryAt: wait ? now + wait * 1000 : 0 });
}

export function createLoginRetryGate(now = Date.now) {
  let blocked = null;
  return {
    check() { if (blocked && remainingSeconds(blocked.retryAt, now())) throw new ApiError(429, blocked.message, remainingSeconds(blocked.retryAt, now()), blocked); },
    record(error) { if (error.status === 429 && error.retryAfter > 0) blocked = { ...error, message: error.message, retryAt: error.retryAt || now() + error.retryAfter * 1000 }; },
    clear() { blocked = null; },
  };
}

export function errorPresentation(error, { mode = 'read', waitExpired = false } = {}) {
  const status = error?.status || 0, code = error?.code;
  const titles = { 400: 'Confira os campos', 401: code === 'INVALID_CREDENTIALS' ? 'Confira seu acesso' : 'Entre novamente',
    403: 'Acesso não permitido', 404: 'Registro indisponível', 409: 'Precisamos conferir os dados', 422: 'Envio em conferência',
    429: 'Vamos aguardar um pouco' };
  const uncertain = mode === 'write' && (status === 0 || status >= 500 || [409,422].includes(status));
  if(status===429 && waitExpired)return {title:'Você já pode tentar novamente',message:'O tempo de espera terminou. Confira os dados e tente novamente quando quiser.',tone:'warn',action:mode==='read'?'retry':null,fieldErrors:[],uncertain:false};
  return { title: titles[status] || (status === 0 ? 'Sem conexão com o serviço' : 'Serviço indisponível'),
    message: uncertain ? 'Não foi possível confirmar este envio. Preserve os dados e confira se a alteração foi registrada antes de tentar outra operação.' : error?.message || 'Tente novamente em alguns instantes.',
    tone: [400,429].includes(status) ? 'warn' : 'bad',
    action: status === 401 && code !== 'INVALID_CREDENTIALS' ? 'login' : [403,404].includes(status) ? 'back'
      : mode === 'read' && (status === 0 || status >= 500 || status === 429) ? 'retry' : null,
    fieldErrors: error?.fieldErrors || [], uncertain };
}
