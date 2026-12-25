// POST /api/activate  { code, device }
// بيتحقق من الكود في KV ويربطه بالجهاز. الرد هو اللي بيفتح الصفحات.

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let payload;
  try {
    payload = await request.json();
  } catch (e) {
    return json({ ok: false, reason: 'bad_request' }, 400);
  }

  const code = String(payload.code || '').trim().toUpperCase();
  const device = String(payload.device || '').trim().slice(0, 64);
  if (!/^KH-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code) || device.length < 8) {
    return json({ ok: false, reason: 'bad_request' }, 400);
  }

  const kv = env.ACTIVATION_KV;
  if (!kv) return json({ ok: false, reason: 'not_configured' }, 500);

  const key = 'code:' + code;
  const raw = await kv.get(key);
  if (!raw) return json({ ok: false, reason: 'unknown' }, 404);

  let rec;
  try { rec = JSON.parse(raw); } catch (e) { return json({ ok: false, reason: 'unknown' }, 404); }

  const now = Date.now();
  if (rec.revoked) return json({ ok: false, reason: 'revoked' }, 403);
  if (rec.expires && now > Date.parse(rec.expires)) return json({ ok: false, reason: 'expired' }, 403);

  rec.devices = Array.isArray(rec.devices) ? rec.devices : [];
  if (rec.devices.indexOf(device) === -1) {
    const max = Number(rec.maxDevices || 2);
    if (rec.devices.length >= max) return json({ ok: false, reason: 'device_limit' }, 403);
    rec.devices.push(device);
  }
  rec.lastUse = new Date().toISOString();
  await kv.put(key, JSON.stringify(rec));

  return json({
    ok: true,
    plan: rec.plan || 'month',
    expires: rec.expires || null,
    devices: rec.devices.length,
    maxDevices: Number(rec.maxDevices || 2)
  });
}

export async function onRequestGet() {
  return json({ ok: false, reason: 'method' }, 405);
}
