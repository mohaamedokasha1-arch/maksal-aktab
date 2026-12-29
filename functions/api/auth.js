// /api/auth — حسابات المستخدمين على KV (من غير أي خدمة مدفوعة)
// POST { action: signup | login | logout | redeem | page | read | readall, ... }
// GET  ?action=me | ?action=notifications

const SESSION_COOKIE = 'mk_session';
const SESSION_DAYS = 30;
const ITER = 100000;
const FREE_DEFAULT = 2;

const DAILY_LIMIT = 70;

// تاريخ اليوم بتوقيت مصر (بيتصفّر مع نص الليل)
function cairoDate(ts) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date(ts || Date.now()));
  } catch (e) {
    return new Date((ts || Date.now()) + 2 * 3600000).toISOString().slice(0, 10);
  }
}

function json(body, status, extra) {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  };
  if (extra && extra.cookie) headers['set-cookie'] = extra.cookie;
  return new Response(JSON.stringify(body), { status: status || 200, headers });
}

function hex(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0');
  return s;
}

function unhex(h) {
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
  return out;
}

function randHex(n) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return hex(b);
}

async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: unhex(saltHex), iterations: ITER, hash: 'SHA-256' },
    key, 256
  );
  return hex(new Uint8Array(bits));
}

function cookieValue(request, name) {
  const raw = request.headers.get('cookie') || '';
  const parts = raw.split(';');
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i].trim();
    if (p.indexOf(name + '=') === 0) return p.slice(name.length + 1);
  }
  return '';
}

function sessionCookie(token, maxAge) {
  return SESSION_COOKIE + '=' + token + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + maxAge;
}

function normEmail(v) {
  return String(v || '').trim().toLowerCase();
}

function validEmail(e) {
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e) && e.length <= 120;
}

function publicUser(u) {
  const now = Date.now();
  const plan = u.plan || null;
  const active = !!(plan && plan.expires && Date.parse(plan.expires) > now);
  return {
    loggedIn: true,
    email: u.email,
    name: u.name || '',
    pagesUsed: Number(u.pagesUsed || 0),
    dayPages: u.dayKey === cairoDate(now) ? Number(u.dayPages || 0) : 0,
    dailyLimit: DAILY_LIMIT,
    active,
    plan: plan ? { code: plan.code, plan: plan.plan, days: plan.days, expires: plan.expires, activatedAt: plan.activatedAt } : null,
    daysLeft: active ? Math.max(1, Math.ceil((Date.parse(plan.expires) - now) / 86400000)) : 0
  };
}

async function getUser(kv, email) {
  const raw = await kv.get('user:' + email);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}

async function putUser(kv, user) {
  await kv.put('user:' + user.email, JSON.stringify(user));
}

async function currentUser(request, env) {
  const kv = env.ACTIVATION_KV;
  if (!kv) return null;
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token) return null;
  const raw = await kv.get('sess:' + token);
  if (!raw) return null;
  let s;
  try { s = JSON.parse(raw); } catch (e) { return null; }
  if (!s || !s.email) return null;
  const user = await getUser(kv, s.email);
  return user;
}

async function siteConfig(kv) {
  const raw = await kv.get('config:site');
  let cfg = {};
  try { cfg = raw ? JSON.parse(raw) : {}; } catch (e) { cfg = {}; }
  return cfg;
}

