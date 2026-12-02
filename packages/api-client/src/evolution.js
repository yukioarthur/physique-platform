export function evolutionWindow(value = 8) {
  if (!Number.isInteger(value) || value < 1 || value > 26) throw new Error('Informe de 1 a 26 semanas.');
  return value;
}
export function evolutionDetailQuery(weeks = 8, group = 'EXERCICIO', page = 0) {
  if (!['EXERCICIO','GRUPO','METODOLOGIA'].includes(group) || !Number.isInteger(page) || page < 0 || page > 100000) throw new Error('Agrupamento ou página inválidos.');
  return `semanas=${evolutionWindow(weeks)}&agruparPor=${group}&page=${page}`;
}

// Per-view reader: a response from a disposed identity/view cannot replace current data.
export function createEvolutionReader({ load, onAuthError = () => {} }) {
  let state = { busy: false, data: null, error: null, errorDetails: null }, alive = true, flight = null, generation = 0;
  const listeners = new Set();
  const emit = patch => { if (alive) { state = { ...state, ...patch }; listeners.forEach(fn => fn()); } };
  return {
    getSnapshot: () => state,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    resume() { alive = true; },
    dispose() { alive = false; generation++; flight = null; listeners.clear(); },
    read() {
      if (!alive) return Promise.resolve();
      if (flight) return flight;
      if (remainingSeconds(state.errorDetails?.retryAt)) return Promise.resolve();
      const current = generation;
      emit({ busy: true, error: null, errorDetails: null });
      flight = Promise.resolve().then(load).then(data => { if (current === generation) emit({ data }); }).catch(error => {
        if (!alive || current !== generation) return;
        emit({ error: error.message, errorDetails: error, data: [403, 404].includes(error.status) ? null : state.data });
        if (error.status === 401) onAuthError(error);
      }).finally(() => { if (current === generation) { flight = null; emit({ busy: false }); } });
      return flight;
    },
  };
}
import { remainingSeconds } from './errors.js';

