// POST /api/admin — إدارة الأكواد والمستخدمين والإعدادات والإشعارات
// محتاج هيدر x-admin-token = ADMIN_TOKEN (أو config:admin_token في KV)
// actions: create | list | revoke | users | config | saveconfig | notify

import { DEFAULTS } from './config.js';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PLAN_DAYS = { week: 7, month: 30, three: 90, term: 120 };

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
  return 'MK-' + s.slice(0, 4) + '-' + s.slice(4);
}

function randHex(n) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  let s = '';
  for (let i = 0; i < n; i++) s += b[i].toString(16).padStart(2, '0');
  return s;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const kv = env.ACTIVATION_KV;
  if (!kv) return json({ ok: false, reason: 'not_configured' }, 500);

  const token = request.headers.get('x-admin-token') || '';
  const envToken = env.ADMIN_TOKEN || '';
  const kvToken = (await kv.get('config:admin_token')) || '';
  const tokenOk = (!!envToken && token === envToken) || (!!kvToken && token === kvToken);
  if (!tokenOk) return json({ ok: false, reason: 'unauthorized' }, 401);

  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, reason: 'bad_request' }, 400); }
  const action = String(body.action || '');

  if (action === 'settoken') {
    const next = String(body.token || '').trim();
    if (next.length < 12) return json({ ok: false, reason: 'weak' }, 400);
    await kv.put('config:admin_token', next);
    return json({ ok: true });
  }

  if (action === 'orders') {
    const list = await kv.list({ prefix: 'order:' });
    const out = [];
    for (const k of list.keys) {
      const raw = await kv.get(k.name);
      if (!raw) continue;
      let o;
      try { o = JSON.parse(raw); } catch (e) { continue; }
      if (o && o.status === 'pending') out.push(o);
    }
    out.sort(function (a, b) { return String(a.createdAt).localeCompare(String(b.createdAt)); });
    return json({ ok: true, orders: out });
  }

  if (action === 'approve') {
    const id = String(body.id || '').trim().toUpperCase();
    const raw = id ? await kv.get('order:' + id) : null;
    if (!raw) return json({ ok: false, reason: 'unknown' }, 404);
    let o;
    try { o = JSON.parse(raw); } catch (e) { return json({ ok: false, reason: 'unknown' }, 404); }
    if (o.status === 'approved') return json({ ok: true, order: o, duplicate: true });
    const plan = PLAN_DAYS[o.plan] ? o.plan : 'month';
    const days = PLAN_DAYS[plan];
    const now = new Date();
    const code = 'KH-' + randCode().slice(3);
    const rec = {
      plan: plan, days: days, created: now.toISOString(),
      expires: new Date(now.getTime() + 365 * 86400000).toISOString(),
      note: String(o.phone || '') + ' ' + String(o.ref || ''),
      sold: true, revoked: false, usedBy: o.email, usedAt: now.toISOString(), order: id
    };
    await kv.put('code:' + code, JSON.stringify(rec));
    const uraw = await kv.get('user:' + o.email);
    if (uraw) {
      let u = null;
      try { u = JSON.parse(uraw); } catch (e) { u = null; }
      if (u) {
        const base = (u.plan && u.plan.expires && Date.parse(u.plan.expires) > now.getTime()) ? Date.parse(u.plan.expires) : now.getTime();
        u.plan = { code: code, plan: plan, days: days, activatedAt: now.toISOString(), expires: new Date(base + days * 86400000).toISOString() };
        await kv.put('user:' + o.email, JSON.stringify(u));
      }
    }
    let nl = [];
    try { nl = JSON.parse((await kv.get('notif:' + o.email)) || '[]'); } catch (e) { nl = []; }
    nl.unshift({ id: randHex(6), title: 'اتفعّل اشتراكك', body: 'الباقة اتفتحت — ' + days + ' يوم. الكود: ' + code, link: '/account', ts: now.toISOString(), read: false });
    await kv.put('notif:' + o.email, JSON.stringify(nl.slice(0, 40)));
    o.status = 'approved';
    o.code = code;
    o.approvedAt = now.toISOString();
    await kv.put('order:' + id, JSON.stringify(o));
    await kv.delete('orderopen:' + o.email);
    return json({ ok: true, order: o });
  }

  if (action === 'create') {
    const plan = PLAN_DAYS[body.plan] ? body.plan : 'month';
    const days = Number(body.days || PLAN_DAYS[plan]);
    const count = Math.min(Math.max(1, Number(body.count || 1)), 50);
    const codes = [];
    const now = new Date();
    for (let i = 0; i < count; i++) {
      const code = randCode();
      const rec = {
        plan,
        days,
        created: now.toISOString(),
        expires: new Date(now.getTime() + 365 * 86400000).toISOString(),
        note: String(body.note || '').slice(0, 120),
        sold: true,
        revoked: false,
        usedBy: null
      };
      await kv.put('code:' + code, JSON.stringify(rec));
      codes.push(code);
    }
    return json({ ok: true, codes, code: codes[0] });
  }

  if (action === 'list') {
    const listed = await kv.list({ prefix: 'code:', limit: 300 });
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

  if (action === 'delcode') {
    const code = String(body.code || '').toUpperCase();
    const key = 'code:' + code;
    const raw = await kv.get(key);
    if (!raw) return json({ ok: false, reason: 'unknown' }, 404);
    await kv.delete(key);
    return json({ ok: true, code });
  }

  if (action === 'notifs') {
    const listed = await kv.list({ prefix: 'user:', limit: 1000 });
    const users = [];
    for (const k of listed.keys) {
      const email = k.name.replace('user:', '');
      let mine = [];
      try { mine = JSON.parse((await kv.get('notif:' + email)) || '[]'); } catch (e) { mine = []; }
      if (mine.length) users.push({ email, items: mine.map((n) => ({ id: n.id, title: n.title, ts: n.ts, read: !!n.read })) });
    }
    let bc = [];
    try { bc = JSON.parse((await kv.get('notif:broadcast')) || '[]'); } catch (e) { bc = []; }
    users.sort((a, b) => a.email.localeCompare(b.email));
    return json({ ok: true, users, broadcast: bc.map((n) => ({ id: n.id, title: n.title, ts: n.ts })), total: users.reduce((s, u) => s + u.items.length, 0) + bc.length });
  }

  if (action === 'delnotif') {
    const email = String(body.email || '').trim();
    const id = String(body.id || '').trim();
    if (email) {
      let mine = [];
      try { mine = JSON.parse((await kv.get('notif:' + email)) || '[]'); } catch (e) { mine = []; }
      const next = id ? mine.filter((n) => n.id !== id) : [];
      if (!next.length) await kv.delete('notif:' + email);
      else await kv.put('notif:' + email, JSON.stringify(next));
      return json({ ok: true, removed: mine.length - next.length });
    }
    let bc = [];
    try { bc = JSON.parse((await kv.get('notif:broadcast')) || '[]'); } catch (e) { bc = []; }
    const next = id ? bc.filter((n) => n.id !== id) : [];
    await kv.put('notif:broadcast', JSON.stringify(next));
    return json({ ok: true, removed: bc.length - next.length });
  }

  if (action === 'users') {
    const listed = await kv.list({ prefix: 'user:', limit: 1000 });
    const now = Date.now();
    const out = [];
    for (const k of listed.keys) {
      const raw = await kv.get(k.name);
      if (!raw) continue;
      let u;
      try { u = JSON.parse(raw); } catch (e) { continue; }
      const active = !!(u.plan && u.plan.expires && Date.parse(u.plan.expires) > now);
      out.push({
        email: u.email,
        name: u.name || '',
        created: u.created,
        pagesUsed: Number(u.pagesUsed || 0),
        active,
        plan: u.plan ? u.plan.plan : null,
        expires: u.plan ? u.plan.expires : null,
        daysLeft: active ? Math.max(1, Math.ceil((Date.parse(u.plan.expires) - now) / 86400000)) : 0
      });
    }
    out.sort((a, b) => String(b.created).localeCompare(String(a.created)));
    return json({ ok: true, users: out, count: out.length });
  }

  if (action === 'config') {
    let saved = {};
    try { saved = JSON.parse((await kv.get('config:site')) || '{}'); } catch (e) { saved = {}; }
    const sp = saved.prices || {};
    const merged = {
      freeLimit: Number(saved.freeLimit || DEFAULTS.freeLimit),
      prices: {
        month: Object.assign({}, DEFAULTS.prices.month, sp.month || {}),
        three: Object.assign({}, DEFAULTS.prices.three, sp.three || {}),
        term: Object.assign({}, DEFAULTS.prices.term, sp.term || {})
      },
      banner: Object.assign({}, DEFAULTS.banner, saved.banner || {}),
      pay: Object.assign({}, DEFAULTS.pay, saved.pay || {})
    };
    return json({ ok: true, config: merged });
  }

  if (action === 'saveconfig') {
    const incoming = body.config;
    if (!incoming || typeof incoming !== 'object') return json({ ok: false, reason: 'bad_config' }, 400);
    let saved = {};
    try { saved = JSON.parse((await kv.get('config:site')) || '{}'); } catch (e) { saved = {}; }
    const next = Object.assign({}, saved, incoming);
    await kv.put('config:site', JSON.stringify(next));
    return json({ ok: true, config: next });
  }

  if (action === 'notify') {
    const title = String(body.title || '').trim().slice(0, 80);
    const text = String(body.body || '').trim().slice(0, 200);
    const link = String(body.link || '').slice(0, 120);
    const audience = String(body.audience || 'all');
    if (!title) return json({ ok: false, reason: 'bad_request' }, 400);
    const item = { id: randHex(6), title, body: text, link, ts: new Date().toISOString(), read: false };

    if (audience === 'all') {
      let bc = [];
      try { bc = JSON.parse((await kv.get('notif:broadcast')) || '[]'); } catch (e) { bc = []; }
      bc.unshift(item);
      await kv.put('notif:broadcast', JSON.stringify(bc.slice(0, 20)));
      return json({ ok: true, sent: 'all' });
    }

    // audience: expired (خلص اشتراكهم أو لسه مجاني) — إشعار لكل واحد لوحده
    const listed = await kv.list({ prefix: 'user:', limit: 1000 });
    const now = Date.now();
    let sent = 0;
    for (const k of listed.keys) {
      const raw = await kv.get(k.name);
      if (!raw) continue;
      let u;
      try { u = JSON.parse(raw); } catch (e) { continue; }
      const active = !!(u.plan && u.plan.expires && Date.parse(u.plan.expires) > now);
      if (active) continue;
      let mine = [];
      try { mine = JSON.parse((await kv.get('notif:' + u.email)) || '[]'); } catch (e) { mine = []; }
      mine.unshift(Object.assign({}, item, { id: randHex(6) }));
      await kv.put('notif:' + u.email, JSON.stringify(mine.slice(0, 40)));
      sent++;
    }
    return json({ ok: true, sent });
  }

  return json({ ok: false, reason: 'bad_action' }, 400);
}
