import React, { useEffect, useRef, useState } from 'react';
import { Avatar } from '../../../shared/ui/presentation.jsx';
import { Icon, Modal, Notice } from '../../../shared/ui/PortalUI.jsx';

const conversations = [
  ['Marina Lopes', 'Tudo certo para amanhã!', '09:22', 'Em dia', 'positive', 2],
  ['Camila Nunes', 'Obrigada pelo ajuste.', 'Ontem', 'Em dia', 'positive', 0],
  ['Rafael Costa', 'Posso mudar o horário?', 'Ontem', 'Pagamento em atraso', 'negative', 1],
  ['Beatriz Lima', 'Vou revisar o treino.', 'Qua.', 'Treino a vencer', 'warning', 0],
  ['Igor Nunes', 'Recebi o plano, valeu!', 'Qua.', 'Acesso expirado', 'negative', 0],
  ['Luiza Martins', 'Consigo treinar mais cedo.', 'Ter.', 'Em dia', 'positive', 0],
  ['Bruno Alves', 'Combinado, professor.', 'Ter.', 'Em dia', 'positive', 0],
  ['Letícia Rocha', 'Anotei sua orientação.', 'Seg.', 'Em dia', 'positive', 0],
  ['Diego Santos', 'Confirmo o horário.', 'Seg.', 'Treino a vencer', 'warning', 0],
  ['Rafaela Silva', 'Já fiz a primeira sessão.', 'Seg.', 'Em dia', 'positive', 0],
];
const marinaThread = [
  { text: 'Professor, posso manter o treino de amanhã?', time: '09:10' },
  { text: 'Sim. Vamos manter o plano da semana.', time: '09:18', own: true },
  { text: 'Tudo certo para amanhã!', time: '09:22' },
  { text: 'Resumo de treino', time: '09:26', own: true, attachment: 'Documento do Physique' },
];
const attachments = ['Documento do Physique', 'Link do Google Drive', 'PDF', 'Imagem'];

