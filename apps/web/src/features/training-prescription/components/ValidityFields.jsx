import React from 'react';
import { Icon } from '../../../shared/ui/PortalUI.jsx';

const date = value => value?.split('-').reverse().join('/');
export function ValiditySummary({ value, label = 'Vigência' }) {
  return <p className="small training-validity-summary"><Icon name="calendar" size={16} /><span><strong>{label}: </strong>{value?.inicio && value?.fim
    ? `${date(value.inicio)} a ${date(value.fim)} · aviso ${value.avisoDias ?? 7} dias antes`
    : 'Sem datas definidas'}</span></p>;
}
export default function ValidityFields({ value, onChange, issue }) {
  const enabled = value && (value.inicio != null || value.fim != null || value.avisoDias != null);
  const change = (key, next) => onChange({ ...value, [key]: next });
  return <section className="stack training-validity" aria-label="Vigência do treino">
    <div className="row"><Icon name="calendar" /><h3>Vigência e revisão</h3></div>
    <label className="row"><input type="checkbox" checked={!!enabled} onChange={event => onChange(event.target.checked
      ? { inicio: null, fim: null, avisoDias: 7 } : { inicio: null, fim: null, avisoDias: null })} /> Definir período e aviso</label>
    {enabled ? <>
      <div className="training-validity-dates">
        <label className="professional-field">Início da vigência<input type="date" min="1000-01-01" max="9999-12-31" value={value.inicio || ''} onChange={event => change('inicio', event.target.value || null)} /></label>
        <label className="professional-field">Término da vigência<input type="date" min={value.inicio || '1000-01-01'} max="9999-12-31" value={value.fim || ''} onChange={event => change('fim', event.target.value || null)} /></label>
      </div>
      <label className="professional-field">Avisar com antecedência (dias)<input type="number" min="0" max="30" step="1" value={value.avisoDias ?? 7} onChange={event => change('avisoDias', event.target.value === '' ? null : Number(event.target.value))} /></label>
      {issue && <p className="field-feedback" role="status">{issue}</p>}
      <p className="small muted">O término inclui o dia escolhido. A publicação disponibiliza o treino agora; as datas orientam sua revisão e não bloqueiam o aluno.</p>
    </> : <p className="small muted">Sem datas, o treino não recebe alertas de vencimento. Alterações entram no acompanhamento após publicar.</p>}
  </section>;
}
