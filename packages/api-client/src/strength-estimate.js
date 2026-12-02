// Brzycki approximation tabulated by Mayhew et al. (2008).
// Arithmetic aids only: never an automatic prescription or a measured maximum.
export function estimateOneRepMax(row) {
  if (!row || row.rirExecutado !== 0 || !Number.isInteger(row.repeticoes) || row.repeticoes < 1 || row.repeticoes > 10 ||
      typeof row.peso !== 'number' || !Number.isFinite(row.peso) || row.peso <= 0 || row.peso > 2000) return null;
  return row.peso / (1.0278 - 0.0278 * row.repeticoes);
}

function units(value) {
  if (!['string', 'number'].includes(typeof value)) return null;
  const text = String(value).trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,3})?$/.test(text)) return null;
  const n = Math.round(Number(text) * 1000);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function simulateLoad({ reference, percent, increment } = {}) {
  const r = units(reference), p = units(percent), i = units(increment);
  if (r === null || p === null || i === null || r > 2000000 || p > 100000 || i > 2000000) return null;
  const numerator = r * p, denominator = 100000 * i;
  const kg = Math.floor(numerator / denominator) * i / 1000;
  if (!kg) return null;
  return { kg, rawKg: numerator / 100000000, referenceKg: r / 1000, percent: p / 1000, incrementKg: i / 1000 };
}
