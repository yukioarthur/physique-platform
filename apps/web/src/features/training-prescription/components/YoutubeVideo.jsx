import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { videoFocus, youtubeVideo, youtubeFailure } from '@physique/api';
import legal from '../../../../../../packages/legal/documents.json';

let sdk;
function loadPlayer() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!sdk) sdk = new Promise((resolve, reject) => {
    const script = document.createElement('script'), previous = window.onYouTubeIframeAPIReady;
    const fail = () => { clearTimeout(timer); script.remove(); sdk = null; reject(new Error('Player indisponível')); };
    const timer = setTimeout(fail, 15000);
    window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); try { previous?.(); } finally { resolve(window.YT); } };
    script.src = 'https://www.youtube.com/iframe_api'; script.async = true; script.onerror = fail; document.head.appendChild(script);
  });
  return sdk;
}

export default function YoutubeVideo({ source }) {
  const video = youtubeVideo(source), key = useId(), mount = useRef(null);
  const active = useSyncExternalStore(videoFocus.subscribe, videoFocus.getSnapshot) === key;
  const [attempt, setAttempt] = useState(0), [status, setStatus] = useState('loading'), [error, setError] = useState('');
  useEffect(() => { const hide = () => { if (document.hidden) videoFocus.close(key); }; document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); videoFocus.close(key); }; }, [key]);
  useEffect(() => {
    if (!active || !video) return;
    let alive = true, player; setError(''); setStatus('loading');
    const fail = code => { if (alive) { alive = false; clearTimeout(timer); setError(youtubeFailure(code)); setStatus('error'); player?.destroy(); player = null; } };
    const timer = setTimeout(() => fail(), 15000);
    loadPlayer().then(YT => {
      if (!alive) return;
      const element = document.createElement('div'); mount.current.replaceChildren(element);
      player = new YT.Player(element, { host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%', videoId: video.videoId,
        playerVars: { autoplay: 0, playsinline: 1, origin: window.location.origin }, events: {
          onReady: () => { if (alive) { clearTimeout(timer); setStatus('ready'); } },
          onError: e => fail(e.data),
        } });
      const iframe = player.getIframe(); iframe.title = 'Vídeo do exercício no YouTube'; iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    }).catch(() => fail());
    return () => { alive = false; clearTimeout(timer); player?.destroy(); };
  }, [active, video?.videoId, attempt]);
  if (!video) return null;
  return <div className="stack">{!active && <p className="small muted">{legal.videoNotice}</p>}<div className="row"><button type="button" className="btn sm" aria-expanded={active} onClick={() => active ? videoFocus.close(key) : videoFocus.open(key)}>{active ? 'Fechar vídeo' : 'Ver vídeo do exercício'}</button><a className="btn sm" href={video.url} target="_blank" rel="noopener noreferrer">Abrir no YouTube</a></div>
    {active && <>{status === 'loading' && <p role="status">Carregando player…</p>}{error && <div role="alert" className="professional-error">{error}<button type="button" className="btn sm" onClick={() => setAttempt(n => n + 1)}>Tentar novamente</button></div>}
      <div ref={mount} style={{ width: '100%', aspectRatio: '16 / 9', minHeight: 220, display: error ? 'none' : 'block', background: '#000' }} />
      {!error && status === 'ready' && <p className="small muted">Use o controle do YouTube para reproduzir. Requer conexão com a internet.</p>}
    </>}
  </div>;
}
