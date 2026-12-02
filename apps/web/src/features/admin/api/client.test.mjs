import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminClient } from './client.js';

test('session CSRF rotates after login and is sent with queued writes, never as an API key', async () => {
  const calls = [];
  const client = createAdminClient(async (url, options) => {
    calls.push({ url, options });
    return Response.json(url.endsWith('/sessao') ? { csrfToken: 'guest' } : url.endsWith('/login') ? { csrfToken: 'signed' } : { id: 12 });
  });
  await client.session(); await client.login({ email: 'ficticio@example.invalid', senha: 'not-real', codigo: '123456' });
  await client.enqueue({ operacao: 'same-operation', acao: 'SALVAR', itens: [] });
  assert.equal(calls[1].options.headers['X-CSRF-Token'], 'guest');
  assert.equal(calls[2].options.headers['X-CSRF-Token'], 'signed');
  assert.equal(calls[2].options.credentials, 'same-origin');
  assert.equal(calls[2].options.headers['X-API-Key'], undefined);
});
test('retry metadata and lost responses let caller preserve an unchanged operation', async () => {
  const busy = createAdminClient(async () => Response.json({ message: 'Fila cheia' }, { status: 503, headers: { 'Retry-After': '30' } }));
  await assert.rejects(busy.enqueue({ operacao: 'same' }), e => e.retry === 30 && e.status === 503 && e.uncertain);
  const offline = createAdminClient(async () => { throw new TypeError('network'); });
  await assert.rejects(offline.enqueue({ operacao: 'same' }), e => e.uncertain === true);
});
