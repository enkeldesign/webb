// Stormbell's private server signs the exact UTF-8 request. This is a public verification key.
const PUBLIC_KEY = {"key_ops":["verify"],"ext":true,"kty":"EC","x":"D-oaKbI8vxKtDbB0Sl8z3KINdE72adiRgzHdWKwzuSs","y":"iWXcoV8U5JSaBUFBTbEf5fYkn-WSF_wmFm063H-BNjY","crv":"P-256"};
const seen = new Map();
const encoder = new TextEncoder();
const lifetime = 30000;

function result(status, reply = '') {
  return Response.json({ reply }, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function verified(request) {
  const signature = request.headers.get('X-Stormbell-Signature') || '';
  if (!/^[A-Za-z0-9+/]{86}==$/.test(signature)) return null;
  const length = Number(request.headers.get('Content-Length'));
  if (!Number.isSafeInteger(length) || length < 1 || length > 8192) return null;
  const body = await request.text();
  if (encoder.encode(body).length > 8192) return null;
  const key = await crypto.subtle.importKey('jwk', PUBLIC_KEY,
    { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const bytes = Uint8Array.from(atob(signature), ch => ch.charCodeAt(0));
  const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' },
    key, bytes, encoder.encode('stormbell/v1\n' + body));
  if (!ok) return null;

  const { time, nonce, messages } = JSON.parse(body);
  const now = Date.now();
  if (!Number.isSafeInteger(time) || Math.abs(now - time) > lifetime ||
      typeof nonce !== 'string' || nonce.length !== 36) return null;
  if (!Array.isArray(messages) || messages.length < 2 || messages.length > 6 ||
      messages.some((m, i) => typeof m?.content !== 'string' || m.content.length > (i ? 480 : 1600) ||
        m.role !== (i === 0 ? 'system' : i % 2 ? 'user' : 'assistant'))) return null;
  // Best-effort duplicate suppression in this isolate, independent of TURN's D1 data.
  for (const [id, expiry] of seen) if (expiry < now) seen.delete(id);
  if (seen.has(nonce) || seen.size >= 100) return null;
  seen.set(nonce, time + lifetime);
  return messages.map(({ role, content }) => ({ role, content }));
}

export async function stormbell(request, env) {
  if (request.method !== 'POST') return result(405);
  const messages = await verified(request).catch(() => null);
  if (!messages) return result(403);
  try {
    const output = await env.AI.run('@cf/meta/llama-3.2-3b-instruct', {
      messages, max_tokens: 110, temperature: 0.72
    });
    const text = output?.response || output?.choices?.[0]?.message?.content;
    if (typeof text === 'string' && text.trim()) return result(200, text.trim().slice(0, 460));
  } catch {
    // The game has a scripted fallback. Do not log player dialogue.
  }
  return result(503);
}
