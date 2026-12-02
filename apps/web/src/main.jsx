import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/routes/Professional.jsx';
import LegalPage, { legalDocument } from './features/settings/components/LegalDocuments.jsx';
import './shared/styles/v1.css';

function NotFound() {
  return <main id="main-content" className="professional-shell">
    <section className="card stack">
      <span className="eyebrow">Physique · 404</span>
      <h1>Página não encontrada</h1>
      <p className="muted">Confira o endereço ou volte ao seu acompanhamento.</p>
      <div><a className="btn primary" href="/">Voltar ao início</a></div>
    </section>
  </main>;
}

const home = import.meta.env.MODE === 'single' || ['/', '/index.html'].includes(window.location.pathname);
const Admin = lazy(() => import('./features/admin/index.ts'));
const admin = ['/admin', '/admin/'].includes(window.location.pathname);
const docId = new URLSearchParams(window.location.search).get('documento');
const doc = home && legalDocument(docId);
if (doc) document.title = `${doc.title} | Physique`;
createRoot(document.getElementById('root')).render(admin ? <Suspense fallback={<p role="status">Abrindo administração…</p>}><Admin /></Suspense> : doc ? <LegalPage id={docId} /> : home ? <App /> : <NotFound />);
