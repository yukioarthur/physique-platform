import React from 'react';
import legal from '../../../../../../packages/legal/documents.json';

export const legalDocument = id => Object.hasOwn(legal.documents, id) ? legal.documents[id] : null;

function documentUrl(id) { return `?documento=${id}`; }

export function LegalLinks({ current, separate = false }) {
  return <nav className="row legal-links" aria-label="Documentos e privacidade">
    {Object.entries(legal.documents).map(([id, doc]) =>
      <a key={id} href={documentUrl(id)} aria-current={current === id ? 'page' : undefined}
        target={separate ? '_blank' : undefined} rel={separate ? 'noopener noreferrer' : undefined}>{doc.title}{separate && <span className="visually-hidden"> (abre em nova aba)</span>}</a>)}
  </nav>;
}

export function LegalBody({ id, embedded = false }) {
  const doc = legalDocument(id);
  const Title = embedded ? 'h2' : 'h1';
  const Heading = embedded ? 'h3' : 'h2';
  return <article className="stack legal-document">
    <header className="stack">
      <p className="eyebrow">{legal.status} · {legal.version} · {legal.reviewedOn}</p>
      <Title>{doc.title}</Title>
      <p>{doc.summary}</p>
    </header>
    {id === 'direitos' && <p className="info">{legal.contactStatus}</p>}
    {doc.sections.map(section => <section className="stack" key={section.title}>
      <Heading>{section.title}</Heading>
      {section.paragraphs?.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
      {section.items && <ul>{section.items.map(item => <li key={item}>{item}</li>)}</ul>}
    </section>)}
    {id !== 'termos' && <div className="row legal-links">
      <a href={legal.references.law}>Consultar a LGPD</a>
      {id === 'direitos' && <a href={legal.references.anpd}>Orientações da ANPD sobre pedidos e denúncias</a>}
      {id === 'privacidade' && <a href={legal.references.youtube}>Privacidade do Google e YouTube</a>}
    </div>}
  </article>;
}

export default function LegalPage({ id }) {
  return <main id="main-content" className="professional-shell legal-page">
    <a className="btn quiet" href="?">Voltar ao Physique</a>
    <section className="card stack">
      <LegalLinks current={id} />
      <LegalBody id={id} />
    </section>
  </main>;
}
