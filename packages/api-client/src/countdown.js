const kinds = ['rest', 'prepare', 'isometry'];
const integer = n => Number.isSafeInteger(n) && n >= 0;

// Local aid only: elapsed time never confirms a set or becomes an HTTP field.
export function countdownState(timer, at = Date.now()) {
  if (timer == null) return null;
  if (!kinds.includes(timer.kind) || !integer(timer.setIndex) || !integer(timer.durationSeconds) ||
      timer.durationSeconds < 1 || timer.durationSeconds > 3600 || !integer(timer.remainingMs) ||
      timer.remainingMs > timer.durationSeconds * 1000 || !['running', 'paused'].includes(timer.phase) || !integer(at) ||
      (timer.phase === 'running' && (!integer(timer.startedAt) || !integer(timer.endsAt) || timer.endsAt !== timer.startedAt + timer.remainingMs)))
    return { status: 'invalid', seconds: 0 };
  if (timer.phase === 'paused') return { status: 'paused', remainingMs: timer.remainingMs, seconds: Math.ceil(timer.remainingMs / 1000) };
  if (at < timer.startedAt) return { status: 'clock-changed', remainingMs: timer.remainingMs, seconds: Math.ceil(timer.remainingMs / 1000) };
  const remainingMs = Math.max(0, timer.endsAt - at);
  return { status: remainingMs ? 'running' : 'complete', remainingMs, seconds: Math.ceil(remainingMs / 1000) };
}

export function startCountdown({ kind, setIndex, seconds }, at) {
  if (!kinds.includes(kind) || !integer(setIndex) || !Number.isInteger(seconds) || seconds < 1 || seconds > 3600 || !integer(at))
    throw new Error('Escolha o tipo e um tempo inteiro entre 1 e 3600 segundos.');
  return { kind, setIndex, durationSeconds: seconds, remainingMs: seconds * 1000, phase: 'running', startedAt: at, endsAt: at + seconds * 1000 };
}

export function changeCountdown(timer, action, at) {
  const current = countdownState(timer, at);
  if (!current || current.status === 'invalid') throw new Error('Reinicie o temporizador. Suas séries foram preservadas.');
  if (action === 'pause' && ['running', 'clock-changed'].includes(current.status))
    return { ...timer, phase: 'paused', remainingMs: current.remainingMs, startedAt: null, endsAt: null };
  if (action === 'resume' && current.status === 'paused' && current.remainingMs > 0)
    return { ...timer, phase: 'running', startedAt: at, endsAt: at + current.remainingMs };
  return timer;
}
