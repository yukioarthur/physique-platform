import React, { useEffect, useState } from 'react';
import { Avatar } from '../../shared/ui/presentation.jsx';
import { Icon } from '../../shared/ui/PortalUI.jsx';
import { dashboardMonths } from '../../features/progress/model/dashboardPeriod.js';

const destinations = [
  ['dashboard', 'Painel', 'grid'],
  ['students', 'Alunos', 'users'],
  ['showcase', 'Minha Bio', 'badge'],
  ['messages', 'Mensagens', 'chat'],
  ['settings', 'Configurações', 'sliders'],
];
const studentDestinations = [
  ['students', 'Lista de alunos', 'list'],
  ['profile', 'Ficha individual', 'user'],
  ['student-dashboard', 'Painel de alunos', 'chart'],
];

export const sectionTitle = area => area.startsWith('student') || area === 'profile'
  ? 'Alunos'
  : destinations.find(([id]) => id === area)?.[1];

export function PersonalSidebar({ area, identity, collapsed, onCollapse, onNavigate, onLogout, busy }) {
  const [submenu, setSubmenu] = useState(null);
  const [account, setAccount] = useState(false);
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 780px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 780px)');
    const onChange = event => { setSubmenu(null); setNarrow(event.matches); };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  const studentsActive = sectionTitle(area) === 'Alunos';
  const expanded = submenu ?? (studentsActive && !collapsed && !narrow);
  const initials = identity.nome.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('');

  const go = destination => {
    setSubmenu(studentDestinations.some(([id]) => id === destination) ? true : null);
    setAccount(false);
    onNavigate(destination);
  };

  const toggleStudents = () => {
    setSubmenu(!expanded);
    setAccount(false);
    if (!studentsActive) onNavigate('students');
  };

  return <aside className="portal-sidebar">
    <div className="sidebar-brand">
      <button type="button" className="sidebar-wordmark" onClick={() => go('dashboard')}>PHYSIQUE</button>
      <button className="icon-btn quiet sidebar-toggle" type="button" aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'} aria-expanded={!collapsed} aria-controls="portal-navigation" onClick={() => { setSubmenu(null); setAccount(false); onCollapse(); }}><Icon name="sidebar" /></button>
    </div>
    <nav id="portal-navigation" aria-label="Navegação do personal">
      {destinations.map(([id, label, icon]) => {
        const active = id === 'students' ? studentsActive : area === id;
        return <div key={id} className="portal-nav-entry">
          <div className="portal-nav-row" data-active={active}>
            <button type="button" title={label} aria-label={label} aria-current={active && id !== 'students' ? 'page' : undefined}
              aria-expanded={id === 'students' ? expanded : undefined} aria-controls={id === 'students' ? 'student-destinations' : undefined} onClick={() => id === 'students' ? toggleStudents() : go(id)}>
              <Icon name={icon} /><span>{label}</span>
            </button>
          </div>
          {id === 'students' && <div className="portal-submenu" id="student-destinations" hidden={!expanded}>
            {studentDestinations.map(([key, name, item]) => <button type="button" key={key} aria-current={area === key ? 'page' : undefined} onClick={() => go(key)}><Icon name={item} /><span>{name}</span></button>)}
          </div>}
        </div>;
      })}
    </nav>
    <div className="portal-account">
      {account && <div className="portal-account-menu">
        <button className="btn quiet" onClick={() => go('settings')}>Meu perfil</button>
        <button className="btn quiet" disabled={busy} onClick={() => { setAccount(false); onLogout(); }}>Sair</button>
      </div>}
      <button type="button" className="account-trigger" title="Conta do personal" aria-label="Conta do personal" aria-expanded={account} onClick={() => setAccount(value => !value)}><Avatar txt={initials} small /><span><strong>{identity.nome}</strong><small>Personal</small></span><Icon name="next" size={13} /></button>
    </div>
  </aside>;
}

export function PersonalHeader({ area, theme, onTheme, onNavigate, period, interval, onPeriod, onInterval }) {
  return <header className="portal-header">
    <div className="portal-header-start">
      {area === 'dashboard' ? <>
        <div className="header-control"><select aria-label="Periodicidade" value={period} onChange={event => onPeriod(event.target.value)}>
          <option>Mensal</option><option>Semanal</option><option>Personalizado</option>
        </select></div>
        <div className="header-control interval-control"><Icon name="calendar" />
          {period === 'Personalizado' ? <><input aria-label="Início do intervalo" type="date" value={interval.start} onChange={event => onInterval({ ...interval, start: event.target.value })} /><input aria-label="Fim do intervalo" type="date" min={interval.start} value={interval.end} onChange={event => onInterval({ ...interval, end: event.target.value })} /></>
            : <select aria-label="Intervalo do painel" value={interval[period]} onChange={event => onInterval({ ...interval, [period]: event.target.value })}>
              {(period === 'Mensal' ? dashboardMonths() : ['Semana atual', 'Semana anterior'].map(value => ({ value, label: value })))
                .map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>}
        </div>
      </> : <strong className="portal-section-title">{sectionTitle(area)}</strong>}
    </div>
    <div className="portal-global">
      <button className="icon-btn header-icon" type="button" title="Mensagens" aria-label="Abrir mensagens" onClick={() => onNavigate('messages')}><Icon name="chat" /></button>
      <div className="header-theme" role="group" aria-label="Tema">
        <button className="icon-btn" aria-label="Tema escuro" aria-pressed={theme === 'dark'} onClick={() => onTheme('dark')}><Icon name="moon" /></button>
        <button className="icon-btn" aria-label="Tema claro" aria-pressed={theme === 'light'} onClick={() => onTheme('light')}><Icon name="sun" /></button>
      </div>
      <div className="header-control language-control"><Icon name="globe" /><select aria-label="Idioma" defaultValue="pt-BR"><option value="pt-BR">Português</option></select></div>
    </div>
  </header>;
}
