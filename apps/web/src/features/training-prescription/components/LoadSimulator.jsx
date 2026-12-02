import React, { useEffect, useState } from 'react';
import { simulateLoad } from '@physique/api';

export default function LoadSimulator({ editor, plan, sessionIndex, exercise, name, disabled }) {
  const [inputs, setInputs] = useState({ reference: '', percent: '', increment: '' });
  const [series, setSeries] = useState(''), [reviewed, setReviewed] = useState(false);
  useEffect(() => { setReviewed(false); }, [plan]);
  const result = simulateLoad(inputs);
  const change = (key, value) => { setInputs(old => ({ ...old, [key]: value })); setReviewed(false); };
  return <details className="training-session-details"><summary>Simular carga por 1RM</summary><div className="stack">
    <p className="small muted">{name}: informe uma referência revisada do mesmo exercício e equipamento. Você escolhe o percentual; a simulação não define a intensidade do treino.</p>
    {[
      ['reference', '1RM de referência (kg)', 2000], ['percent', 'Percentual escolhido pelo personal (%)', 100], ['increment', 'Incremento da carga total (kg)', 2000],
    ].map(([key, label, max]) => <label key={key} className="professional-field">{label}<input type="number" min="0.001" max={max} step="0.001"
      disabled={disabled} value={inputs[key]} onChange={event => change(key, event.target.value)} /></label>)}
    <p className="small muted">Use a mesma unidade da carga registrada, sem somar peso corporal ou converter equipamentos. Incremento total: se cada lado aumenta 1,25 kg, informe 2,5 kg.</p>
    {result ? <p role="status">{result.referenceKg.toLocaleString('pt-BR')} kg × {result.percent.toLocaleString('pt-BR')}% = {result.rawKg.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} kg.
      {' '}Arredondado para baixo: <strong>{result.kg.toLocaleString('pt-BR')} kg</strong>.</p> : <p className="small muted">Preencha valores positivos (até três casas decimais). O incremento deve permitir uma carga maior que zero.</p>}
    <label className="professional-field">Aplicar à série<select aria-label="Aplicar à série" disabled={disabled} value={series} onChange={event => { setSeries(event.target.value); setReviewed(false); }}>
      <option value="">Selecionar série</option>{exercise.series.map((_, index) => <option key={index} value={index}>Série {index + 1}</option>)}
    </select></label>
    <label className="row"><input type="checkbox" checked={reviewed} disabled={disabled || !result || series === ''}
      onChange={event => setReviewed(event.target.checked)} />Conferi a referência, o equipamento e a adequação desta carga ao aluno.</label>
    <button type="button" className="btn tonal" disabled={disabled || !result || !reviewed || series === ''} onClick={() => {
      editor.applyLoadSimulation({ expectedPlan: plan, sessionIndex, exerciseId: exercise.exercicioId, seriesIndex: Number(series), reviewed, ...inputs });
      setReviewed(false);
    }}>Usar carga na série escolhida</button>
  </div></details>;
}
