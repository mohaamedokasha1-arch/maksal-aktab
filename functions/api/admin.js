// POST /api/admin — إدارة الأكواد. محتاج هيدر x-admin-token = ADMIN_TOKEN
// actions: create | list | revoke

const PLANS = { week: 7, month: 30, term: 120 };
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function randCode() {
  let s = '';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < 8; i++) s += ALPHABET[bytes[i] % ALPHABET.length];
  return 'KH-' + s.slice(0, 4) + '-' + s.slice(4);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const kv = env.ACTIVATION_KV;
  if (!kv) return json({ ok: false, reason: 'not_configured' }, 500);

  const token = request.headers.get('x-admin-token') || '';
  const expected = env.ADMIN_TOKEN || (await kv.get('config:admin_token')) || '';
  if (!expected || token !== expected) return json({ ok: false, reason: 'unauthorized' }, 401);

  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, reason: 'bad_request' }, 400); }
  const action = String(body.action || '');

  if (action === 'create') {
    const plan = PLANS[body.plan] ? body.plan : 'month';
    const days = PLANS[plan];
    const code = randCode();
    const now = new Date();
    const rec = {
      plan,
      days,
      created: now.toISOString(),
      expires: new Date(now.getTime() + days * 86400000).toISOString(),
      devices: [],
      maxDevices: 2,
      note: String(body.note || '').slice(0, 120),
      sold: true,
      revoked: false
    };
    await kv.put('code:' + code, JSON.stringify(rec));
    return json({ ok: true, code, record: rec });
  }

  if (action === 'list') {
    const listed = await kv.list({ prefix: 'code:', limit: 200 });
    const out = [];
    for (const k of listed.keys) {
      const raw = await kv.get(k.name);
      if (!raw) continue;
      try { out.push(Object.assign({ code: k.name.replace('code:', '') }, JSON.parse(raw))); } catch (e) {}
    }
    out.sort((a, b) => String(b.created).localeCompare(String(a.created)));
    return json({ ok: true, codes: out, count: out.length });
  }

  if (action === 'revoke') {
    const code = String(body.code || '').toUpperCase();
    const key = 'code:' + code;
    const raw = await kv.get(key);
    if (!raw) return json({ ok: false, reason: 'unknown' }, 404);
    const rec = JSON.parse(raw);
    rec.revoked = true;
    rec.revokedAt = new Date().toISOString();
    await kv.put(key, JSON.stringify(rec));
    return json({ ok: true, code });
  }

  return json({ ok: false, reason: 'bad_action' }, 400);
}

export async function onRequestGet() {
  return json({ ok: false, reason: 'method' }, 405);
}
