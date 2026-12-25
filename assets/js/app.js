/* خطّي — واجهة الاستخدام */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var EXPORT_DPI = 300;
  var state = {
    lang: 'ar', text: '', arFont: 'Aref Ruqaa Ink', enFont: 'Caveat',
    fontSize: 21, paper: 'ruled', pen: 'blue',
    coverOn: false, cover: { name: '', id: '', subject: '', doctor: '', heading: '' },
    page: 0
  };
  var pages = [];
  var renderTimer = null;

  var I18N = {
    ar: {
      brand: 'خطّي', tagline: 'ورقك مكتوب بإيدك',
      textTitle: 'النص', textPlaceholder: 'الصق النص هنا، أو ارفع ملف PDF أو Word…',
      uploadFile: 'رفع ملف', trySample: 'جرّب مثال', clear: 'مسح', dropHere: 'سيب الملف هنا',
      styleTitle: 'شكل الكتابة', arFont: 'الخط العربي', enFont: 'الخط الإنجليزي',
      fontSize: 'حجم الكتابة', paper: 'نوع الورق', pen: 'لون القلم',
      coverTitle: 'صفحة غلاف للأسايمنت', coverName: 'الاسم', coverId: 'الرقم الجامعي',
      coverSubject: 'المادة', coverDoctor: 'الدكتور', coverTitleField: 'عنوان الأسايمنت',
      downloadPng: 'صورة PNG', downloadPdf: 'ملف PDF', working: 'بيتظبط…',
      footnote: 'المعاينة تقريبية، والملف النهائي بيتنزّل بدقة 300 DPI.',
      footerRights: 'خطّي — أداة عربية لتحويل النص لخط يد.',
      footerPlans: 'خطط الاشتراك (قريبًا)',
      empty: 'اكتب أو الصق نص الأول.', extracting: 'بقرأ الملف…',
      extracted: 'تم استخراج {n} حرف من الملف.', badFile: 'الملف مش مدعوم. جرّب PDF أو DOCX أو TXT.',
      pdfFail: 'مش قادر أقرأ الـPDF ده (ممكن يكون صورة مسكانر). جرّب تنسخ النص وتلصقه.',
      chars: '{n} حرف', page: '{a} / {b}', pngDone: 'الصورة نزلت.', pdfDone: 'الـPDF نزل.'
    },
    en: {
      brand: 'Khatti', tagline: 'Your notes, in your own hand',
      textTitle: 'Text', textPlaceholder: 'Paste your text here, or upload a PDF or Word file…',
      uploadFile: 'Upload file', trySample: 'Try a sample', clear: 'Clear', dropHere: 'Drop the file here',
      styleTitle: 'Writing style', arFont: 'Arabic font', enFont: 'English font',
      fontSize: 'Writing size', paper: 'Paper', pen: 'Pen colour',
      coverTitle: 'Assignment cover page', coverName: 'Name', coverId: 'Student ID',
      coverSubject: 'Subject', coverDoctor: 'Doctor', coverTitleField: 'Assignment title',
      downloadPng: 'PNG image', downloadPdf: 'PDF file', working: 'Working…',
      footnote: 'Preview is approximate. Downloads render at 300 DPI.',
      footerRights: 'Khatti — an Arabic handwriting typesetter.',
      footerPlans: 'Plans (soon)',
      empty: 'Type or paste some text first.', extracting: 'Reading the file…',
      extracted: 'Extracted {n} characters from the file.', badFile: 'Unsupported file. Try PDF, DOCX or TXT.',
      pdfFail: 'Could not read that PDF (it may be a scan). Copy the text and paste it instead.',
      chars: '{n} chars', page: '{a} / {b}', pngDone: 'Image downloaded.', pdfDone: 'PDF downloaded.'
    }
  };
  function t(key, vars) {
    var s = (I18N[state.lang] && I18N[state.lang][key]) || I18N.ar[key] || key;
    if (vars) for (var k in vars) s = s.replace('{' + k + '}', vars[k]);
    return s;
  }

  var SAMPLE = 'بسم الله الرحمن الرحيم\n\n' +
    'الذكاء الاصطناعي بقى جزء من حياتنا اليومية، من الموبايل اللي في إيدك لحد أكبر مصنع في العالم. ' +
    'الفرق بين اللي بيفهم الأداة واللي بيستخدمها بس، إن الأول عارف هي بتغلط إمتى وإزاي يصلّح لها.\n\n' +
    'في المحاضرة الجاية هنتكلم عن الشبكات العصبية، وهنشوف مثال عملي صغير نقدر نجرّبه على اللابتوب.\n\n' +
    'Assignment 3 — Machine Learning Basics\n' +
    'Write a short summary of supervised learning and give two real examples.';

  /* ---------- persistence ---------- */
  function save() {
    try {
      localStorage.setItem('khatti', JSON.stringify({
        lang: state.lang, text: state.text, arFont: state.arFont, enFont: state.enFont,
        fontSize: state.fontSize, paper: state.paper, pen: state.pen,
        coverOn: state.coverOn, cover: state.cover
      }));
    } catch (e) {}
  }
  function load() {
    try {
      var raw = localStorage.getItem('khatti');
      if (raw) Object.assign(state, JSON.parse(raw));
    } catch (e) {}
  }

  /* ---------- options ---------- */
  function buildOptions() {
    var arSel = $('#arFont'), enSel = $('#enFont');
    arSel.innerHTML = ''; enSel.innerHTML = '';
    Khatti.AR_FONTS.forEach(function (f) {
      var o = document.createElement('option');
      o.value = f.id; o.textContent = state.lang === 'ar' ? f.ar : f.en;
      o.style.fontFamily = '"' + f.id + '"';
      arSel.appendChild(o);
    });
    Khatti.EN_FONTS.forEach(function (f) {
      var o = document.createElement('option');
      o.value = f.id; o.textContent = state.lang === 'ar' ? f.ar : f.en;
      enSel.appendChild(o);
    });
    arSel.value = state.arFont; enSel.value = state.enFont;

    var pl = $('#paperList'); pl.innerHTML = '';
    Object.keys(Khatti.PAPERS).forEach(function (key) {
      var p = Khatti.PAPERS[key];
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', state.paper === key ? 'true' : 'false');
      b.dataset.key = key;
      var sw = document.createElement('span');
      sw.className = 'swatch';
      sw.style.background = p.bg;
      if (p.style === 'ruled') sw.style.backgroundImage = 'repeating-linear-gradient(to bottom, transparent 0 7px, ' + p.line + ' 7px 8px)';
      else if (p.style === 'grid') sw.style.backgroundImage = 'linear-gradient(to right, ' + p.line + ' 1px, transparent 1px), linear-gradient(to bottom, ' + p.line + ' 1px, transparent 1px)';
      else if (p.style === 'dotted') sw.style.backgroundImage = 'radial-gradient(' + p.line + ' 1px, transparent 1px)';
      if (p.style === 'grid' || p.style === 'dotted') sw.style.backgroundSize = '8px 8px';
      var lab = document.createElement('span');
      lab.textContent = state.lang === 'ar' ? p.ar : p.en;
      b.appendChild(sw); b.appendChild(lab);
      b.addEventListener('click', function () {
        state.paper = key;
        pl.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-checked', c.dataset.key === key ? 'true' : 'false'); });
        schedule(); save();
      });
      pl.appendChild(b);
    });

    var pen = $('#penList'); pen.innerHTML = '';
    Object.keys(Khatti.PENS).forEach(function (key) {
      var p = Khatti.PENS[key];
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', state.pen === key ? 'true' : 'false');
      b.dataset.key = key;
      var sw = document.createElement('span');
      sw.className = 'swatch';
      sw.style.background = 'rgb(' + p.rgb.join(',') + ')';
      var lab = document.createElement('span');
      lab.textContent = state.lang === 'ar' ? p.ar : p.en;
      b.appendChild(sw); b.appendChild(lab);
      b.addEventListener('click', function () {
        state.pen = key;
        pen.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-checked', c.dataset.key === key ? 'true' : 'false'); });
        schedule(); save();
      });
      pen.appendChild(b);
    });
  }

  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) {
      el.placeholder = t(el.getAttribute('data-i18n-ph'));
    });
    $('#langToggle').textContent = state.lang === 'ar' ? 'EN' : 'ع';
    document.title = state.lang === 'ar' ? 'خطّي — حوّل نصك لصفحة مكتوبة بإيدك' : 'Khatti — turn text into handwriting';
    buildOptions();
    updateCounter();
    updatePager();
  }

  /* ---------- preview ---------- */
  function schedule() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderPreview, 140);
  }

  function buildState() {
    return {
      text: state.text, arFont: pick(Khatti.AR_FONTS, state.arFont), enFont: pick(Khatti.EN_FONTS, state.enFont),
      fontSize: state.fontSize, paper: state.paper, pen: state.pen,
      coverOn: state.coverOn, cover: state.cover
    };
  }
  function pick(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[0];
  }

  function renderPreview() {
    var canvas = $('#page');
    var st = buildState();
    pages = Khatti.build(st);
    if (state.page >= pages.length) state.page = pages.length - 1;
    if (state.page < 0) state.page = 0;

    var hostW = canvas.parentElement.clientWidth - 28;
    var cssW = Math.min(720, Math.max(260, hostW));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = cssW + 'px';
    canvas.style.height = Math.round(cssW * Khatti.PAGE.h / Khatti.PAGE.w) + 'px';
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssW * dpr * Khatti.PAGE.h / Khatti.PAGE.w);

    var ctx = canvas.getContext('2d');
    var scale = canvas.width / Khatti.PAGE.w;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, Khatti.PAGE.w, Khatti.PAGE.h);
    var page = pages[state.page];
    page.index = state.page;
    Khatti.draw(ctx, st, page);
    updatePager();
  }

  function updatePager() {
    $('#pageLabel').textContent = t('page', { a: state.page + 1, b: Math.max(1, pages.length) });
    $('#prevPage').disabled = state.page <= 0;
    $('#nextPage').disabled = state.page >= pages.length - 1;
  }

  function updateCounter() {
    var n = (state.text || '').replace(/\s+/g, ' ').trim().length;
    $('#counter').textContent = t('chars', { n: n });
  }

  function setStatus(msg, isErr) {
    var el = $('#fileStatus');
    el.textContent = msg || '';
    el.className = 'hint' + (isErr ? ' err' : '');
  }

  function busy(on, text) {
    var b = $('#busy');
    if (on) { $('#busyText').textContent = text || t('working'); b.hidden = false; }
    else b.hidden = true;
  }

  /* ---------- files ---------- */
  async function handleFile(file) {
    if (!file) return;
    busy(true, t('extracting'));
    setStatus('');
    try {
      var text = await Extract.fromFile(file);
      text = (text || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
      if (!text) throw new Error('empty');
      state.text = text;
      $('#text').value = text;
      state.page = 0;
      updateCounter(); schedule(); save();
      setStatus(t('extracted', { n: text.length }));
    } catch (e) {
      var msg = (e && e.message === 'unsupported') ? t('badFile') : t('pdfFail');
      setStatus(msg, true);
    } finally {
      busy(false);
    }
  }

  /* ---------- export ---------- */
  function exportCanvas(pageIndex) {
    var st = buildState();
    var scale = EXPORT_DPI / 96;
    var c = document.createElement('canvas');
    c.width = Math.round(Khatti.PAGE.w * scale);
    c.height = Math.round(Khatti.PAGE.h * scale);
    var ctx = c.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    var page = pages[pageIndex];
    page.index = pageIndex;
    Khatti.draw(ctx, st, page);
    return c;
  }

  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }

  async function exportPng() {
    if (!state.text.trim()) { setStatus(t('empty'), true); return; }
    busy(true);
    try {
      var c = exportCanvas(state.page);
      var blob = await new Promise(function (res) { c.toBlob(res, 'image/png'); });
      download(blob, 'khatti-page-' + (state.page + 1) + '.png');
      setStatus(t('pngDone'));
    } finally { busy(false); }
  }

  async function exportPdf() {
    if (!state.text.trim()) { setStatus(t('empty'), true); return; }
    busy(true);
    try {
      var items = [];
      for (var i = 0; i < pages.length; i++) {
        var c = exportCanvas(i);
        var jpeg = await PDFWriter.canvasJpeg(c, 0.93);
        items.push({ width: c.width, height: c.height, jpeg: jpeg });
      }
      download(PDFWriter.build(items), 'khatti.pdf');
      setStatus(t('pdfDone'));
    } finally { busy(false); }
  }

  /* ---------- wiring ---------- */
  function bind() {
    var ta = $('#text');
    ta.addEventListener('input', function () {
      state.text = ta.value;
      state.page = 0;
      updateCounter(); schedule(); save();
    });

    $('#pickFile').addEventListener('click', function () { $('#fileInput').click(); });
    $('#fileInput').addEventListener('change', function (e) { handleFile(e.target.files[0]); e.target.value = ''; });
    $('#sampleBtn').addEventListener('click', function () {
      state.text = SAMPLE; ta.value = SAMPLE; state.page = 0;
      updateCounter(); schedule(); save(); setStatus('');
    });
    $('#clearBtn').addEventListener('click', function () {
      state.text = ''; ta.value = ''; state.page = 0;
      updateCounter(); schedule(); save(); setStatus('');
    });

    var dz = $('#dropzone');
    ['dragenter', 'dragover'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('drag'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('drag'); });
    });
    dz.addEventListener('drop', function (e) {
      if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    });

    $('#arFont').addEventListener('change', function (e) { state.arFont = e.target.value; schedule(); save(); });
    $('#enFont').addEventListener('change', function (e) { state.enFont = e.target.value; schedule(); save(); });
    $('#fontSize').addEventListener('input', function (e) { state.fontSize = +e.target.value; schedule(); save(); });

    $('#prevPage').addEventListener('click', function () { if (state.page > 0) { state.page--; renderPreview(); } });
    $('#nextPage').addEventListener('click', function () { if (state.page < pages.length - 1) { state.page++; renderPreview(); } });

    $('#pngBtn').addEventListener('click', exportPng);
    $('#pdfBtn').addEventListener('click', exportPdf);

    $('#coverToggle').addEventListener('click', function () {
      var open = this.getAttribute('aria-expanded') === 'true';
      this.setAttribute('aria-expanded', open ? 'false' : 'true');
      $('#coverBody').hidden = open;
      state.coverOn = !open;
      state.page = 0; schedule(); save();
    });
    ['name', 'id', 'subject', 'doctor', 'heading'].forEach(function (k) {
      var el = $('#cover' + k.charAt(0).toUpperCase() + k.slice(1));
      if (!el) return;
      el.value = state.cover[k] || '';
      el.addEventListener('input', function () {
        state.cover[k] = el.value; state.page = 0; schedule(); save();
      });
    });

    $('#langToggle').addEventListener('click', function () {
      state.lang = state.lang === 'ar' ? 'en' : 'ar';
      applyI18n(); schedule(); save();
    });
    $('#plansLink').addEventListener('click', function (e) { e.preventDefault(); });

    window.addEventListener('resize', function () { clearTimeout(window.__rz); window.__rz = setTimeout(renderPreview, 180); });
  }

  async function boot() {
    load();
    bind();
    if (!state.text) state.text = SAMPLE;
    $('#text').value = state.text || '';
    $('#fontSize').value = state.fontSize;
    applyI18n();
    if (state.coverOn) {
      $('#coverToggle').setAttribute('aria-expanded', 'true');
      $('#coverBody').hidden = false;
    }
    try {
      var faces = [];
      Khatti.AR_FONTS.concat(Khatti.EN_FONTS).forEach(function (f) {
        faces.push(document.fonts.load(f.weight + ' 21px "' + f.id + '"', 'أبجد ABC'));
      });
      await Promise.all(faces);
    } catch (e) {}
    renderPreview();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(renderPreview);
    window.__khattiState = state;
    window.__khattiPages = function(){ return pages; };
    window.__khattiReady = true;
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
