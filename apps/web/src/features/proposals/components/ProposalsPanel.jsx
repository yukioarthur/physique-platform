import React, { useEffect, useRef, useState } from 'react';
import { Icon, Modal, Notice } from '../../../shared/ui/PortalUI.jsx';
import ErrorFeedback from '../../../shared/ui/Feedback.jsx';

const labels = { PENDENTE: 'Pendente', APROVADA: 'Aprovada', RECUSADA: 'Recusada', CANCELADA: 'Cancelada' };
const dates = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' });
export default function ProposalsPanel({ api, query, filters, onFilter, onChange, onAuthError, onGuard }) {
  const [expanded, setExpanded] = useState(false), [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ nome: '', servico: 'Consultoria online', whatsapp: '' });
  const [error, setError] = useState(null), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null);
  const locked = useRef(false), alive = useRef(true), draft = useRef(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    const guard = { async requestLeave(ask) {
      if (!locked.current && !pending) return true;
      await ask({ title: 'Confirme a proposta antes de sair', message: 'Há um envio em andamento ou sem confirmação. Volte às propostas e confirme o envio anterior para preservar a mesma operação.', notice: true, confirmLabel: 'Voltar às propostas' });
      return false;
    } };
    onGuard?.(guard); return () => onGuard?.(null);
  }, [onGuard, pending]);
  useEffect(() => {
    const beforeUnload = event => { if (locked.current || pending) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload); return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [pending]);
  async function send(operation) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError(null); setNotice(''); setPending(operation);
    try {
      const data = operation.type === 'lead' ? await api.createLead(operation.body) : await api.decideProposal(operation.id, operation.body);
      if (!alive.current) return;
      setPending(null);
      if (operation.type === 'lead') { draft.current = null; setForm({ nome: '', servico: 'Consultoria online', whatsapp: '' }); setCreating(false); setNotice('Lead cadastrado. Nenhum vínculo com conta foi criado.'); }
      else setNotice(data.estado === 'APROVADA' ? data.alunoId ? 'Proposta aprovada e vínculo autorizado confirmado.' : 'Lead aprovado. O vínculo com uma conta depende de solicitação autenticada do aluno.' : 'Proposta recusada.');
      onChange();
    } catch (e) {
      if (!alive.current) return;
      setError(e);
      if ([400, 403, 404, 409, 422].includes(e.status)) { setPending(null); if (operation.type === 'lead') draft.current = null; query.retry(); }
      if (e.status === 401) onAuthError?.(e);
    } finally { locked.current = false; if (alive.current) setBusy(false); }
  }
  function create(event) {
    event.preventDefault();
    draft.current ??= { operacao: crypto.randomUUID(), nome: form.nome.trim(), servico: form.servico.trim(), whatsapp: form.whatsapp.trim() || null };
    send({ type: 'lead', body: draft.current });
  }
  const rows = <>
    {query.busy && <p role="status">Consultando propostas…</p>}
    {query.error && <ErrorFeedback error={query.error} onRetry={query.retry} />}
    {query.data && <p className="small muted">{query.data.totalElements} {filters.state ? labels[filters.state].toLowerCase() + (query.data.totalElements === 1 ? '' : 's') : 'propostas'}</p>}
    {query.data?.items.length === 0 && <p className="muted">Nenhuma proposta neste filtro.</p>}
    <ul className="portal-rows proposal-list">{query.data?.items.map(item => <li key={item.id} className="proposal-row">
      <div><strong>{item.nome}</strong><small>{dates.format(new Date(item.criadoEm))} · {item.servico}</small>
        <span className="row"><Notice>{item.origem === 'LEAD' ? 'Lead sem conta vinculada' : 'Solicitação do aluno'}</Notice>{item.estado !== 'PENDENTE' && <Notice>{labels[item.estado]}</Notice>}</span>
      </div>
      <div className="proposal-actions" role="group" aria-label={'Ações para ' + item.nome}>
        {item.estado === 'PENDENTE' && <>
          <button className="icon-btn tonal" disabled={busy || !!pending} aria-label={'Aprovar proposta de ' + item.nome} title="Aprovar proposta" onClick={() => send({ type: 'decision', id: item.id, body: { versao: item.versao, estado: 'APROVADA' } })}><Icon name="check" /></button>
          <button className="icon-btn tonal" disabled={busy || !!pending} aria-label={'Recusar proposta de ' + item.nome} title="Recusar proposta" onClick={() => send({ type: 'decision', id: item.id, body: { versao: item.versao, estado: 'RECUSADA' } })}><Icon name="close" /></button>
        </>}
        <button className="icon-btn tonal" disabled aria-label={'Mensagem no Physique para ' + item.nome} title="Mensagens no aplicativo em integração"><Icon name="chat" /></button>
        {item.whatsapp ? <a className="icon-btn tonal" data-brand="whatsapp" aria-label={'WhatsApp de ' + item.nome} title="Abrir contato no WhatsApp" href={'https://wa.me/' + item.whatsapp} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" /></a>
          : <button className="icon-btn tonal" data-brand="whatsapp" disabled aria-label={'WhatsApp indisponível para ' + item.nome} title="Nenhum WhatsApp informado"><Icon name="whatsapp" /></button>}
      </div>
    </li>)}</ul>
    {query.data?.totalPages > 1 && <div className="row between"><button className="btn tonal" disabled={busy || filters.page === 0} onClick={() => onFilter({ ...filters, page: filters.page - 1 })}>Anterior</button><span>{filters.page + 1} de {query.data.totalPages}</span><button className="btn tonal" disabled={busy || filters.page + 1 >= query.data.totalPages} onClick={() => onFilter({ ...filters, page: filters.page + 1 })}>Próxima</button></div>}
  </>;
  const feedback = <>{notice && <p className="small" role="status">{notice}</p>}{error && <ErrorFeedback error={error} mode="write" />}{pending && !busy && <button className="btn tonal" onClick={() => send(pending)}>Confirmar envio anterior</button>}{busy && <p role="status">Confirmando no servidor…</p>}</>;
  return <section className="portal-panel stack">
    <div className="row between"><h2>Propostas de alunos</h2><Icon name="document" /></div>
    <p className="small muted">Situação atual · solicitações de alunos e leads cadastrados por você.</p>
    {!expanded && !creating && <>{feedback}{rows}</>}
    <div className="row"><button className="btn quiet" disabled={busy || !!pending} onClick={() => { setExpanded(true); onFilter({ ...filters, page: 0, size: 10 }); }}>Gerenciar <Icon name="sliders" /></button><button className="btn quiet" disabled={busy || !!pending && pending.type !== 'lead'} onClick={() => setCreating(true)}><Icon name="plus" /> Cadastrar lead</button></div>
    {expanded && <Modal title="Gerenciar propostas" onClose={() => { setExpanded(false); onFilter({ page: 0, size: 5, state: 'PENDENTE' }); }}>
      <label className="row">Situação<select className="portal-select" aria-label="Situação das propostas" disabled={busy} value={filters.state} onChange={e => onFilter({ ...filters, state: e.target.value, page: 0 })}><option value="">Todas</option>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      {feedback}{rows}
    </Modal>}
    {creating && <Modal title="Cadastrar lead" onClose={() => setCreating(false)}><form className="stack" onSubmit={create}>
      <p className="muted">Registre um contato que demonstrou interesse no seu atendimento. O cadastro e a aprovação do lead não dão acesso a uma conta de aluno.</p>
      <fieldset className="stack" disabled={busy || !!draft.current}>
        <label>Nome<input required maxLength={120} value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} /></label>
        <label>Serviço<select value={form.servico} onChange={e => setForm({ ...form, servico: e.target.value })}><option>Consultoria online</option><option>Treino presencial</option><option>Treino híbrido</option></select></label>
        <label>WhatsApp com código do país <small className="muted">Opcional · somente números, exemplo: 5511999999999</small><input inputMode="tel" pattern="[0-9]{10,15}" maxLength={15} value={form.whatsapp} onChange={e => setForm({ ...form, whatsapp: e.target.value })} /></label>
      </fieldset>
      {feedback}<button type="submit" className="btn primary" disabled={busy}>{draft.current ? 'Confirmar cadastro anterior' : 'Cadastrar lead'}</button>
    </form></Modal>}
  </section>;
}
