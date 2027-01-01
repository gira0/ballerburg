// The Cloudflare Worker in front of every request (wrangler.jsonc, run_worker_first): HTTP Basic Auth with the secret
// SITE_PASSWORD (any user name). Without the secret nothing is served.
export { RelayObject } from './relay.js';
export default { fetch: serve };

async function serve(request, env) {
  if (!env.SITE_PASSWORD) return new Response('SITE_PASSWORD is not set', { status: 503 });
  const [scheme, value] = (request.headers.get('Authorization') ?? '').split(' ');
  let password;
  if (scheme === 'Basic' && value) {
    try {
      const decoded = new TextDecoder().decode(Uint8Array.from(atob(value), (c) => c.charCodeAt(0)));
      password = decoded.slice(decoded.indexOf(':') + 1);
    } catch { /* not base64 */ }
  }
  if (password === undefined || !(await same(password, env.SITE_PASSWORD))) {
    return new Response('Login required', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="private", charset="UTF-8"' } });
  }
  const url = new URL(request.url);
  if (url.pathname === '/relay') return relay(request, url, env);
  const served = await env.ASSETS.fetch(request);
  const response = new Response(served.body, served);
  response.headers.set('X-Robots-Tag', 'noindex');
  // The game files are named by their content, so a browser may keep them; the list of them is asked for every time.
  const path = url.pathname;
  if (path.startsWith('/bundle/') && served.ok) {
    response.headers.set('Cache-Control', path.endsWith('/manifest.json') ? 'no-cache' : 'private, max-age=31536000, immutable');
    response.headers.set('Accept-Ranges', 'bytes');
    return ranged(request, response);
  }
  return response;
}

/** The network game's WebSocket. Another site's page must not open it with the browser's saved password. */
function relay(request, url, env) {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket only', { status: 426 });
  const origin = request.headers.get('Origin');
  if (origin !== null && origin !== url.origin) return new Response('Wrong origin', { status: 403 });
  return env.RELAY.getByName('relay').fetch(request);
}

/** Workers answers a Range request for a file with the whole file; some browsers need the part to play a film. */
async function ranged(request, response) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') ?? '');
  if (request.method !== 'GET' || response.status !== 200 || !match || (!match[1] && !match[2])) return response;
  const [, from, to] = match;
  if (from && to && Number(to) < Number(from)) return response;
  const data = await response.arrayBuffer();
  const size = data.byteLength;
  const start = from ? Number(from) : Math.max(size - Number(to), 0);
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  const headers = new Headers(response.headers);
  headers.delete('Content-Length');
  if (start > end) {
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  return new Response(data.slice(start, end + 1), { status: 206, headers });
}

/** Compares without leaking how many characters matched. */
async function same(a, b) {
  const hash = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([hash(a), hash(b)]);
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}
