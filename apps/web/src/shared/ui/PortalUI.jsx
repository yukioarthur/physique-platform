import React, { useEffect, useRef } from 'react';

const paths = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-4 M17 3a4 4 0 0 1 0 8',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  store: 'M3 10l2-5h14l2 5 M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0 M5 13v7h14v-7 M10 20v-5h4v5',
  chat: 'M21 11a8 8 0 0 1-8 8H8l-5 3v-6a8 8 0 0 1 7-13h3a8 8 0 0 1 8 8Z',
  sliders: 'M4 6h16M4 12h16M4 18h16M8 4v4M15 10v4M10 16v4',
  sidebar: 'M3 4h18v16H3z M9 4v16 M16 9l-3 3 3 3',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  chart: 'M3 17l5-6 4 3 8-8 M15 6h5v5',
  calendar: 'M4 5h16v16H4z M8 3v4M16 3v4M4 10h16',
  moon: 'M20 15a8 8 0 0 1-11-11 8.5 8.5 0 1 0 11 11Z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10 M12 2v2M12 20v2M2 12h2M20 12h2M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2',
  globe: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0 M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20',
  chevron: 'm6 9 6 6 6-6', next: 'm9 6 6 6-6 6', arrow: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6-6-6 6 6 6', plus: 'M12 5v14M5 12h14',
  search: 'M15 15l5 5 M16 10a6 6 0 1 0-12 0 6 6 0 0 0 12 0',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  clock: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0 M12 6v6l4 2',
  document: 'M5 3h9l5 5v13H5z M14 3v6h5 M8 13h8M8 17h8',
  badge: 'M3 5h18v14H3z M6 15c1-2 5-2 6 0 M11 10a2 2 0 1 0-4 0 2 2 0 0 0 4 0m3-1h4m-4 4h4',
  help: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0 M9 9a3 3 0 1 1 5 2c-1.2.7-2 1.5-2 3m0 3h.01',
  palette: 'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.2-3.6 1.3 1.3 0 0 1 .8-2.4h2a4 4 0 0 0 4-4c0-4-3.9-8-9-8z M7 12h.01M9 8h.01M13 7h.01M17 9h.01',
  screen: 'M4 4h16v12H4zM2 20h20',
  target: 'M20 11a8 8 0 1 1-7-7m4 7a5 5 0 1 1-5-5m0 6 8-8m-1 0h2v2',
  shield: 'm12 3 8 3v6c0 5-5 8-8 9-3-1-8-4-8-9V6z',
  check: 'm5 12 4 4L19 6', edit: 'M4 20l4-1L20 7l-3-3L5 16z M14 7l3 3',
  trophy: 'M8 4h8v7a4 4 0 1 1-8 0z M8 6H4v2a4 4 0 0 0 4 4 M16 6h4v2a4 4 0 0 1-4 4 M12 15v5M8 20h8',
  phone: 'M6 3h12v18H6z M11 17h2', pin: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
  whatsapp: 'M20 17.5A9 9 0 1 0 4 16l-1 5 5-1a9 9 0 0 0 12-2.5Z M9 7l2 3-1.5 1.2a9 9 0 0 0 3.3 3.3l1.3-1.5L17 15c-.4 1.4-1.3 2-2.6 1.7-3.5-.9-6.7-4.2-7.3-7.2C7 8.3 7.7 7.4 9 7Z',
  image: 'M3 4h18v16H3z M8 9h.01 M3 17l6-6 4 4 3-3 5 5',
  weight: 'M3 9v6m3-9v12m12-12v12m3-9v6M6 12h12',
  share: 'M7 12l9-5M7 12l9 5 M7 12a2 2 0 1 0-4 0 2 2 0 0 0 4 0 M20 6a2 2 0 1 0-4 0 2 2 0 0 0 4 0 M20 18a2 2 0 1 0-4 0 2 2 0 0 0 4 0',
  paperclip: 'm20 11-8 8a5 5 0 0 1-7-7l8-8a3 3 0 1 1 4 4l-8 8a1 1 0 0 1-2-2l7-7',
  send: 'm3 4 18 8-18 8 4-8z M7 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  bank: 'M3 7h18v12H3z M3 10h18M7 15h4',
  bell: 'M5 17h14l-2-3v-4a5 5 0 0 0-10 0v4z M10 20h4',
  circleCheck: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0 M7 12l3 3 7-7',
  circleAlert: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0 M12 7v5m0 4h.01',
  triangleAlert: 'M10.3 4.5 2.5 18a1.4 1.4 0 0 0 1.2 2h16.6a1.4 1.4 0 0 0 1.2-2L13.7 4.5a2 2 0 0 0-3.4 0ZM12 9v4m0 3h.01',
  circleClose: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0 M9 9l6 6m0-6-6 6',
  cashIn: 'M3 5h18v14H3z M12 8v7m-3-3 3 3 3-3',
  trendUp: 'm3 17 6-6 4 4 7-8m-5 0h5v5',
  trendDown: 'm3 7 6 6 4-4 7 8m-5 0h5v-5',
  minus: 'M5 12h14',
};

export function Icon({ name, size = 16 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

export function Modal({ title, children, onClose, className = '' }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} className={`portal-modal ${className}`} aria-label={title} onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="row between"><h2>{title}</h2><button className="icon-btn quiet" type="button" onClick={onClose} aria-label="Fechar"><Icon name="close" /></button></div>
    {children}
  </dialog>;
}

export function Notice({ children = 'Integração pendente', accent = 'neutral' }) {
  return <span className="portal-tag" data-accent={accent}>{children}</span>;
}
