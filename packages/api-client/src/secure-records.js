// O manifesto é trocado somente depois de todos os blocos serem gravados.
// Cada bloco tem no máximo 1600 bytes UTF-8, inclusive com texto Unicode.
export function createSecureRecords({ getItem, setItem, removeItem, uuid }) {
  const readManifest = async key => {
    const raw = await getItem(key);
    if (raw === null) return null;
    let m;
    try { m = JSON.parse(raw); } catch { throw new Error('Não foi possível ler o armazenamento protegido. Os dados foram preservados.'); }
    if (!m || typeof m.id !== 'string' || !/^[a-zA-Z0-9-]+$/.test(m.id) || !Number.isInteger(m.count) || m.count < 1 || m.count > 1000) {
      throw new Error('Armazenamento local inválido. Os dados foram preservados para conferência.');
    }
    return m;
  };
  const clean = async (key, m) => {
    if (!m) return;
    await Promise.allSettled(Array.from({ length: m.count }, (_, i) => removeItem(`${key}.${m.id}.${i}`)));
  };
  let queue = Promise.resolve();
  const serial = fn => { const result = queue.catch(() => {}).then(fn); queue = result; return result; };
  return {
    async getItem(key) {
      await queue.catch(() => {});
      const m = await readManifest(key);
      if (!m) return null;
      const parts = [];
      for (let i = 0; i < m.count; i++) {
        const part = await getItem(`${key}.${m.id}.${i}`);
        if (part === null) throw new Error('Não foi possível recuperar todo o treino salvo. Não envie uma nova operação.');
        parts.push(part);
      }
      return parts.join('');
    },
    setItem: (key, value) => serial(async () => {
      const previous = await readManifest(key);
      const chars = Array.from(value), parts = [];
      for (let i = 0; i < chars.length; i += 400) parts.push(chars.slice(i, i + 400).join(''));
      if (!parts.length) parts.push('');
      if (parts.length > 1000) throw new Error('O registro excede o armazenamento seguro disponível.');
      const next = { id: uuid(), count: parts.length };
      try {
        for (let i = 0; i < parts.length; i++) await setItem(`${key}.${next.id}.${i}`, parts[i]);
        await setItem(key, JSON.stringify(next));
      } catch (e) {
        // Uma resposta de gravação pode falhar depois de publicar o manifesto.
        // Só apagar blocos novos se uma leitura confirmar que não são a versão ativa.
        try { const active = await readManifest(key); if (active?.id !== next.id) await clean(key, next); } catch { /* preservar versões se a leitura também falhar */ }
        throw e;
      }
      await clean(key, previous);
    }),
    removeItem: key => serial(async () => {
      const previous = await readManifest(key);
      await removeItem(key);
      await clean(key, previous);
    }),
  };
}
