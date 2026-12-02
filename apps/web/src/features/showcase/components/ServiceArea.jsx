import React, { useId, useState } from 'react';
import territory from '../data/territorios.json';
import { Icon } from '../../../shared/ui/PortalUI.jsx';

const saoPauloSuggestions = {
  'Zona Sul': ['Vila Mariana', 'Moema', 'Saúde', 'Ipiranga'],
  'Zona Oeste': ['Pinheiros', 'Perdizes', 'Butantã', 'Lapa'],
  'Centro': ['Sé', 'República', 'Bela Vista', 'Liberdade'],
  'Zona Norte': ['Santana', 'Tucuruvi', 'Mandaqui', 'Casa Verde'],
  'Zona Leste': ['Tatuapé', 'Penha', 'Vila Matilde', 'Itaquera'],
};

export const searchKey = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim().replace(/\s+/g, ' ');

export default function ServiceArea({ value, onChange }) {
  const id = useId();
  const municipalities = territory.municipalities[value.state] || [];
  return <div className="stack profile-service-area">
    <div className="location-fields">
      <div className="professional-field">
        <label htmlFor={`${id}-state`}>Estado</label>
        <select id={`${id}-state`} className="portal-select" value={value.state} onChange={event => onChange({
          state: event.target.value, municipality: '', city: '', areas: [],
        })}>
          <option value="">Escolha um estado</option>
          {territory.states.map(([state, name]) => <option key={state} value={state}>{name} ({state})</option>)}
        </select>
      </div>
      <div className="professional-field">
        <label htmlFor={`${id}-municipality`}>Município</label>
        <select id={`${id}-municipality`} className="portal-select" disabled={!value.state} value={value.municipality} onChange={event => {
          const municipality = event.target.value;
          const city = municipalities.find(([id]) => String(id) === municipality)?.[1] || '';
          onChange({ ...value, municipality, city, areas: [] });
        }}>
          <option value="">{value.state ? 'Escolha um município' : 'Escolha o estado primeiro'}</option>
          {municipalities.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </div>
    </div>
    {value.municipality && <Areas key={value.municipality} municipality={value.municipality} selected={value.areas}
      onChange={areas => onChange({ ...value, areas })} />}
  </div>;
}

function Areas({ municipality, selected, onChange }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const selectedKeys = new Set(selected.map(searchKey));
  const districts = territory.districts[municipality] || [];
  const matches = districts.filter(district => searchKey(district).includes(searchKey(query)));
  const suggestions = municipality === '3550308' ? Object.entries(saoPauloSuggestions) : [];
  const add = list => {
    const next = [...selected];
    for (const value of list) {
      const name = value.trim().replace(/\s+/g, ' ');
      if (!name || selectedKeys.has(searchKey(name))) continue;
      next.push(name);
      selectedKeys.add(searchKey(name));
    }
    if (next.length === selected.length) { setStatus('Essa área já está selecionada.'); return; }
    onChange(next);
    setQuery('');
    const count = next.length - selected.length;
    setStatus(count === 1 ? 'Área adicionada à prévia.' : `${count} áreas adicionadas à prévia.`);
  };
  return <div className="stack profile-areas">
    <div className="stack profile-field-copy"><h3>Bairros e regiões</h3><p className="muted small">Escolha nas sugestões ou digite um bairro para adicionar à lista.</p></div>
    {selected.length > 0 && <ul className="row profile-area-tags" aria-label="Áreas selecionadas">
      {selected.map(area => <li key={area}><button type="button" className="btn tonal" aria-label={`Remover ${area}`} onClick={() => {
        onChange(selected.filter(item => item !== area));
        setStatus('Área removida da prévia.');
      }}>{area}<Icon name="close" size={13} /></button></li>)}
    </ul>}
    <form className="profile-area-add" onSubmit={event => { event.preventDefault(); add([query]); }}>
      <label className="professional-field">Bairro ou região
        <input value={query} maxLength={60} onChange={event => { setQuery(event.target.value); setStatus(''); }} placeholder="Buscar ou digitar o nome" />
      </label>
      <button className="btn tonal" disabled={!query.trim()}><Icon name="plus" /> Adicionar bairro</button>
    </form>
    {suggestions.length > 0 && <div className="stack profile-field-copy">
      <strong>Adicionar por região</strong>
      <p className="muted small">Cada grupo inclui alguns distritos sugeridos. Você pode retirar os que não atende.</p>
      <div className="row" role="group" aria-label="Grupos de áreas sugeridas">
        {suggestions.map(([name, group]) => <button type="button" key={name} className="btn tonal"
          disabled={group.every(area => selectedKeys.has(searchKey(area)))} aria-label={`Adicionar sugestões de ${name}`}
          onClick={() => add(group)}><Icon name="plus" size={14} /> {name}</button>)}
      </div>
    </div>}
    {matches.length > 0 ? <details className="profile-districts" open={query.trim() ? true : undefined}>
      <summary>Distritos sugeridos ({matches.length})</summary>
      <div className="row" role="group" aria-label="Distritos do município">
        {matches.map(district => <button type="button" className="btn tonal" key={district}
          disabled={selectedKeys.has(searchKey(district))} onClick={() => add([district])}>
          <Icon name={selectedKeys.has(searchKey(district)) ? 'check' : 'plus'} size={14} />{district}
        </button>)}
      </div>
    </details> : query.trim() && <p className="muted small">Nenhum distrito com esse nome. Você pode adicionar o bairro digitado.</p>}
    {status && <p className="muted small" role="status">{status}</p>}
  </div>;
}
