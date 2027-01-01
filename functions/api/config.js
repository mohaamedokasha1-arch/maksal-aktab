// GET /api/config — إعدادات الموقع العامة (أسعار، بانر عرض، حد مجاني)
// كل حاجة هنا بتتعدل من صفحة الأدمن من غير كود.

export const DEFAULTS = {
  freeLimit: 2,
  prices: {
    month: { label: 'شهر', days: 30, price: 150 },
    three: { label: '٣ شهور', days: 90, price: 400, was: 750 },
    term: { label: 'ترم', days: 120, price: 500 }
  },
  banner: { on: false, text: 'عرض الترم: ٥٥٠ جنيه بدل ٧٠٠ — آخر ٣ أيام', link: '/pricing', until: '' },
  pay: { instapay: '01225990584', whatsapp: '' }
};

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

export async function onRequestGet(context) {
  const { env } = context;
  const kv = env.ACTIVATION_KV;
  if (!kv) return json(Object.assign({ ok: true }, DEFAULTS));
  let saved = {};
  try { saved = JSON.parse((await kv.get('config:site')) || '{}'); } catch (e) { saved = {}; }
  const out = {
    freeLimit: Number(saved.freeLimit || DEFAULTS.freeLimit),
    prices: Object.assign({}, DEFAULTS.prices, saved.prices || {}),
    banner: Object.assign({}, DEFAULTS.banner, saved.banner || {}),
    pay: Object.assign({}, DEFAULTS.pay, saved.pay || {})
  };
  return json(Object.assign({ ok: true }, out));
}