async function notificationsFor(kv, email) {
  let mine = [];
  let bc = [];
  try { mine = JSON.parse((await kv.get('notif:' + email)) || '[]'); } catch (e) { mine = []; }
  try { bc = JSON.parse((await kv.get('notif:broadcast')) || '[]'); } catch (e) { bc = []; }
  let readIds = [];
  try { readIds = JSON.parse((await kv.get('notifread:' + email)) || '[]'); } catch (e) { readIds = []; }
  const all = mine.concat(bc.filter(function (n) { return readIds.indexOf(n.id) === -1; }));
  all.sort(function (a, b) { return String(b.ts).localeCompare(String(a.ts)); });
  return all.slice(0, 40);
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const kv = env.ACTIVATION_KV;
  if (!kv) return json({ ok: false, reason: 'not_configured' }, 500);
  const url = new URL(request.url);
  const action = url.searchParams.get('action') || 'me';
  const user = await currentUser(request, env);

  if (action === 'me') {
    if (!user) return json({ ok: true, loggedIn: false, freeLimit: FREE_DEFAULT });
    const cfg = await siteConfig(kv);
    const out = publicUser(user);
    out.freeLimit = Number(cfg.freeLimit || FREE_DEFAULT);
    const notifs = await notificationsFor(kv, user.email);
    out.unread = notifs.filter(function (n) { return !n.read; }).length;
    return json(Object.assign({ ok: true }, out));
  }

  if (action === 'notifications') {
    if (!user) return json({ ok: false, reason: 'unauthorized' }, 401);
    const list = await notificationsFor(kv, user.email);
    return json({ ok: true, items: list });
  }

  return json({ ok: false, reason: 'bad_action' }, 400);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const kv = env.ACTIVATION_KV;
  if (!kv) return json({ ok: false, reason: 'not_configured' }, 500);

  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, reason: 'bad_request' }, 400); }
  const action = String(body.action || '');

  if (action === 'signup') {
    const email = normEmail(body.email);
    const password = String(body.password || '');
    const name = String(body.name || '').trim().slice(0, 60);
    if (!validEmail(email)) return json({ ok: false, reason: 'email' }, 400);
    if (password.length < 8) return json({ ok: false, reason: 'password' }, 400);
    if (await getUser(kv, email)) return json({ ok: false, reason: 'exists' }, 409);

    const salt = randHex(16);
    const user = {
      email,
      name,
      salt,
      hash: await hashPassword(password, salt),
      created: new Date().toISOString(),
      pagesUsed: 0,
      plan: null
    };
    await putUser(kv, user);
    const token = randHex(24);
    await kv.put('sess:' + token, JSON.stringify({ email, created: new Date().toISOString() }), { expirationTtl: SESSION_DAYS * 86400 });
    return json({ ok: true, user: publicUser(user) }, 200, { cookie: sessionCookie(token, SESSION_DAYS * 86400) });
  }

  if (action === 'login') {
    const email = normEmail(body.email);
    const password = String(body.password || '');
    if (!validEmail(email) || !password) return json({ ok: false, reason: 'credentials' }, 400);
    const user = await getUser(kv, email);
    if (!user) return json({ ok: false, reason: 'credentials' }, 401);
    const hash = await hashPassword(password, user.salt);
    if (hash !== user.hash) return json({ ok: false, reason: 'credentials' }, 401);
    const token = randHex(24);
    await kv.put('sess:' + token, JSON.stringify({ email, created: new Date().toISOString() }), { expirationTtl: SESSION_DAYS * 86400 });
    return json({ ok: true, user: publicUser(user) }, 200, { cookie: sessionCookie(token, SESSION_DAYS * 86400) });
  }

  if (action === 'logout') {
    const token = cookieValue(request, SESSION_COOKIE);
    if (token) await kv.delete('sess:' + token);
    return json({ ok: true }, 200, { cookie: sessionCookie('', 0) });
  }

  const user = await currentUser(request, env);

  if (action === 'order') {
    if (!user) return json({ ok: false, reason: 'unauthorized' }, 401);
    const planIn = String(body.plan || '');
    const plan = ['week', 'month', 'three', 'term'].indexOf(planIn) >= 0 ? planIn : 'month';
    const ref = String(body.ref || '').trim().slice(0, 60);
    const phone = String(body.phone || '').replace(/[^0-9+]/g, '').slice(0, 20);
    if (ref.length < 4) return json({ ok: false, reason: 'ref' }, 400);
    if (phone.length < 8) return json({ ok: false, reason: 'phone' }, 400);
    const openId = await kv.get('orderopen:' + user.email);
    if (openId) {
      let prev = null;
      try { prev = JSON.parse((await kv.get('order:' + openId)) || 'null'); } catch (e) { prev = null; }
      if (prev && prev.status === 'pending') return json({ ok: true, id: prev.id, duplicate: true });
    }
    const id = randHex(6).toUpperCase();
    const rec = { id: id, email: user.email, plan: plan, ref: ref, phone: phone, status: 'pending', createdAt: new Date().toISOString(), code: null };
    await kv.put('order:' + id, JSON.stringify(rec));
    await kv.put('orderopen:' + user.email, id);
    return json({ ok: true, id: id });
  }

  if (action === 'redeem') {
    if (!user) return json({ ok: false, reason: 'unauthorized' }, 401);
    const code = String(body.code || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9-]{6,24}$/.test(code)) return json({ ok: false, reason: 'format' }, 400);
    const raw = await kv.get('code:' + code);
    if (!raw) return json({ ok: false, reason: 'unknown' }, 404);
    let rec;
    try { rec = JSON.parse(raw); } catch (e) { return json({ ok: false, reason: 'unknown' }, 404); }
    if (rec.revoked) return json({ ok: false, reason: 'revoked' }, 403);
    if (rec.usedBy) return json({ ok: false, reason: 'used' }, 409);
    const days = Number(rec.days || 30);
    const now = Date.now();
    const base = user.plan && user.plan.expires && Date.parse(user.plan.expires) > now ? Date.parse(user.plan.expires) : now;
    const expires = new Date(base + days * 86400000).toISOString();
    user.plan = { code, plan: rec.plan || 'month', days, activatedAt: new Date().toISOString(), expires };
    await putUser(kv, user);
    rec.usedBy = user.email;
    rec.usedAt = new Date().toISOString();
    await kv.put('code:' + code, JSON.stringify(rec));
    await pushNotif(kv, user.email, { title: 'الكود اتفعّل', body: 'اتفتح ' + planLabel(rec.plan) + ' على حسابك — باقي ' + days + ' يوم.', link: '/account' });
    return json({ ok: true, user: publicUser(user) });
  }

  if (action === 'page') {
    if (!user) return json({ ok: false, reason: 'login_required' }, 401);
    const cfg = await siteConfig(kv);
    const freeLimit = Number(cfg.freeLimit || FREE_DEFAULT);
    const now = Date.now();
    const today = cairoDate(now);
    if (user.dayKey !== today) { user.dayKey = today; user.dayPages = 0; }
    const active = !!(user.plan && user.plan.expires && Date.parse(user.plan.expires) > now);
    const used = Number(user.pagesUsed || 0);
    const dayPages = Number(user.dayPages || 0);
    const count = Math.min(Math.max(1, Number(body.count || 1)), 20);
    if (!active && used + count > freeLimit) {
      return json({ ok: false, reason: 'free_limit', pagesUsed: used, freeLimit, dayPages, dailyLimit: DAILY_LIMIT }, 402);
    }
    if (active && dayPages + count > DAILY_LIMIT) {
      return json({ ok: false, reason: 'daily_limit', dayPages, dailyLimit: DAILY_LIMIT, pagesUsed: used, freeLimit }, 429);
    }
    user.pagesUsed = used + count;
    user.dayPages = dayPages + count;
    await putUser(kv, user);
    return json({ ok: true, pagesUsed: user.pagesUsed, freeLimit, active, dayPages: user.dayPages, dailyLimit: DAILY_LIMIT });
  }

  if (action === 'read') {
    if (!user) return json({ ok: false, reason: 'unauthorized' }, 401);
    const id = String(body.id || '');
    let mine = [];
    try { mine = JSON.parse((await kv.get('notif:' + user.email)) || '[]'); } catch (e) { mine = []; }
    mine = mine.map(function (n) { return n.id === id ? Object.assign({}, n, { read: true }) : n; });
    await kv.put('notif:' + user.email, JSON.stringify(mine.slice(0, 40)));
    let readIds = [];
    try { readIds = JSON.parse((await kv.get('notifread:' + user.email)) || '[]'); } catch (e) { readIds = []; }
    if (readIds.indexOf(id) === -1) readIds.push(id);
    await kv.put('notifread:' + user.email, JSON.stringify(readIds.slice(-60)));
    return json({ ok: true });
  }

  if (action === 'readall') {
    if (!user) return json({ ok: false, reason: 'unauthorized' }, 401);
    let mine = [];
    try { mine = JSON.parse((await kv.get('notif:' + user.email)) || '[]'); } catch (e) { mine = []; }
    mine = mine.map(function (n) { return Object.assign({}, n, { read: true }); });
    await kv.put('notif:' + user.email, JSON.stringify(mine.slice(0, 40)));
    let bc = [];
    try { bc = JSON.parse((await kv.get('notif:broadcast')) || '[]'); } catch (e) { bc = []; }
    await kv.put('notifread:' + user.email, JSON.stringify(bc.map(function (n) { return n.id; }).slice(-60)));
    return json({ ok: true });
  }

  return json({ ok: false, reason: 'bad_action' }, 400);
}

function planLabel(plan) {
  if (plan === 'week') return 'أسبوع';
  if (plan === 'three') return '٣ شهور';
  if (plan === 'term') return 'ترم';
  return 'شهر';
}

async function pushNotif(kv, email, n) {
  let list = [];
  try { list = JSON.parse((await kv.get('notif:' + email)) || '[]'); } catch (e) { list = []; }
  list.unshift({ id: randHex(6), title: n.title, body: n.body || '', link: n.link || '', ts: new Date().toISOString(), read: false });
  await kv.put('notif:' + email, JSON.stringify(list.slice(0, 40)));
}
