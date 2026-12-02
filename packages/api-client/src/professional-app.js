// Native session lifecycle; server data stays in memory. Credentials use the platform's protected storage.
export function createProfessionalApp({ client, storage }) {
  const key = 'physique.professional.' + Array.from(client.baseUrl, c => c.codePointAt(0).toString(16).padStart(4, '0')).join('') + '.session';
  let state = { phase: 'loading', professional: null, busy: false, error: null, errorDetails: null, retryAt: 0 }, flight = null;
  const listeners = new Set(), emit = patch => { state = { ...state, ...patch }; listeners.forEach(fn => fn()); };
  async function report(e, mode='read') {
    emit({ error: e.message, errorDetails: e, errorMode: mode, retryAt: e.retryAt || (e.retryAfter ? Date.now() + e.retryAfter * 1000 : state.retryAt) });
    if (e.status === 401) { emit({ phase: 'guest', professional: null }); await storage.removeItem(key).catch(() => {}); }
  }
  function run(fn, mode='read') {
    if (flight) return flight;
    emit({ busy: true, error: null, errorDetails: null });
    flight = Promise.resolve().then(fn).catch(e=>report(e,mode)).finally(() => { flight = null; emit({ busy: false }); }); return flight;
  }
  return { client, getSnapshot: () => state, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    boot: () => run(async () => {
      emit({ phase: 'loading', professional: null });
      const raw = await storage.getItem(key);
      if (!raw) { emit({ phase: 'guest' }); return; }
      const saved = JSON.parse(raw); client.restoreToken(saved.token);
      // Revalidate before displaying names, roster or assessment data.
      const data = await client.session();
      if (data.profissional.id !== saved.profissional.id) throw new Error('O acesso salvo não corresponde à conta.');
      emit({ phase: 'ready', professional: data.profissional, retryAt: 0 });
    }).finally(() => { if (state.phase === 'loading') emit({ phase: 'guest' }); }),
    login: (email, senha) => run(async () => {
      const data = await client.login(email, senha);
      try { await storage.setItem(key, JSON.stringify(data)); } catch (e) { await client.logout().catch(() => {}); throw e; }
      emit({ phase: 'ready', professional: data.profissional, retryAt: 0 });
    },'login'),
    logout: () => run(async () => {
      emit({ phase: 'closing', professional: null });
      await client.logout(); await storage.removeItem(key); emit({ phase: 'guest' });
    },'write'),
    report,
  };
}
