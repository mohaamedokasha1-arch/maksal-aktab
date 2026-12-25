// POST /api/stats  { event: 'visit' | 'generate', device }
// عدّاد بسيط على KV: زيارات + أول صفحة اتعملت. من غير كوكيز ومن غير بيانات شخصية.
// GET /api/stats?days=14  (هيدر x-admin-token) — ملخص لصفحة الأدمن.

const DAY_TTL = 60 * 60 * 24 * 3;

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function cairoDay(offsetDays) {
  const d = new Date(Date.now() + (offsetDays || 0) * 86400000);
  const s = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(d);
  return s;
}

async function bump(kv, key, field) {
  const raw = await kv.get(key);
  let rec = {};
  try { rec = raw ? JSON.parse(raw) : {}; } catch (e) { rec = {}; }
  rec[field] = Number(rec[field] || 0) + 1;
  await kv.put(key, JSON.stringify(rec));
  return rec[field];
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const kv = env.ACTIVATION_KV;
  if (!kv) return json({ ok: false, reason: 'not_configured' }, 500);

  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, reason: 'bad_request' }, 400); }

  const event = String(body.event || '');
  const device = String(body.device || '').slice(0, 40);
  if ((event !== 'visit' && event !== 'generate') || !/^[A-Za-z0-9_-]{6,40}$/.test(device)) {
    return json({ ok: false, reason: 'bad_request' }, 400);
  }

  const day = cairoDay(0);
  const field = event === 'visit' ? 'v' : 'g';
  const seenKey = (event === 'visit' ? 'seen:' : 'gen:') + day + ':' + device;

  // كل جهاز بيتحسب مرة واحدة في اليوم
  if (await kv.get(seenKey)) return json({ ok: true, counted: false });
  await kv.put(seenKey, '1', { expirationTtl: DAY_TTL });

  const dayCount = await bump(kv, 'stats:day:' + day, field);
  await bump(kv, 'stats:total', field);

  return json({ ok: true, counted: true, day: dayCount });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const kv = env.ACTIVATION_KV;
  if (!kv) return json({ ok: false, reason: 'not_configured' }, 500);

  const token = request.headers.get('x-admin-token') || '';
  const envToken = env.ADMIN_TOKEN || '';
  const kvToken = (await kv.get('config:admin_token')) || '';
  const tokenOk = (!!envToken && token === envToken) || (!!kvToken && token === kvToken);
  if (!tokenOk) return json({ ok: false, reason: 'unauthorized' }, 401);

  const url = new URL(request.url);
  const days = Math.min(60, Math.max(1, parseInt(url.searchParams.get('days') || '14', 10) || 14));

  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = cairoDay(-i);
    const raw = await kv.get('stats:day:' + d);
    let rec = {};
    try { rec = raw ? JSON.parse(raw) : {}; } catch (e) { rec = {}; }
    out.push({ date: d, visits: Number(rec.v || 0), generates: Number(rec.g || 0) });
  }

  let total = {};
  try { const raw = await kv.get('stats:total'); total = raw ? JSON.parse(raw) : {}; } catch (e) { total = {}; }

  const sum = out.reduce((a, r) => ({ v: a.v + r.visits, g: a.g + r.generates }), { v: 0, g: 0 });
  return json({
    ok: true,
    today: out[out.length - 1],
    window: { days: days, visits: sum.v, generates: sum.g },
    total: { visits: Number(total.v || 0), generates: Number(total.g || 0) },
    days: out
  });
}
