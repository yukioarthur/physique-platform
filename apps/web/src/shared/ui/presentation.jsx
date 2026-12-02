import React from 'react';

export const Avatar = ({ txt, small }) => <span aria-hidden="true" className={'avatar' + (small ? ' av-s' : '')}>{txt}</span>;
export const Pill = ({ tone = 'out', children, style }) => <span className={'pill ' + tone} style={style}>{children}</span>;

export function AssessmentSummary({ assessment: a }) {
  const availability = [a.diasSemana != null && `${a.diasSemana} dias/semana`, a.duracaoMinutos != null && `${a.duracaoMinutos} minutos`, a.localTreino].filter(Boolean).join(' · ');
  const rows = [
    ['Objetivo', a.objetivoRevisado], ['Experiência', a.experiencia],
    ['Disponibilidade', availability], ['Lesões e restrições relatadas', a.restricoes],
    ['Metodologia', a.metodologia?.nome], ['Observações', a.observacoes],
  ];
  return <section className="card stack"><h3>Anamnese registrada</h3><dl className="assessment-summary">
    {rows.map(([label, value]) => <div key={label}><dt className="kv">{label}</dt><dd>{value || 'Não informado'}</dd></div>)}
  </dl></section>;
}
