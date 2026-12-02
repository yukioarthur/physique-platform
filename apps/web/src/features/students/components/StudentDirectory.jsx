import React, { useEffect, useState } from 'react';
import { Avatar } from '../../../shared/ui/presentation.jsx';
import { Icon, Modal, Notice } from '../../../shared/ui/PortalUI.jsx';

export default function StudentDirectory({ list, filters, selected, busy, error, compact, onFilter, onPage, onOpen, onCreate, onList, chosen, onChoose }) {
  const [search, setSearch] = useState(filters.query);
  const [reviewing, setReviewing] = useState(false);
  const { items, page, totalPages, totalElements } = list;
  const first = page * 10 + 1;
  const marked = items.filter(student => chosen.has(student.id)).length;

  useEffect(() => {
    const value = search.trim();
    if (value === filters.query || (value && value.length < 3)) return;
    const timer = setTimeout(() => onFilter({ ...filters, query: value }), 350);
    return () => clearTimeout(timer);
  }, [search, filters, onFilter]);

  useEffect(() => {
    if (!reviewing) return;
    if (!chosen.size) setReviewing(false);
  }, [chosen, reviewing]);

  const clear = () => { setSearch(''); onFilter({ query: '', order: 'NOME_ASC' }); };
  const toggle = student => onChoose(current => {
    const copy = new Map(current);
    if (copy.has(student.id)) copy.delete(student.id); else copy.set(student.id, student.nome);
    return copy;
  });
  const togglePage = () => onChoose(current => {
    const copy = new Map(current);
    for (const student of items) {
      if (marked === items.length) copy.delete(student.id); else copy.set(student.id, student.nome);
    }
    return copy;
  });
  const open = (id, view) => { setReviewing(false); onOpen(id, view); };
  const actions = student => <div className="directory-actions">
    <button className="btn quiet" aria-label={'Ficha de ' + student.nome} onClick={() => open(student.id, 'overview')}>Ficha</button>
    <button className="btn quiet" aria-label={'Treinos de ' + student.nome} onClick={() => open(student.id, 'training')}>Treinos</button>
    <details className="directory-more"><summary className="icon-btn quiet" aria-label={'Ações de ' + student.nome}><Icon name="more" /></summary><div className="portal-popover">
      <button className="btn quiet" onClick={() => open(student.id, 'assessment')}><Icon name="edit" /> Anamnese</button>
      <button className="btn quiet" onClick={() => open(student.id, 'history')}><Icon name="clock" /> Ver histórico</button>
      <button className="btn quiet" onClick={event => { toggle(student); event.currentTarget.closest('details').open = false; }}><Icon name="check" /> {chosen.has(student.id) ? 'Remover seleção' : 'Selecionar aluno'}</button>
    </div></details>
  </div>;
  return <section className={'student-directory ' + (compact ? 'portal-panel compact' : '')} aria-label="Alunos vinculados" aria-busy={busy}>
    {compact && <><h2>Lista de alunos</h2><button className="btn tonal" onClick={onCreate}><Icon name="plus" /> Cadastrar aluno</button></>}
    <form className="directory-filters" onSubmit={event => { event.preventDefault(); onFilter({ ...filters, query: search.trim() }); }}>
      <label className="portal-search directory-search"><Icon name="search" /><span className="visually-hidden">Buscar por nome ou objetivo</span><input type="search" placeholder={compact ? 'Buscar por nome' : 'Nome ou objetivo'} value={search} onChange={event => setSearch(event.target.value)} maxLength={120} /></label>
      <label><span className="visually-hidden">Vínculo</span><select className="portal-select" title="A API da carteira retorna vínculos ativos"><option>Vínculo: ativos</option></select></label>
      {!compact && <select className="portal-select" aria-label="Prioridade" title="Prioridades ainda dependem de integração" disabled><option>Prioridade: indisponível</option></select>}
      {!compact && <><label><span className="visually-hidden">Ordenar por nome</span><select className="portal-select" value={filters.order} onChange={event => onFilter({ ...filters, order: event.target.value })}>
        <option value="NOME_ASC">Ordenar: nome A–Z</option><option value="NOME_DESC">Ordenar: nome Z–A</option>
      </select></label><button type="button" className="btn quiet" onClick={clear}>Limpar</button></>}
    </form>
    {busy && <p className="muted" role="status">Consultando alunos…</p>}
    {!busy && !error && !items.length && <p className="portal-empty">{filters.query ? 'Nenhum aluno encontrado para essa busca.' : 'Nenhum aluno vinculado.'}</p>}
    {!compact && chosen.size > 0 && <div className="portal-callout selection-bar row between">
      <div><strong data-tone="positive">{marked} selecionado(s) nesta página</strong>{chosen.size > marked && <p className="muted small">{chosen.size - marked} fora desta página</p>}</div>
      <div className="row"><button className="btn quiet" onClick={() => onChoose(new Map())}>Limpar seleção</button><button className="btn primary" onClick={() => setReviewing(true)}><Icon name="weight" /> Preparar treino</button></div>
    </div>}
    {!!items.length && (compact ? <div className="directory-quick">
      {items.map(student => <button className="professional-student" aria-current={selected === student.id ? 'true' : undefined} key={student.id} onClick={() => open(student.id, 'overview')}><StudentName student={student} /><Icon name="next" /></button>)}
    </div> : <div className="directory-table"><table className="portal-table">
      <thead><tr><th scope="col"><input type="checkbox" aria-label="Selecionar a página" checked={marked === items.length} ref={element => { if (element) element.indeterminate = marked > 0 && marked < items.length; }} onChange={togglePage} /></th>
        <th scope="col">Aluno</th><th scope="col">Vínculo</th><th scope="col">Acompanhamento</th><th scope="col">Sessões</th><th scope="col">Último treino</th><th scope="col">Ações</th></tr></thead>
      <tbody>{items.map(student => <tr key={student.id} data-selected={chosen.has(student.id)}>
        <td className="select-cell"><input type="checkbox" aria-label={'Selecionar ' + student.nome} checked={chosen.has(student.id)} onChange={() => toggle(student)} /></td>
        <th scope="row"><StudentName student={student} /></th>
        <td className="vinculo-cell">Ativo</td><td className="detail-cell muted" title="Acompanhamento indisponível">—</td><td className="detail-cell muted" title="Sessões previstas indisponíveis">—</td><td className="detail-cell muted" title="Consulte na ficha">—</td>
        <td className="action-cell">{actions(student)}</td>
      </tr>)}</tbody>
    </table></div>)}
    {!!totalPages && <div className="directory-pagination">
      <span className="small muted">{items.length ? first + '–' + (first + items.length - 1) + ' de ' + totalElements + ' alunos' : totalElements + ' aluno(s)'}</span>
      <div className="row"><button className="btn tonal" disabled={busy || page === 0} onClick={() => onPage(page - 1)}>{compact ? 'Anterior' : 'Página anterior'}</button><button className="btn tonal" disabled={busy || page + 1 >= totalPages} onClick={() => onPage(page + 1)}>{compact ? 'Próxima' : 'Próxima página'}</button></div>
    </div>}
    {compact && <button className="btn quiet" onClick={onList}><Icon name="list" /> Ver lista completa</button>}
    {reviewing && <Modal title="Preparar treino" onClose={() => setReviewing(false)}>
      <Notice>Revisão individual</Notice><p>Confira os alunos selecionados. Cada rascunho mantém a carga e a publicação do próprio aluno.</p>
      <ul className="portal-rows">{Array.from(chosen, ([id, name]) => <li className="row between" key={id}><strong>{name}</strong><button className="btn quiet" onClick={() => open(id, 'prescription')}>Abrir rascunho <Icon name="arrow" /></button></li>)}</ul>
    </Modal>}
  </section>;
}

function StudentName({ student }) {
  const initials = student.nome.trim().split(/\s+/).slice(0, 2).map(name => name[0]).join('').toUpperCase();
  return <span className="directory-name"><Avatar small txt={initials} /><span><strong>{student.nome}</strong><small>{student.objetivo}</small></span></span>;
}
