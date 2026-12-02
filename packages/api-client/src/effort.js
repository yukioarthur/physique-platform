const text = value => value == null ? '' : String(value).trim().replace(',', '.');
export function validPerformedEffort(row) {
  const rir = text(row.rirExecutado), rpe = text(row.rpeExecutado);
  return (!rir || /^(?:[0-9]|10)$/.test(rir)) && (!rpe || /^(?:[1-9](?:\.[05])?|10(?:\.0)?)$/.test(rpe));
}
export function performedEffortPayload(row) {
  if (!validPerformedEffort(row)) throw new Error('Informe RIR inteiro de 0 a 10 e RPE de 1 a 10 em passos de 0,5, ou deixe em branco.');
  return Object.fromEntries(['rirExecutado', 'rpeExecutado'].filter(key => text(row[key]) !== '').map(key => [key, Number(text(row[key]))]));
}
export function describePerformedEffort(row) {
  const parts = [];
  if (row.rirExecutado != null && text(row.rirExecutado) !== '') parts.push(`RIR executado: ${row.rirExecutado}`);
  if (row.rpeExecutado != null && text(row.rpeExecutado) !== '') parts.push(`RPE: ${Number(text(row.rpeExecutado)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}/10`);
  return parts.join(' · ');
}
