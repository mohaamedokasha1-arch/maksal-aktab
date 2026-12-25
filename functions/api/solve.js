// POST /api/solve  { text }
// بياخد نص الأسايمنت ويرجّع الحل من Workers AI (AI binding — من غير أي مفتاح).

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

const SYSTEM = 'أنت مدرس مصري بيساعد طالب جامعي. بتكتب الحل بأسلوب طالب بسيط وواضح، بالعربي الفصيح السهل، من غير رموز ماركداون ولا عناوين ولا نقط ولا إيموجي، لأن الكلام هيتكتب بخط إيد على ورق. فقرات قصيرة، والأرقام والمعادلات مكتوبة بشكل عادي. لو السؤال إنجليزي جاوب بنفس اللغة. اكتب الحل كامل ومباشر من غير مقدمات.';

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, reason: 'bad_request' }, 400); }

  const text = String(body.text || '').trim().slice(0, 6000);
  if (text.length < 10) return json({ ok: false, reason: 'too_short' }, 400);

  if (!env.AI) return json({ ok: false, reason: 'ai_not_configured' }, 503);

  const models = [
    '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    '@cf/qwen/qwen3.8-27b',
    '@cf/mistralai/mistral-small-3.1-24b-instruct'
  ];

  const errs = [];
  for (const model of models) {
    try {
      const res = await env.AI.run(model, {
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: 'حل الأسايمنت ده:\n\n' + text }
        ],
        max_tokens: 1200,
        temperature: 0.3
      });
      const answer = String((res && (res.response || res.result || '')) || '').trim();
      if (answer.length > 10) return json({ ok: true, answer: answer, model: model });
      errs.push(model + ': empty');
    } catch (e) {
      errs.push(model + ': ' + String((e && e.message) || e).slice(0, 120));
    }
  }

  return json({ ok: false, reason: 'ai_failed', detail: errs.join(' | ') }, 502);
}

export async function onRequestGet() {
  return json({ ok: false, reason: 'method' }, 405);
}
