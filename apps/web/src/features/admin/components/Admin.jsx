import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createAdminClient } from '../api/client.js';
import actionTokens from '../../../../../../packages/design-tokens/src/actions.json';
import './admin.css';

const blank = () => ({ codigo: '', versao: null, nome: '', grupo: '', musculo: '', descricao: '', video: '', fonte: '', usoConfirmado: false });
const HEADER = 'codigo;nome;grupo;musculo;descricao;video;fonte;uso_confirmado';
const api = createAdminClient();
const colors = actionTokens.dark;
const theme = { '--action-fill': colors.fill, '--action': colors.accent, '--control-neutral': colors.neutral };
function videoLink(value) {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
    ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be', 'www.youtube-nocookie.com'].includes(url.hostname) ? url.href : null; } catch { return null; }
}

export default function Admin() {
  useLayoutEffect(() => {
    const root = document.documentElement, previous = root.getAttribute('data-theme'), title = document.title;
    root.setAttribute('data-theme', 'dark'); document.title = 'Administração | Physique';
    return () => { if (previous === null) root.removeAttribute('data-theme'); else root.setAttribute('data-theme', previous); document.title = title; };
  }, []);
  const [session, setSession] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [notice, setNotice] = useState(''), [busy, setBusy] = useState(false), [retryAt, setRetryAt] = useState(0), [now, setNow] = useState(Date.now());
  const [credentials, setCredentials] = useState({ email: '', senha: '', codigo: '' });
  const [entries, setEntries] = useState({ items: [], page: 0, totalPages: 0 }), [query, setQuery] = useState(''), [state, setState] = useState('TODOS'), [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0), [draft, setDraft] = useState(blank), [selected, setSelected] = useState(new Map()), [classes, setClasses] = useState([]);
  const [csv, setCsv] = useState(''), [preview, setPreview] = useState(null), [queue, setQueue] = useState({ items: [], pausada: false }), [detail, setDetail] = useState(null);
  const [pending, setPending] = useState(null), [rememberedOwner, setRememberedOwner] = useState(null);
  const inFlight = useRef(false), errorRef = useRef(null), formRef = useRef(null), fileRef = useRef(null);
  const identity = session?.admin, wait = Math.max(0, Math.ceil((retryAt - now) / 1000));
  const active = queue.items.some(j => j.estado === 'AGUARDANDO');
  const locked = busy || wait > 0 || Boolean(pending);
  function fail(e) {
    if (e.name === 'AbortError') return;
    setError(e.message); if (e.retry) setRetryAt(Date.now() + e.retry * 1000);
    if (e.status === 401) { setSession(null); setEntries({ items: [] }); setQueue({ items: [], pausada: false }); setSelected(new Map()); api.session().then(setSession).catch(() => {}); }
  }
  useEffect(() => { api.session().then(setSession).catch(fail).finally(() => setLoading(false)); }, []);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  useEffect(() => { if (!wait) return; const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id); }, [retryAt, wait > 0]);
  useEffect(() => {
    if (!identity) return;
    const abort = new AbortController();
    const timer = setTimeout(() => api.request(`/catalogo?q=${encodeURIComponent(query)}&estado=${state}&page=${page}`, { signal: abort.signal }).then(setEntries).catch(fail), 300);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [identity?.id, query, state, page, revision]);
  useEffect(() => { if (!identity) return; const abort = new AbortController(); api.request('/classificacoes', { signal: abort.signal }).then(setClasses).catch(fail); return () => abort.abort(); }, [identity?.id, revision]);
  useEffect(() => {
    if (!identity) return; let stopped = false; const abort = new AbortController();
    api.request('/trabalhos', { signal: abort.signal }).then(data => { if (!stopped) setQueue(data); }).catch(fail);
    return () => { stopped = true; abort.abort(); };
  }, [identity?.id, revision]);
  useEffect(() => {
    if (!identity || !active || wait) return;
    const timer = setTimeout(() => { if (!document.hidden) setRevision(v => v + 1); else setNow(Date.now()); }, 3000);
    const visible = () => { if (!document.hidden) setRevision(v => v + 1); };
    document.addEventListener('visibilitychange', visible);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', visible); };
  }, [identity?.id, active, revision, wait > 0]);
  async function action(run) {
    if (inFlight.current || wait) return;
    inFlight.current = true; setBusy(true); setError('');
    try { return await run(); } catch (e) { fail(e); } finally { inFlight.current = false; setBusy(false); }
  }
  async function submitCommand(command = null) {
    const body = command || pending;
    if (!identity || rememberedOwner && rememberedOwner !== identity.id) { setError('Este trabalho pertence à sessão anterior. Entre com o administrador original.'); return; }
    await action(async () => {
      setPending(body); setRememberedOwner(identity.id);
      try {
        const job = await api.enqueue(body);
        setPending(null); setRememberedOwner(null); setSelected(new Map()); setPreview(null); setDraft(blank());
        setNotice(`Trabalho #${job.id} recebido. Acompanhe o resultado na fila; o rascunho só fica disponível após o processamento.`);
        setRevision(v => v + 1);
      } catch (e) {
        if (e.status && e.status < 500 && ![401, 429].includes(e.status)) { setPending(null); setRememberedOwner(null); }
        throw e;
      }
    });
  }
  function enqueue(acao, itens) { return submitCommand({ operacao: crypto.randomUUID(), acao, itens }); }
  function field(name, value) { setDraft(d => ({ ...d, [name]: value })); }
  function model() {
    const blob = new Blob(['\uFEFF' + HEADER + '\r\n'], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = 'physique-catalogo.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function file(event) {
    const f = event.target.files?.[0]; if (!f) return;
    if (f.size > (session?.limites?.bytes || 262144)) { setError('Arquivo acima do limite. Divida-o em lotes menores.'); return; }
    try { setCsv(await f.text()); setPreview(null); } catch { setError('Não foi possível ler o arquivo.'); }
  }
  if (loading) return <main className="admin-page"><p role="status">Abrindo administração…</p></main>;
  return <main id="main-content" className="admin-page" style={theme}>
    <header className="admin-top"><div><span className="eyebrow">PHYSIQUE</span><h1>Administração · Biblioteca</h1></div><nav aria-label="Administração"><a href="/">Portal do personal</a>{identity && <button className="btn" disabled={busy || !!pending} onClick={() => action(async () => { await api.logout(); setSession(await api.session()); setDraft(blank()); setCsv(''); setPreview(null); setDetail(null); })}>Sair</button>}</nav></header>
    {error && <div className="admin-error" role="alert" tabIndex={-1} ref={errorRef}>{error}{wait > 0 && ` Tente em ${wait}s.`}</div>}
    {notice && <p role="status" className="admin-notice">{notice}</p>}
    {!identity ? <section className="card admin-login"><h2>Acesso administrativo</h2><p className="muted">Use a conta provisionada e o código do seu autenticador.</p>
      <form className="stack" onSubmit={e => { e.preventDefault(); action(async () => { const s = await api.login(credentials); setSession(s); setCredentials({ email: '', senha: '', codigo: '' }); }); }}>
        <label>E-mail<input type="email" required autoComplete="username" maxLength={160} value={credentials.email} onChange={e => setCredentials({ ...credentials, email: e.target.value })} /></label>
        <label>Senha<input type="password" required autoComplete="current-password" maxLength={200} value={credentials.senha} onChange={e => setCredentials({ ...credentials, senha: e.target.value })} /></label>
        <label>Código do autenticador<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required maxLength={6} value={credentials.codigo} onChange={e => setCredentials({ ...credentials, codigo: e.target.value })} /></label>
        <button className="btn primary" disabled={busy || wait > 0}>Entrar</button>
      </form></section> : <>
      {pending && <section className="card"><h2>Confirmar recebimento</h2><p>O conteúdo e o identificador foram preservados nesta aba. Repita a mesma operação para recuperar seu recibo.</p><button className="btn primary" disabled={busy || wait > 0} onClick={() => submitCommand()}>Repetir o mesmo trabalho</button></section>}
      <section className="card stack" aria-labelledby="admin-list"><div className="admin-row"><h2 id="admin-list">Exercícios</h2><button className="btn" disabled={locked} onClick={() => { setDraft(blank()); formRef.current?.scrollIntoView({ behavior: 'smooth' }); }}>Novo exercício</button><button className="btn" disabled={busy || wait > 0} onClick={() => { setRevision(v => v + 1); }}>Atualizar</button></div>
        <div className="admin-row"><label>Buscar<input type="search" value={query} maxLength={120} onChange={e => { setQuery(e.target.value); setPage(0); }} /></label><label>Estado<select value={state} onChange={e => { setState(e.target.value); setPage(0); }}>{['TODOS', 'RASCUNHO', 'PUBLICADO', 'INATIVO'].map(v => <option key={v}>{v}</option>)}</select></label></div>
        <div className="admin-table"><table><thead><tr><th>Selecionar</th><th>Exercício</th><th>Estado</th><th>Ações</th></tr></thead><tbody>{entries.items.map(entry => <tr key={entry.codigo}>
          <td><input type="checkbox" aria-label={`Selecionar ${entry.item.nome}`} checked={selected.has(entry.codigo)} disabled={locked} onChange={e => setSelected(current => { const next = new Map(current); if (e.target.checked) next.set(entry.codigo, entry); else next.delete(entry.codigo); return next; })} /></td>
          <td><strong>{entry.item.nome}</strong><small>{entry.codigo} · v{entry.versao} · {entry.item.grupo}</small></td><td>{entry.estado}{entry.estado === 'PUBLICADO' && entry.alteracaoPendente && <small>Alteração em rascunho</small>}</td>
          <td><div className="admin-row"><button className="btn" disabled={locked} onClick={() => { setDraft({ ...entry.item, versao: entry.versao }); formRef.current?.scrollIntoView({ behavior: 'smooth' }); }}>Editar</button><button className="btn" disabled={locked} onClick={() => { setDraft({ ...entry.item, codigo: '', versao: null }); formRef.current?.scrollIntoView({ behavior: 'smooth' }); }}>Duplicar</button></div></td>
        </tr>)}</tbody></table>{!entries.items.length && <p>Nenhum exercício encontrado. Cadastre o primeiro ou importe um CSV.</p>}</div>
        <div className="admin-row"><button className="btn" disabled={page === 0} onClick={() => setPage(v => v - 1)}>Anterior</button><span>Página {page + 1} de {Math.max(1, entries.totalPages || 0)}</span><button className="btn" disabled={page + 1 >= (entries.totalPages || 0)} onClick={() => setPage(v => v + 1)}>Próxima</button></div>
        {selected.size > 0 && <div className="admin-row"><span>{selected.size} selecionados</span><button className="btn primary" disabled={locked} onClick={() => enqueue('PUBLICAR', [...selected.values()].map(e => ({ codigo: e.codigo, versao: e.versao })))}>Enfileirar publicação</button><button className="btn" disabled={locked} onClick={() => enqueue('INATIVAR', [...selected.values()].map(e => ({ codigo: e.codigo, versao: e.versao })))}>Inativar selecionados</button><button className="btn" onClick={() => setSelected(new Map())}>Limpar seleção</button></div>}
      </section>
      <section className="card stack" ref={formRef} aria-labelledby="admin-editor"><h2 id="admin-editor">{draft.versao === null ? 'Novo exercício' : 'Editar rascunho'}</h2><p className="muted">O personal define séries, repetições e carga na prescrição. Alterações publicadas criam uma referência nova e preservam treinos anteriores.</p>
        <form className="stack" onSubmit={e => { e.preventDefault(); enqueue('SALVAR', [draft]); }}><fieldset disabled={locked}><div className="admin-fields">
          <label>Código estável<input required pattern={"[a-z0-9][a-z0-9_\\-]{0,63}"} maxLength={64} readOnly={draft.versao !== null} value={draft.codigo} onChange={e => field('codigo', e.target.value)} placeholder="ex.: supino-reto-barra" /></label>
          <label>Nome<input required maxLength={120} value={draft.nome} onChange={e => field('nome', e.target.value)} /></label>
          <label>Grupo muscular<input required list="admin-groups" maxLength={100} value={draft.grupo} onChange={e => field('grupo', e.target.value)} /></label>
          <label>Músculo<input required list="admin-muscles" maxLength={100} value={draft.musculo} onChange={e => field('musculo', e.target.value)} /></label>
          <label className="admin-wide">Instruções<textarea maxLength={500} rows={3} value={draft.descricao} onChange={e => field('descricao', e.target.value)} /></label>
          <label>Vídeo YouTube (opcional)<input type="url" maxLength={255} value={draft.video} onChange={e => field('video', e.target.value)} /></label>
          <label>Fonte / responsável pelo vídeo<input maxLength={255} value={draft.fonte} onChange={e => field('fonte', e.target.value)} /></label>
        </div><label className="admin-check"><input type="checkbox" checked={draft.usoConfirmado} onChange={e => field('usoConfirmado', e.target.checked)} />Confirmei a autorização de uso do vídeo informado.</label>
          <div className="admin-row"><button className="btn primary">Salvar rascunho na fila</button>{videoLink(draft.video) && <a className="btn" href={videoLink(draft.video)} target="_blank" rel="noopener noreferrer">Abrir vídeo para conferir</a>}</div></fieldset></form>
        <datalist id="admin-groups">{[...new Set(classes.map(c => c.grupo))].map(g => <option key={g} value={g} />)}</datalist><datalist id="admin-muscles">{classes.filter(c => c.grupo === draft.grupo).map((c, i) => <option key={i} value={c.musculo} />)}</datalist>
      </section>
      <section className="card stack"><h2>Importar vários exercícios</h2><p>Baixe o modelo e preencha no Excel ou editor de planilhas. Salve como CSV UTF-8. A importação cria rascunhos; a publicação é feita depois.</p>
        <div className="admin-row"><button className="btn" onClick={model}>Baixar modelo CSV</button><label>Selecionar CSV<input ref={fileRef} type="file" accept=".csv,text/csv" disabled={locked} onChange={file} /></label></div>
        <label>Conteúdo CSV<textarea rows={5} value={csv} disabled={locked} onChange={e => { setCsv(e.target.value); setPreview(null); }} placeholder={HEADER} /></label>
        <button className="btn" disabled={locked || !csv.trim()} onClick={() => action(async () => setPreview(await api.request('/previa', { method: 'POST', body: { csv } })))}>Conferir importação</button>
        {preview && <><div className="admin-table"><table><thead><tr><th>Linha</th><th>Código</th><th>Resultado</th></tr></thead><tbody>{preview.map(row => <tr key={row.linha}><td>{row.linha}</td><td>{row.item.codigo}</td><td>{row.erros.length ? row.erros.join('; ') : row.tipo}</td></tr>)}</tbody></table></div><button className="btn primary" disabled={locked || preview.some(r => r.erros.length)} onClick={() => enqueue('SALVAR', preview.map(r => r.item))}>Enfileirar {preview.length} rascunhos</button></>}
      </section>
      <section className="card stack"><div className="admin-row"><h2>Fila de alterações</h2><span>{queue.pausada ? 'Pausada' : 'Ativa'}</span><button className="btn" disabled={busy || wait > 0} onClick={() => action(async () => { setQueue(await api.request('/fila', { method: 'PUT', body: { pausada: !queue.pausada } })); })}>{queue.pausada ? 'Retomar processamento' : 'Pausar processamento'}</button></div>
        <p className="muted">Até {session.limites?.linhas} itens por lote; intervalo mínimo global de {(session.limites?.intervaloMs || 1000) / 1000}s por item. Esses limites controlam o ritmo, sem garantir porcentagem de CPU.</p>
        {!queue.items.length && <p>Ainda não há trabalhos nesta conta.</p>}{queue.items.map(job => <div className="admin-job" key={job.id}><div><strong>#{job.id} · {job.acao}</strong><p>{job.estado} · {job.processados}/{job.total} processados · {job.falhas} erros</p><progress aria-label={`Progresso do trabalho ${job.id}`} value={job.processados} max={job.total} /></div><div className="admin-row"><button className="btn" disabled={busy || wait > 0} onClick={() => action(async () => setDetail(await api.request(`/trabalhos/${job.id}`)))}>Ver resultados</button>{job.estado === 'AGUARDANDO' && <button className="btn" disabled={busy || wait > 0} onClick={() => action(async () => { await api.request(`/trabalhos/${job.id}/cancelar`, { method: 'POST' }); setRevision(v => v + 1); })}>Cancelar restantes</button>}</div></div>)}
        {detail && <div><h3>Resultado #{detail.trabalho.id}</h3><p>Itens já concluídos são preservados ao cancelar.</p><ul>{detail.items.map(row => <li key={row.numero}>{row.numero}. {row.codigo}: {row.estado}{row.erro && ` — ${row.erro}`}</li>)}</ul><div className="admin-row"><button className="btn" disabled={detail.page === 0 || busy} onClick={() => action(async () => setDetail(await api.request(`/trabalhos/${detail.trabalho.id}?page=${detail.page - 1}`)))}>Anterior</button><span>{detail.page + 1}/{Math.max(1, detail.totalPages)}</span><button className="btn" disabled={detail.page + 1 >= detail.totalPages || busy} onClick={() => action(async () => setDetail(await api.request(`/trabalhos/${detail.trabalho.id}?page=${detail.page + 1}`)))}>Próxima</button><button className="btn" onClick={() => setDetail(null)}>Fechar resultados</button></div></div>}
      </section>
    </>}
  </main>;
}
