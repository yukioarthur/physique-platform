import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createEvolutionReader } from '@physique/api';
import ErrorFeedback from '../../../shared/ui/Feedback.jsx';
import { TrendPlot } from './DashboardChart.jsx';
import { parseChartDate } from '../model/dashboardChart.js';
import EvolutionBreakdown from './EvolutionBreakdown.jsx';

const number = n => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const date = value => value.split('-').reverse().join('/');
const volume = w => w.treinos && !w.seriesRegistradas ? 'Sem detalhamento' : `${number(w.volumeRegistrado)} kg·rep`;
export default function Evolution({ api, studentId, onError }) {
  const [reader] = useState(() => createEvolutionReader({ load: () => api.evolution(studentId), onAuthError: onError }));
  const s = useSyncExternalStore(reader.subscribe, reader.getSnapshot), data = s.data;
  useEffect(() => { reader.resume(); reader.read(); return () => reader.dispose(); }, [reader]);
  const points = data?.semanas.map(week => {
    const start = parseChartDate(week.inicio);
    const end = parseChartDate(week.fim);
    return { id: week.inicio, label: date(week.inicio).slice(0, 5), start, end, value: week.treinos, partial: new Date(end).getUTCDay() !== 0 };
  });
  return <section className="portal-panel stack lit-panel student-evolution"><div className="row between"><h2>Evolução registrada</h2>{!s.error && <button type="button" className="btn sm" disabled={s.busy} onClick={() => reader.read()}>Atualizar evolução</button>}</div>
    <EvolutionBreakdown api={api} studentId={studentId} onError={onError}/>
    <p className="muted">Últimas 8 semanas. Volume representa repetições × carga registrada, em kg·rep.</p>
    {s.busy && <p role="status">Consultando evolução…</p>}
    {s.errorDetails && <ErrorFeedback error={s.errorDetails} onRetry={reader.read} />}
    {data && <><div className="professional-facts"><div><span className="eyebrow">Treinos finalizados</span><strong>{number(data.totais.treinos)}</strong></div><div><span className="eyebrow">Dias com treino</span><strong>{number(data.totais.diasComTreino)}</strong></div><div><span className="eyebrow">Volume registrado</span><strong>{volume(data.totais)}</strong></div></div>
      {!data.totais.treinos && <p>Nenhum treino finalizado neste período.</p>}
      {!!data.totais.treinosSemDetalhamento && <p className="info">{data.totais.treinosSemDetalhamento} treino(s) sem séries detalhadas. Esses treinos contam na frequência; suas séries e cargas não foram estimadas.</p>}
      {!!data.totais.treinos && <TrendPlot points={points} unit="Treinos concluídos" format={number} formatTick={number} showTable={false} />}
      <div className="evolution-table" tabIndex={0} role="region" aria-label="Evolução semanal"><table><caption>Execuções por semana</caption><thead><tr><th scope="col">Semana</th><th scope="col">Treinos</th><th scope="col">Dias</th><th scope="col">Séries detalhadas</th><th scope="col">Volume</th></tr></thead><tbody>
        {data.semanas.map(w => <tr key={w.inicio}><th scope="row">{date(w.inicio)} a {date(w.fim)}</th><td>{number(w.treinos)}</td><td>{number(w.diasComTreino)}</td><td>{number(w.seriesRegistradas)}</td><td>{volume(w)}</td></tr>)}
      </tbody></table></div></>}
  </section>;
}
