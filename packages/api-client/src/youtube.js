const validId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{11}$/.test(value);
export function youtubeVideo(value) {
  if (value && typeof value === 'object') return value.provedor === 'YOUTUBE' && validId(value.videoId)
    ? { provedor: 'YOUTUBE', videoId: value.videoId, url: `https://www.youtube.com/watch?v=${value.videoId}` } : null;
  if (typeof value !== 'string' || !value.trim() || value.length > 500) return null;
  try {
    const raw = value.trim(), authority = raw.match(/^https:\/\/([^/?#]+)/i)?.[1];
    if (!authority || /[:@\s]/.test(authority) || /\s/.test(raw)) return null;
    const u = new URL(raw); let id;
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
    if (['youtu.be', 'www.youtu.be'].includes(u.hostname)) id = u.pathname.slice(1);
    else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com'].includes(u.hostname)) {
      if (u.pathname === '/watch' && u.hostname !== 'www.youtube-nocookie.com') {
        const ids = u.searchParams.getAll('v'); if (ids.length !== 1) return null; id = ids[0];
      } else {
        const p = u.pathname.split('/');
        if (p.length !== 3 || !['embed', 'shorts', 'live'].includes(p[1]) || (u.hostname === 'www.youtube-nocookie.com' && p[1] !== 'embed')) return null;
        id = p[2];
      }
    }
    return validId(id) ? { provedor: 'YOUTUBE', videoId: id, url: `https://www.youtube.com/watch?v=${id}` } : null;
  } catch { return null; }
}
export function youtubeFailure(code) {
  if (Number(code) === 2) return 'A referência do vídeo é inválida. Peça ao personal para conferir o link.';
  if (Number(code) === 100) return 'O vídeo foi removido, está privado ou não está disponível.';
  if ([101, 150].includes(Number(code))) return 'O autor não permite assistir a este vídeo dentro de outros aplicativos.';
  if (Number(code) === 153) return 'O YouTube não reconheceu a identificação deste aplicativo. Você pode abrir o vídeo no YouTube.';
  return 'Não foi possível carregar o vídeo. Confira a conexão ou tente abrir no YouTube.';
}
export function createVideoFocus() {
  let active = null; const listeners = new Set();
  const emit = value => { if (value === active) return; active = value; listeners.forEach(fn => fn()); };
  return { getSnapshot: () => active, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    open: key => emit(key), close: key => { if (key === undefined || active === key) emit(null); } };
}
export const videoFocus = createVideoFocus();
export function youtubePlayerHtml(id, appId) {
  if (!validId(id) || !/^[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)+$/.test(appId || '')) throw new Error('Identificação do aplicativo indisponível.');
  const origin = `https://${appId.toLowerCase()}`;
  return { origin, html: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body,#player{margin:0;width:100%;height:100%;background:#000}</style></head><body><div id="player"></div><script>function send(v){window.ReactNativeWebView.postMessage(JSON.stringify(v))}window.onYouTubeIframeAPIReady=function(){new YT.Player('player',{host:'https://www.youtube-nocookie.com',videoId:'${id}',playerVars:{playsinline:1,autoplay:0,origin:'${origin}'},events:{onReady:function(){send({type:'ready'})},onError:function(e){send({type:'error',code:e.data})}}})};</script><script src="https://www.youtube.com/iframe_api" onerror="send({type:'error'})"></script></body></html>` };
}
