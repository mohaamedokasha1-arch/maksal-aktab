// POST /api/ocr  { image: dataURL }
// قراءة نص من صورة بموديل vision على Workers AI (من غير أي مفتاح).

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

const PROMPT = 'استخرج كل النص اللي في الصورة حرفيًا زي ما هو. حافظ على السطور والعناوين والقوايم زي ترتيبها في الصورة، وافصل كل سطر بسطر جديد. اكتب النص بس من غير أي تعليق أو وصف أو مقدمات. لو فيه كلام إنجليزي اكتبه إنجليزي، ولو عربي اكتبه عربي. لو مفيش نص في الصورة ارجع بنص فاضي.';

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.AI) return json({ ok: false, reason: 'ai_not_configured' }, 503);

  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, reason: 'bad_request' }, 400); }

  const image = String(body.image || '');
  const m = image.match(/^data:image\/(png|jpe?g|webp);base64,(.+)$/i);
  if (!m) return json({ ok: false, reason: 'bad_image' }, 400);
  if (image.length > 7000000) return json({ ok: false, reason: 'too_big' }, 413);

  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

  const models = ['@cf/meta/llama-3.2-11b-vision-instruct'];
  const errs = [];

  for (const model of models) {
    try {
      const res = await env.AI.run(model, {
        image: Array.from(bytes),
        prompt: PROMPT,
        max_tokens: 1600
      });
      let text = String((res && (res.description || res.response || res.result)) || '').trim();
      text = text.replace(/^```[a-z]*\n?/i, '').replace(/```$/, '').trim();
      if (text.length > 0) return json({ ok: true, text: text, model: model });
      errs.push(model + ': empty');
    } catch (e) {
      errs.push(model + ': ' + String((e && e.message) || e).slice(0, 120));
    }
  }

  return json({ ok: false, reason: 'vision_failed', detail: errs.join(' | ') }, 502);
}

export async function onRequestGet() {
  return json({ ok: false, reason: 'method' }, 405);
}
