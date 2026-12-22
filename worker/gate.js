// Password gate for the demo. Cloudflare runs this before any file is served (assets.run_worker_first
// in wrangler.jsonc), so no page, script or sample data is sent until the password has been entered.
// To change the password without changing code, add a secret named DEMO_PASSWORD to this Worker.
const NAME = 'Autoprism Insurance CRM';
const DEFAULT_PASSWORD = '90101';
const COOKIE = 'demo_pass';
const HOURS = 12;
const OPEN = ['/favicon.png', '/favicon-apple-touch.png'];

const enc = (s) => new TextEncoder().encode(s);
async function passFor(password) {
  const key = await crypto.subtle.importKey('raw', enc(password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc('demo-visitor')));
  return [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// only ever send the visitor back to a path on this site
function safePath(value, origin) {
  try {
    const u = new URL(String(value || '/'), origin);
    const path = u.pathname + u.search + u.hash;
    return u.origin === origin && !path.startsWith('//') && u.pathname !== '/__unlock' ? path : '/';
  } catch {
    return '/';
  }
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function gatePage(next, error, status) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${NAME} demo</title>
<link rel="icon" type="image/png" href="/favicon.png">
<style>
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; padding: 24px; background: #F4F5FA; color: #0B1A47; font: 16px/1.45 Inter, system-ui, -apple-system, "Segoe UI", sans-serif; }
main { width: 100%; max-width: 360px; padding: 28px; background: #FFFFFF; border: 1px solid #DDE0EC; border-radius: 16px; box-shadow: 0 8px 28px rgba(11, 26, 71, 0.08); }
img { display: block; width: 44px; height: 44px; margin-bottom: 16px; }
h1 { margin: 0 0 4px; font-size: 20px; }
p { margin: 0 0 20px; color: #4A5375; font-size: 14px; }
label { display: block; margin-bottom: 6px; font-size: 14px; font-weight: 600; }
input[type=password] { width: 100%; height: 48px; padding: 0 14px; border: 1px solid #8A93B3; border-radius: 10px; font: inherit; color: inherit; }
button { width: 100%; height: 48px; margin-top: 14px; border: 0; border-radius: 10px; background: #3B4CE8; color: #FFFFFF; font: inherit; font-weight: 700; cursor: pointer; }
input:focus-visible, button:focus-visible { outline: 3px solid #3B4CE8; outline-offset: 2px; }
.err { margin: 10px 0 0; color: #B42318; font-weight: 600; }
</style>
</head>
<body>
<main>
<img src="/favicon.png" alt="">
<h1>${NAME}</h1>
<p>Enter the password to see the demo.</p>
<form method="post" action="/__unlock">
<label for="pw">Password</label>
<input id="pw" name="password" type="password" inputmode="numeric" autocomplete="current-password" required autofocus${error ? ' aria-invalid="true" aria-describedby="err"' : ''}>
<input type="hidden" name="next" id="next" value="${esc(next)}">
${error ? `<p class="err" id="err" role="alert">${error}</p>` : ''}
<button type="submit">Open demo</button>
</form>
</main>
<script>
  // keep the part after # (the login or screen asked for), which the browser does not send
  var next = document.getElementById('next');
  if (location.hash && next.value.indexOf('#') < 0) next.value += location.hash;
</script>
</body>
</html>`;
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const password = env.DEMO_PASSWORD || DEFAULT_PASSWORD;
    const pass = await passFor(password);

    if (url.pathname === '/__unlock' && request.method === 'POST') {
      let form;
      try {
        form = await request.formData();
      } catch {
        return gatePage('/', 'Enter the password again.', 400);
      }
      const next = safePath(form.get('next'), url.origin);
      if (env.TRIES) {
        const { success } = await env.TRIES.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' });
        if (!success) return gatePage(next, 'Too many tries. Wait a minute, then try again.', 429);
      }
      if (String(form.get('password') || '').trim() !== password) return gatePage(next, 'That password is not right. Try again.', 401);
      return new Response(null, { status: 303, headers: { Location: next, 'Set-Cookie': `${COOKIE}=${pass}; Path=/; Max-Age=${HOURS * 3600}; HttpOnly; Secure; SameSite=Lax`, 'Cache-Control': 'no-store' } });
    }

    const seen = (request.headers.get('Cookie') || '').split(/;\s*/).includes(`${COOKIE}=${pass}`);
    if (seen || OPEN.includes(url.pathname)) return env.ASSETS.fetch(request);

    // a page gets the password form; a script, style or data file is simply refused
    const wantsPage = (request.headers.get('Accept') || '').includes('text/html') || url.pathname === '/';
    if (!wantsPage) return new Response('Password needed', { status: 401, headers: { 'Cache-Control': 'no-store' } });
    return gatePage(safePath(url.pathname + url.search, url.origin), '', 401);
  },
};
