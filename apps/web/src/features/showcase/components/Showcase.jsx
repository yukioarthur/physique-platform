import React, { useEffect, useRef, useState } from 'react';
import { Avatar } from '../../../shared/ui/presentation.jsx';
import { Icon, Modal, Notice } from '../../../shared/ui/PortalUI.jsx';
import defaultCover from '../../../shared/assets/alunos-personal-orientando.jpg';
import ServiceArea, { searchKey } from './ServiceArea.jsx';
import './public-profile.css';

const catalog = {
  Serviços: ['Consultoria online', 'Treino presencial', 'Treino domiciliar', 'Avaliação física'],
  Modalidades: ['Boxe', 'Muay Thai', 'Musculação', 'Handebol'],
  Focos: ['Força', 'Mobilidade', 'Condicionamento', 'Hipertrofia'],
  Públicos: ['Iniciantes', 'Atletas', 'Pessoas idosas'],
  Personalizados: [],
};
const specialties = {
  'Treino e desempenho': [['Força', 'strength'], ['Hipertrofia', 'strength'], ['Condicionamento', 'blue'], ['Corrida', 'blue']],
  'Modalidades e movimento': [['Mobilidade', 'ice'], ['Lutas', 'copper'], ['Treino adaptado', 'ice'], ['Treino funcional', 'blue']],
};
const specialtyTones = Object.fromEntries(Object.values(specialties).flat());
const accents = [
  ['Vermelho', '#AD2933'], ['Azul royal', '#3759DB'], ['Azul bebê', '#91CEF5'], ['Laranja intenso', '#EB752C'],
];
const serviceIcons = { 'Consultoria online': 'screen', 'Treino presencial': 'weight', 'Treino domiciliar': 'pin', 'Avaliação física': 'document', Boxe: 'target', 'Muay Thai': 'shield' };
const headings = [['presentation', 'Apresentação', 'image'], ['about', 'Sobre', 'user'], ['location', 'Onde atendo', 'pin'], ['services', 'Serviços', 'weight']];
const initialProfile = {
  name: 'Caio Yudi', title: 'Personal trainer', headline: 'Evolução com método e constância',
  summary: 'Treinos individuais com orientação e ajustes ao longo do ciclo.',
  biography: 'Planejo os treinos a partir da rotina de cada aluno. Acompanho a execução e ajusto os exercícios e as cargas conforme a evolução.',
  location: { state: 'SP', municipality: '3550308', city: 'São Paulo', areas: ['Vila Mariana'] },
  specialties: ['Força', 'Mobilidade', 'Lutas'],
  services: ['Consultoria online', 'Treino presencial', 'Treino domiciliar', 'Avaliação física', 'Boxe', 'Muay Thai'],
  customServices: [],
  online: true, inPerson: true, whatsapp: false, whatsappNumber: '', accent: accents[0][1],
};

function ProfileField({ label, value, onChange, limit, rows }) {
  const props = { value, 'aria-label': label, maxLength: limit, onChange: event => onChange(event.target.value) };
  return <label className="professional-field"><span className="row between">{label}{limit && <small className="muted">{value.length} / {limit}</small>}</span>{rows ? <textarea rows={rows} {...props} /> : <input {...props} />}</label>;
}

function ShowcaseTags({ values }) {
  return <ul className="row showcase-tags" aria-label="Especialidades escolhidas">
    {values.map(value => <li className="profile-specialty-tag" data-tone={specialtyTones[value]} key={value}>{value}</li>)}
  </ul>;
}

function IconAction({ icon, label, onClick }) {
  return <button type="button" className="icon-btn tonal profile-icon-action" title={label} aria-label={label} onClick={onClick}><Icon name={icon} size={18} /></button>;
}

