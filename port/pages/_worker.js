// The Cloudflare Pages worker (advanced mode) in front of every request: HTTP Basic Auth with the secret SITE_PASSWORD
// (any user name). Without the secret nothing is served. It lies in the upload folder, so that no way of uploading can
// leave it out.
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
  const served = await env.ASSETS.fetch(request);
  const response = new Response(served.body, served);
  response.headers.set('X-Robots-Tag', 'noindex');
  // The game files are named by their content, so a browser may keep them; the list of them is asked for every time.
  const path = new URL(request.url).pathname;
  if (path.startsWith('/bundle/') && served.ok) {
    response.headers.set('Cache-Control', path.endsWith('/manifest.json') ? 'no-cache' : 'private, max-age=31536000, immutable');
  }
  return response;
}

/** Compares without leaking how many characters matched. */
async function same(a, b) {
  const hash = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([hash(a), hash(b)]);
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}