export default function MessageCenter({ target }) {
  const [selected, choose] = useState(conversations[0][0]);
  const [query, setQuery] = useState('');
  const [unread, setUnread] = useState(false);
  const [visibleCount, setVisibleCount] = useState(9);
  const [drafts, setDrafts] = useState({});
  const [updates, setUpdates] = useState({});
  const [attachment, setAttachment] = useState('');
  const [attachmentData, setAttachmentData] = useState('');
  const [failure, setFailure] = useState('');
  const [modal, setModal] = useState(null);
  const [unreadNames, setUnreadNames] = useState(() => conversations.filter(item => item[5]).map(item => item[0]));
  const [proposalThreads, setProposalThreads] = useState([]);
  const threadHeading = useRef(null);
  useEffect(() => {
    if (!target) return;
    const { name } = target;
    if (!conversations.some(item => item[0] === name)) {
      setProposalThreads(current => current.some(item => item[0] === name)
        ? current : [[name, 'Proposta de aluno', '', 'Sem pendências registradas na prévia', undefined, 0], ...current]);
    }
    choose(name);
    setUnreadNames(names => names.filter(item => item !== name));
    setUnread(false);
    setQuery('');
    const focus = requestAnimationFrame(() => threadHeading.current?.focus());
    return () => cancelAnimationFrame(focus);
  }, [target]);
  const all = [...proposalThreads, ...conversations];
  const filtered = all.filter(([name]) => name.toLowerCase().includes(query.trim().toLowerCase()) && (!unread || unreadNames.includes(name)));
  const [, last, time, priority, tone] = all.find(item => item[0] === selected) ?? [];
  const thread = selected === conversations[0][0] ? marinaThread : time ? [{ text: last, time }] : [];
  const messages = [...thread, ...(updates[selected] || [])];
  const initial = selected.split(' ').map(part => part[0]).join('');
  const chooseAttachment = kind => { setFailure(''); setAttachmentData(''); setAttachment(kind); };
  function submitAttachment(event) {
    event.preventDefault();
    if (attachment === 'Link do Google Drive') {
      const url = new URL(attachmentData);
      if (url.protocol !== 'https:' || url.hostname !== 'drive.google.com') { setFailure('Use um endereço HTTPS de drive.google.com.'); return; }
    }
    send({ text: attachmentData || 'Resumo de treino', attachment });
    chooseAttachment('');
  }
  function send(message) {
    setUpdates(current => ({ ...current, [selected]: [...(current[selected] || []), { ...message, own: true, time: 'Agora' }] }));
  }
  return <div className="messages-layout">
    <section className="portal-panel stack message-list"><div className="row between"><h1>Conversas</h1><Notice>Prévia</Notice></div>
      <label className="portal-search"><Icon name="search" /><input type="search" placeholder="Buscar conversa" aria-label="Buscar conversa" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <div className="row between"><div className="portal-tabs compact" role="group" aria-label="Filtrar conversas"><button aria-pressed={!unread} onClick={() => setUnread(false)}>Todas</button><button aria-pressed={unread} onClick={() => setUnread(true)}>Não lidas</button></div><span className="muted small">{Math.min(visibleCount, filtered.length)} carregadas</span></div>
      <div className="conversation-list">{filtered.slice(0, visibleCount).map(([name, preview, when, status, color, badge]) => <button type="button" className="conversation" data-active={name === selected} key={name} onClick={() => { choose(name); setUnreadNames(names => names.filter(item => item !== name)); }}>
        <Avatar small txt={name.split(' ').map(part => part[0]).join('')} />
        <span><strong>{name}</strong><small>{preview}</small><small data-tone={color}>{status}</small></span>
        <span><small>{when}</small>{badge > 0 && unreadNames.includes(name) && <Notice accent="negative">{badge}</Notice>}</span>
      </button>)}</div>
      {!filtered.length && <p className="muted">Nenhuma conversa neste recorte.</p>}
      {filtered.length > visibleCount && <button className="btn tonal full-width" onClick={() => setVisibleCount(count => count + 9)}>Ver mais conversas <Icon name="chevron" /></button>}
    </section>
    <section className="portal-panel message-thread">
      <header className="row between"><div><h2 tabIndex={-1} ref={threadHeading}>{selected}</h2><p className="muted small">Conversa de exemplo</p></div><div className="row">
        <button className="btn quiet" onClick={() => setModal({ title: 'Pendências de ' + selected, description: priority })}><span data-tone={tone}>Ver pendências</span></button>
        <button className="btn quiet" onClick={() => setModal({ title: 'Ficha de ' + selected, description: 'Este contato é um exemplo do protótipo.' })}><Icon name="next" /> Abrir ficha</button></div>
      </header>
      <div className="thread-history"><p className="muted small">{messages.length ? 'Hoje' : 'Nenhuma mensagem nesta conversa.'}</p>{messages.map((message, index) => <article className="message-bubble" data-own={message.own} key={index}>
        {message.attachment ? <button className="portal-line-button" onClick={() => setModal({ title: message.text, description: message.attachment === 'Link do Google Drive' ? 'O acesso exige permissão do remetente no Google Drive.' : 'Prévia de acesso a arquivo. Arquivos locais podem ficar indisponíveis após o vencimento.' })}><Icon name="document" /><span><strong>{message.text}</strong><small>{message.attachment}</small></span><Icon name="next" /></button> : <p>{message.text}</p>}
        <small>{message.time}</small>
      </article>)}</div>
      <form className="message-composer" onSubmit={event => { event.preventDefault(); if (!drafts[selected]?.trim()) return; send({ text: drafts[selected].trim() }); setDrafts({ ...drafts, [selected]: '' }); }}>
        <details className="attachment-menu"><summary className="icon-btn tonal" aria-label="Anexar arquivo"><Icon name="paperclip" /></summary><div className="portal-popover">{attachments.map(item => <button type="button" className="btn quiet" key={item} onClick={event => { event.currentTarget.closest('details').open = false; chooseAttachment(item); }}><Icon name={item === 'Imagem' ? 'image' : 'document'} />{item}</button>)}</div></details>
        <input aria-label="Escrever mensagem" placeholder="Escrever mensagem..." value={drafts[selected] || ''} onChange={event => setDrafts({ ...drafts, [selected]: event.target.value })} maxLength={1000} />
        <button className="btn primary" disabled={!drafts[selected]?.trim()}><Icon name="send" /> Enviar</button>
      </form>
      <p className="muted small">Mensagens e anexos ficam nesta prévia.</p>
    </section>
    {attachment && <Modal title={attachment} onClose={() => chooseAttachment('')}>
      <form className="stack" onSubmit={submitAttachment}>
        {attachment === 'Link do Google Drive' ? <label className="professional-field">Link com permissão de compartilhamento<input type="url" required value={attachmentData} onChange={event => { setFailure(''); setAttachmentData(event.target.value); }} /></label>
          : attachment === 'Documento do Physique' ? <p>Resumo de treino · documento de exemplo</p>
          : <label className="professional-field">Escolher {attachment === 'PDF' ? 'PDF (até 5 MB)' : 'imagem (até 2 MB)'}<input type="file" required accept={attachment === 'PDF' ? 'application/pdf' : 'image/jpeg,image/png,image/webp'} onChange={event => {
            const [file] = event.target.files;
            if (!file) { setAttachmentData(''); return; }
            const valid = attachment === 'PDF' ? file.type === 'application/pdf' : ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
            const max = (attachment === 'PDF' ? 5 : 2) * 1024 * 1024;
            setFailure(!valid ? 'Formato de arquivo indisponível.' : file.size > max ? 'Arquivo acima do limite.' : '');
            setAttachmentData(valid && file.size <= max ? file.name : '');
          }} /></label>}
        {failure && <p role="alert" data-tone="negative">{failure}</p>}
        <button className="btn primary" disabled={attachment !== 'Documento do Physique' && !attachmentData}>Anexar na prévia</button>
      </form>
    </Modal>}
    {modal && <Modal title={modal.title} onClose={() => setModal(null)}><p>{modal.description}</p><div className="row"><Avatar small txt={initial} /><span>{selected}</span></div></Modal>}
  </div>;
}