function accentStyle(color) {
  const luminance = [0, 1, 2].map(index => {
    const channel = parseInt(color.slice(index * 2 + 1, index * 2 + 3), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }).reduce((value, channel, index) => value + channel * [0.2126, 0.7152, 0.0722][index], 0);
  return { '--profile-accent': color, '--profile-on-accent': luminance > 0.179 ? '#000000' : '#FFFFFF' };
}

function SpecialtyPicker({ values, onToggle }) {
  const [query, setQuery] = useState('');
  const filter = searchKey(query);
  const groups = Object.entries(specialties).map(([label, choices]) => [label, choices.filter(([name]) => searchKey(name).includes(filter))]);
  const full = values.length >= 4;
  return <div className="stack profile-editor-block">
    <div className="row"><h3>Especialidades</h3><span className="muted small" aria-live="polite">{values.length} de 4</span></div>
    <label className="portal-search"><Icon name="search" /><input value={query} aria-label="Buscar especialidade" placeholder="Buscar especialidade" onChange={event => setQuery(event.target.value)} /></label>
    {groups.map(([label, choices]) => choices.length ? <div className="stack profile-field-copy" role="group" aria-label={label} key={label}>
      <span className="muted small">{label}</span>
      <div className="row">{choices.map(([name, tone]) => {
        const selected = values.includes(name);
        return <button type="button" className="btn tonal profile-choice" data-tone={tone} key={name} aria-pressed={selected}
          disabled={full && !selected} onClick={() => onToggle(name)}><Icon name={selected ? 'check' : 'plus'} size={14} />{name}</button>;
      })}</div>
    </div> : null)}
    {groups.every(([, choices]) => choices.length === 0) && <p className="muted small">Nenhuma especialidade encontrada.</p>}
    {full && <p className="muted small">Remova uma especialidade para adicionar outra.</p>}
  </div>;
}

export default function Showcase({ active, curriculum, onCurriculum }) {
  const [profile, setProfile] = useState(initialProfile);
  const [section, setSection] = useState('presentation');
  const [category, setCategory] = useState('Serviços');
  const [serviceQuery, setServiceQuery] = useState('');
  const [modal, setModal] = useState('');
  const [cover, setCover] = useState(defaultCover);
  const [photo, setPhoto] = useState(null);
  const [extra, setExtra] = useState('');
  const [extraError, setExtraError] = useState('');
  const [phoneDraft, setPhoneDraft] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [localNotice, setLocalNotice] = useState('');
  const [reading, setReading] = useState(false);
  const [reviewFilter, setReviewFilter] = useState('Todas');
  const locations = useRef({});
  const preview = useRef(null);
  const accent = profile.accent;
  const serviceOptions = category === 'Personalizados' ? profile.customServices : catalog[category];
  const filteredServices = serviceOptions.filter(value => searchKey(value).includes(searchKey(serviceQuery)));
  const consulting = profile.services.includes('Consultoria online');
  const otherServices = profile.services.filter(value => value !== 'Consultoria online').slice(0, consulting ? 5 : 6);
  const publicCourses = curriculum.filter(item => item.visible);
  const name = profile.name.trim() || 'Personal';
  const initials = name.split(/\s+/).slice(0, 2).map(part => part[0]).join('');
  const update = (key, value) => setProfile(current => ({ ...current, [key]: value }));
  const toggle = (key, value) => setProfile(current => {
    const selected = current[key].includes(value);
    if (!selected && key === 'specialties' && current[key].length >= 4) return current;
    return { ...current, [key]: selected ? current[key].filter(item => item !== value) : [...current[key], value] };
  });
  const field = (key, label, limit, rows) => <ProfileField label={label} value={profile[key]} limit={limit} rows={rows} onChange={value => update(key, value)} />;
  useEffect(() => () => { if (cover !== defaultCover) URL.revokeObjectURL(cover); }, [cover]);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  function pickImage(event, apply) {
    const [file] = event.target.files;
    if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return;
    apply(URL.createObjectURL(file));
  }

  function savePhone(event) {
    event.preventDefault();
    const text = phoneDraft.trim();
    const digits = text.replace(/\D/g, '');
    const local = text.startsWith('+55') && digits.length > 11 ? digits.slice(2) : digits;
    if (text && (!/^(?:\+55\s*)?[\d ().-]+$/.test(text) || !/^[1-9][0-9]\d{8,9}$/.test(local))) {
      setPhoneError('Informe um número brasileiro com DDD, ou deixe em branco para remover.');
      return;
    }
    update('whatsappNumber', local);
    setModal('');
  }

  function saveService(event) {
    event.preventDefault();
    const name = extra.trim().replace(/\s+/g, ' ');
    if (!name) return;
    if ([...Object.values(catalog).flat(), ...profile.customServices].some(value => searchKey(value) === searchKey(name))) {
      setExtraError('Já existe uma opção com esse nome no catálogo.');
      return;
    }
    setProfile(current => ({ ...current, customServices: [...current.customServices, name], services: [...current.services, name] }));
    setCategory('Personalizados');
    setServiceQuery('');
    setExtra('');
    setModal('');
  }

  return <div className="stack showcase-page">
    <div className="row between"><div><h1>Minha Bio</h1><p className="muted">Organize o que os alunos verão sobre seu trabalho.</p></div><div className="row"><Notice>Prévia local</Notice>
      <button type="button" className="btn tonal profile-preview-jump" onClick={() => { preview.current?.scrollIntoView({ block: 'start' }); preview.current?.focus({ preventScroll: true }); }}><Icon name="phone" /> Ver prévia</button>
      <button className="btn primary" onClick={() => setLocalNotice('Alterações mantidas nesta prévia. A publicação depende de integração.')}><Icon name="check" /> Salvar alterações</button></div></div>
    {localNotice && <p role="status" className="profile-utility">{localNotice}</p>}
    <div className="showcase-layout">
      <section className="portal-panel stack showcase-form" aria-label="Editor da Minha Bio">
        <div className="portal-tabs showcase-tabbar" role="group" aria-label="Seções da Minha Bio">{headings.map(([key, label, icon]) => <button key={key} aria-pressed={key === section} onClick={() => { setSection(key); if (active) locations.current[key]?.scrollIntoView({ block: 'start' }); }}><Icon name={icon} /> {label}</button>)}</div>
        <section ref={node => { locations.current.presentation = node; }} className="stack editor-subsection">
          <h2>Capa e apresentação</h2>
          <div className="showcase-cover-edit"><img src={cover} alt="Capa do perfil" /><label className="btn tonal upload-label"><Icon name="image" /> Trocar capa<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => pickImage(event, setCover)} /></label></div>
          <div className="row">{photo ? <img className="profile-photo" src={photo} alt="" /> : <Avatar txt={initials} />}<label className="btn tonal upload-label"><Icon name="image" /> Trocar foto pública<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => pickImage(event, setPhoto)} /></label></div>
          <div className="professional-fields">{field('name', 'Nome público', 32)}{field('title', 'Título profissional', 36)}</div>
          {field('headline', 'Frase de destaque', 52)}{field('summary', 'Complemento', 100, 3)}
          <SpecialtyPicker values={profile.specialties} onToggle={value => toggle('specialties', value)} />
          <div className="stack profile-editor-block">
            <h3>Cor de destaque</h3>
            <div className="row showcase-accents" role="group" aria-label="Cores de destaque">
              {accents.map(([label, color]) => <button type="button" className="swatch" style={{ '--swatch': color }} key={color}
                aria-pressed={accent.toLowerCase() === color.toLowerCase()} aria-label={label} title={label}
                onClick={() => update('accent', color)} />)}
              <label className="icon-btn tonal profile-color-picker" title="Personalizar cor de destaque">
                <Icon name="palette" size={18} />
                <input type="color" value={accent} aria-label="Personalizar cor de destaque" onChange={event => update('accent', event.target.value)} />
              </label>
            </div>
          </div>
        </section>
        <section ref={node => { locations.current.about = node; }} className="stack editor-subsection">
          <div className="row"><h2>Sobre o profissional</h2>
            <IconAction icon="help" label="Dicas para escrever a biografia" onClick={() => setModal('Dicas para escrever a biografia')} />
          </div>
          {field('biography', 'Biografia', 700, 6)}
          <div className="profile-utility">
            <div className="row"><Icon name="document" size={19} /><h3>Currículo profissional</h3>
              <IconAction icon="edit" label="Editar currículo" onClick={onCurriculum} />
            </div>
            <p className="muted small">Escolha as formações e experiências que aparecem em Minha trajetória.</p>
          </div>
        </section>
        <section ref={node => { locations.current.location = node; }} className="stack editor-subsection">
          <h2>Onde atendo</h2><div className="portal-tabs compact" role="group" aria-label="Formas de atendimento"><button aria-pressed={profile.online} onClick={() => update('online', !profile.online)}>Online</button><button aria-pressed={profile.inPerson} onClick={() => update('inPerson', !profile.inPerson)}>Presencial</button></div>
          {profile.inPerson && <ServiceArea value={profile.location} onChange={value => update('location', value)} />}
          <div className="profile-utility profile-whatsapp">
            <div className="row" data-brand="whatsapp"><Icon name="whatsapp" size={20} /><strong>Contato pelo WhatsApp</strong></div>
            <div className="row">
              <label className="row switch-row">Exibir na prévia<input type="checkbox" role="switch" checked={profile.whatsapp} onChange={event => update('whatsapp', event.target.checked)} /></label>
              <IconAction icon="edit" label="Editar número do WhatsApp na prévia" onClick={() => {
                setPhoneDraft(profile.whatsappNumber);
                setPhoneError('');
                setModal('Número do WhatsApp na prévia');
              }} />
              {profile.whatsappNumber && <small className="muted">Final {profile.whatsappNumber.slice(-4)}</small>}
            </div>
          </div>
        </section>
        <section ref={node => { locations.current.services = node; }} className="stack editor-subsection">
          <div className="row"><h2>Serviços e modalidades</h2><IconAction icon="plus" label="Personalizar opção" onClick={() => { setExtraError(''); setModal('Personalizar opção'); }} /></div>
          <label className="portal-search"><Icon name="search" /><input placeholder="Buscar no catálogo" aria-label="Buscar serviços e modalidades" value={serviceQuery} onChange={event => setServiceQuery(event.target.value)} /></label>
          <div className="row"><div className="portal-tabs compact" role="group" aria-label="Categorias de serviços">{Object.keys(catalog).filter(key => key !== 'Personalizados' || profile.customServices.length > 0).map(key =>
            <button type="button" key={key} aria-pressed={category === key} onClick={() => { setCategory(key); setServiceQuery(''); }}>{key}</button>)}</div><small className="muted" aria-live="polite">{profile.services.length} selecionados</small></div>
          <div className="row service-grid">{filteredServices.map(value => <button type="button" key={value} className="btn tonal" aria-pressed={profile.services.includes(value)} onClick={() => toggle('services', value)}><Icon name={profile.services.includes(value) ? 'check' : 'plus'} size={14} />{value}</button>)}</div>
          {!filteredServices.length && <p className="muted small">Nenhuma opção encontrada nesta categoria.</p>}
          <div className="profile-utility"><div className="row"><Icon name="document" size={18} /><strong>Materiais por serviço</strong>
            <IconAction icon="sliders" label="Gerenciar materiais por serviço" onClick={() => setModal('Material por serviço')} />
          </div><small className="muted">PDF de até 5 MB</small></div>
        </section>
      </section>
      <section className="portal-panel stack showcase-preview" ref={preview} tabIndex={-1} aria-label="Prévia no app"><div className="row"><Icon name="phone" /><h2>Prévia no app</h2></div>
        <div className="showcase-phone" style={accentStyle(accent)}>
          <div className="profile-phone-screen stack" tabIndex={0} role="region" aria-label="Tela do celular">
            <img className="phone-cover" src={cover} alt="Capa do perfil no celular" />
            <div className="phone-person">{photo ? <img className="profile-photo" src={photo} alt="" /> : <Avatar txt={initials} />}<h2>{name}</h2><p className="muted">{profile.title}</p></div>
            <div className="stack"><h2 className="phone-headline">{profile.headline}</h2><p className="muted">{profile.summary}</p><ShowcaseTags values={profile.specialties} /></div>
            <section className="stack"><h3>Minha trajetória</h3>
              <div className="phone-metrics">{[['trophy', 'Nota média', '—'], ['users', 'Alunos atendidos', '—'], ['document', 'Cursos', publicCourses.length]].map(([icon, title, count]) => <div key={title}>
                <span className="phone-widget-icon"><Icon name={icon} size={21} /></span><strong>{count}</strong><small>{title}</small>
              </div>)}</div>
              {publicCourses.length > 0 && <ul className="portal-rows">{publicCourses.map((item, index) => <li key={index}>{item.title}</li>)}</ul>}
            </section>
            {profile.biography && <section className="stack"><h3>Sobre o profissional</h3>
              <p className="phone-biography" data-expanded={reading}>{profile.biography}</p>
              {profile.biography.length > 110 && <button className="btn quiet" aria-expanded={reading} onClick={() => setReading(!reading)}>{reading ? 'Mostrar menos' : 'Ler mais'} <Icon name="chevron" /></button>}
            </section>}
            {(profile.online || profile.inPerson) && <section className="stack"><h3>Onde atendo</h3>
              <div className="phone-location stack">
                {profile.online && <div className="row"><Icon name="screen" /> Atendimento online</div>}
                {profile.inPerson && <div className="stack">
                  <div className="row"><Icon name="pin" /> {profile.location.city ? `${profile.location.city}, ${profile.location.state}` : 'Atendimento presencial'}</div>
                  {profile.location.areas.length > 0 && <ul className="row phone-area-list" aria-label="Bairros atendidos">{profile.location.areas.map(area => <li key={area}>{area}</li>)}</ul>}
                </div>}
              </div>
            </section>}
            {profile.services.length > 0 && <section className="stack"><div className="row between"><h3>Serviços</h3><button className="btn quiet" onClick={() => setModal('Todos os serviços')}>Ver todos <Icon name="next" /></button></div>
              {consulting && <div className="phone-service-featured">
                <span className="phone-widget-icon"><Icon name="screen" size={24} /></span>
                <div><strong>Consultoria online</strong><p className="muted small">Orientação de treino a distância</p></div>
              </div>}
              {otherServices.length > 0 && <div className="phone-services">{otherServices.map(value => <div key={value}><Icon name={serviceIcons[value] || 'weight'} size={20} /><span>{value}</span></div>)}</div>}
              {consulting && <button className="btn tonal" onClick={() => setModal('Guia da consultoria')}><Icon name="document" /> Guia da consultoria <small className="pushed">PDF</small></button>}
            </section>}
            <section className="stack"><div className="row between"><h3>Avaliações</h3><button className="btn quiet" onClick={() => setModal('Avaliações')}>Ver avaliações</button></div><p className="muted">Ainda sem avaliações no Physique.</p></section>
          </div>
          <div className="row phone-contact">
            <button className="btn primary profile-cta" onClick={() => setModal('Mensagem')}><Icon name="chat" /> Mensagem</button>
            {profile.whatsapp && <button className="btn tonal" data-brand="whatsapp" onClick={() => setModal('Contato pelo WhatsApp')}><Icon name="whatsapp" /> WhatsApp</button>}
          </div>
        </div>
      </section>
    </div>
    {modal && <Modal title={modal} onClose={() => setModal('')}>
      {modal === 'Personalizar opção' ? <form className="stack" onSubmit={saveService}><label className="professional-field">Nome da opção<input required maxLength={60} value={extra} onChange={event => { setExtra(event.target.value); setExtraError(''); }} /></label>
          {extraError && <p role="alert" className="alert bad">{extraError}</p>}<button className="btn primary">Adicionar à prévia</button></form>
        : modal === 'Número do WhatsApp na prévia' ? <form className="stack" onSubmit={savePhone}>
          <label className="professional-field">Número com DDD<input type="tel" maxLength={22} value={phoneDraft} onChange={event => { setPhoneDraft(event.target.value); setPhoneError(''); }} /></label>
          <p className="muted">Use um número profissional. O número fica nesta prévia local.</p>
          {phoneError && <p role="alert" className="alert bad">{phoneError}</p>}<button className="btn primary">Salvar número na prévia</button></form>
        : modal === 'Contato pelo WhatsApp' ? <p>{profile.whatsappNumber ? 'O número profissional está configurado para a prévia. O contato será habilitado após a publicação.' : 'Adicione um número profissional no editor para preparar este contato.'}</p>
        : modal === 'Todos os serviços' ? <ul className="portal-rows">{profile.services.map(value => <li key={value}>{value}</li>)}</ul>
        : modal === 'Avaliações' ? <><select className="portal-select" aria-label="Filtrar por nota" value={reviewFilter} onChange={event => setReviewFilter(event.target.value)}>{['Todas', '5 estrelas', '4 estrelas', '3 estrelas', '2 estrelas', '1 estrela'].map(value => <option key={value}>{value}</option>)}</select><p>Ainda sem avaliações neste recorte.</p></>
        : modal === 'Dicas para escrever a biografia' ? <ul className="portal-rows"><li>Conte com quem você trabalha e que objetivos costuma acompanhar.</li>
          <li>Explique como monta os treinos, orienta os exercícios e ajusta o plano.</li>
          <li>Exemplo: “Acompanho iniciantes que querem ganhar força. Planejo os treinos a partir da rotina de cada aluno e reviso as cargas conforme os registros das sessões.”</li></ul>
        : modal === 'Guia da consultoria' ? <><div className="row between"><Notice>Documento de exemplo</Notice><button className="btn tonal" disabled>Baixar PDF</button></div><div className="sample-document stack"><span>Caio Yudi</span><h3>Guia da consultoria</h3><strong>Como funciona</strong><p>Você recebe um plano de treino ajustado aos seus objetivos e orientações para registrar cada sessão.</p><strong>Revisão de treino</strong><p>Os registros ajudam a orientar os ajustes de carga e a planejar o próximo ciclo.</p></div><p className="muted small">1 de 1</p></>
        : modal === 'Material por serviço' ? <p>Prévia do acesso a materiais. O arquivo será exibido após integração do serviço.</p>
        : <p>Este contato será habilitado após a integração com o perfil publicado.</p>}
    </Modal>}
  </div>;
}
