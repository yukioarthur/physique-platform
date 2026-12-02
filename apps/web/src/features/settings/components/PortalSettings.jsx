import React, { useState } from 'react';
import { professionalPresentationCode } from '@physique/api';
import { Avatar } from '../../../shared/ui/presentation.jsx';
import { Icon, Modal, Notice } from '../../../shared/ui/PortalUI.jsx';
import { LegalBody, LegalLinks } from './LegalDocuments.jsx';

const tabs = [
  ['account', 'Meu perfil', 'user'], ['preferences', 'Preferências', 'sliders'],
  ['privacy', 'Privacidade', 'shield'], ['legal', 'Documentos legais', 'document'],
];

function ActionCard({ title, icon, children, button, onAction }) {
  return <section className="portal-panel stack"><div className="row"><Icon name={icon} /><h2>{title}</h2></div><p className="muted">{children}</p><button className="btn tonal" onClick={onAction}>{button}<Icon name="arrow" /></button></section>;
}

export default function PortalSettings({ identity, destination, onDestination, theme, onTheme, onShowcase, curriculum, onCurriculum }) {
  const [modal, setModal] = useState('');
  const [notifications, setNotifications] = useState({ messages: true, students: false });
  const [course, setCourse] = useState('');
  const active = destination === 'data-use' ? 'privacy' : destination === 'curriculum' ? 'account' : destination;
  const initials = identity.nome.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('');
  const closeModal = () => destination === 'curriculum' ? onDestination('account') : setModal('');
  const privacy = () => onDestination('privacy');
  const usage = () => onDestination('data-use');

  return <div className="stack settings-page">
    <h1 className="visually-hidden">Configurações</h1>
    <div className="portal-tabs settings-tabs" role="group" aria-label="Seções de configurações">{tabs.map(([id,label,icon]) => <button key={id} aria-pressed={active === id} onClick={() => { setModal(''); onDestination(id); }}><Icon name={icon} />{label}</button>)}</div>
    {active === 'account' && <div className="settings-layout">
      <section className="portal-panel stack settings-account"><div><h2>Meu perfil</h2><p className="muted">Dados da sua conta no Physique</p></div><div className="row"><Avatar txt={initials} /><button className="btn tonal" onClick={() => setModal('Alterar foto')}><Icon name="image" /> Alterar foto</button></div>
        <div className="settings-block stack"><label className="professional-field">Nome<input value={identity.nome} readOnly /></label><label className="professional-field">E-mail da conta<input value={identity.email} readOnly /></label><p className="muted small">Usado para acessar a conta.</p></div>
        <div className="settings-block stack"><label className="professional-field">Código de apresentação<textarea aria-label="Código de apresentação" readOnly rows={3} value={professionalPresentationCode(identity)} /></label><p className="muted small">Copie e envie ao aluno para solicitar acompanhamento no app. Contém seu nome e identificação, não é senha. Você ainda precisa aprovar a solicitação para criar o vínculo.</p></div>
        <div className="settings-block stack"><label className="professional-field">Celular da conta<input placeholder="Celular indisponível" readOnly /></label><p className="muted small">O contato público é configurado em Minha Bio.</p></div>
        <div className="row between"><Notice>Edição de conta pendente</Notice><button className="btn primary" disabled>Salvar alterações</button></div>
      </section>
      <div className="stack">
        <ActionCard title="Minha Bio" icon="badge" button="Abrir Minha Bio" onAction={onShowcase}>Edite sua apresentação, seus serviços e a prévia no app.</ActionCard>
        <ActionCard title="Currículo profissional" icon="trophy" button="Editar currículo" onAction={() => onDestination('curriculum')}>Gerencie os registros de formação, cursos e experiências da prévia.</ActionCard>
        <ActionCard title="Acesso e dados da conta" icon="shield" button="Consultar meus direitos" onAction={privacy}>Consulte as regras para acesso, correção e encerramento.</ActionCard>
      </div>
    </div>}
    {active === 'preferences' && <section className="portal-panel stack preferences-panel"><h2>Preferências</h2>
      <div className="settings-block row between"><div className="row"><Icon name="moon" /><div><strong>Tema</strong><p className="muted">Aparência do painel do personal</p></div></div><select className="portal-select" aria-label="Escolher tema" value={theme} onChange={event => onTheme(event.target.value)}><option value="dark">Escuro</option><option value="light">Claro</option></select></div>
      <div className="settings-block row between"><div className="row"><Icon name="globe" /><div><strong>Idioma</strong><p className="muted">Idioma da interface</p></div></div><select className="portal-select" aria-label="Idioma da interface"><option>Português</option></select></div>
      <div className="settings-block stack"><div className="row"><Icon name="bell" /><strong>Notificações</strong><Notice>Prévia</Notice></div>
        {[['messages', 'Novas mensagens'], ['students', 'Lembretes de alunos e treinos']].map(([key, label]) => <label className="row between switch-row" key={key}>{label}<input type="checkbox" role="switch" checked={notifications[key]} onChange={event => setNotifications({ ...notifications, [key]: event.target.checked })} /></label>)}
      </div>
    </section>}
    {['privacy', 'data-use', 'legal'].includes(destination) && <section className="portal-panel stack settings-details">
      <div className="row" role="group" aria-label="Documentos de privacidade">
        <button type="button" className="btn tonal" aria-pressed={destination === 'legal'} onClick={() => onDestination('legal')}>Termos de Uso</button>
        <button type="button" className="btn tonal" aria-pressed={destination === 'data-use'} onClick={usage}>Aviso de Privacidade</button>
        <button type="button" className="btn tonal" aria-pressed={destination === 'privacy'} onClick={privacy}>Direitos e solicitações</button>
      </div>
      <LegalBody id={destination === 'legal' ? 'termos' : destination === 'data-use' ? 'privacidade' : 'direitos'} embedded />
      <LegalLinks separate />
    </section>}
    {(modal || destination === 'curriculum') && <Modal title={modal || 'Editar currículo'} onClose={closeModal}>
      {destination === 'curriculum' ? <>
        <p className="muted">Registros locais da prévia. A publicação de currículo e o PDF privado dependem de integração.</p>
        <section className="portal-panel stack"><h3>Registros profissionais</h3>{!curriculum.length && <p className="muted">Adicione um registro para visualizar o currículo.</p>}<ul className="portal-rows">{curriculum.map((item, index) => <li className="row between" key={index}><strong>{item.title}</strong><label className="row"><input type="checkbox" checked={item.visible} onChange={event => onCurriculum(curriculum.map((entry, position) => position === index ? { ...entry, visible: event.target.checked } : entry))} />Exibir na Minha Bio</label></li>)}</ul></section>
        <form className="stack" onSubmit={event => { event.preventDefault(); if (course.trim()) { onCurriculum([...curriculum, { title: course.trim(), visible: false }]); setCourse(''); } }}><label className="professional-field">Formação, curso ou experiência<input value={course} maxLength={100} required onChange={event => setCourse(event.target.value)} /></label><button className="btn primary">Adicionar registro na prévia</button></form>
        <section className="portal-panel stack"><div className="row"><Icon name="document" /><h3>Currículo em PDF · Privado</h3></div><p className="muted">Armazenamento privado em integração.</p></section>
        <div className="row publication-actions"><button className="btn primary" onClick={closeModal}>Concluir prévia</button></div>
      </> : <><Notice>Integração pendente</Notice><p>A foto da conta depende de integração. Você pode experimentar uma foto local em Minha Bio.</p><button className="btn tonal" onClick={closeModal}>Voltar</button></>}
    </Modal>}
  </div>;
}
