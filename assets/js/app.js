/* خطّي — واجهة الاستخدام */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var EXPORT_DPI = 300;
  var FREE_PAGES = 2;
  function activated() {
    var a = state.activation;
    if (!a || !a.code) return false;
    return !a.expires || Date.now() < Date.parse(a.expires);
  }
  function deviceId() {
    var id = localStorage.getItem('khatti_device');
    if (!id) {
      var seed = (navigator.userAgent || '') + '|' + screen.width + 'x' + screen.height + '|' + (Intl.DateTimeFormat().resolvedOptions().timeZone || '');
      var h = 5381;
      for (var i = 0; i < seed.length; i++) h = ((h * 33) ^ seed.charCodeAt(i)) >>> 0;
      id = 'd' + h.toString(36) + Math.random().toString(36).slice(2, 10);
      localStorage.setItem('khatti_device', id);
    }
    return id;
  }
  var state = {
    lang: 'ar', text: '', arFont: 'Aref Ruqaa Ink', enFont: 'Caveat',
    fontSize: 21, paper: 'ruled', pen: 'blue', penType: 'ballpoint', headPen: 'red', tilt: 0.35, spacing: 1,
    headerOn: false, headerName: '', headerDate: '',
    coverOn: false, cover: { name: '', id: '', subject: '', doctor: '', heading: '' },
    code: '', activation: null, page: 0
  };
  var pages = [];
  var userFonts = [];
  var renderTimer = null;

  var I18N = {
    ar: {
      brand: 'مكسل اكتب', tagline: 'ورقك مكتوب بإيدك',
      textTitle: 'النص', textPlaceholder: 'الصق النص هنا، أو ارفع ملف PDF أو Word…',
      uploadFile: 'رفع ملف', trySample: 'جرّب مثال', clear: 'مسح', dropHere: 'سيب الملف هنا',
      styleTitle: 'شكل الكتابة', arFont: 'الخط العربي', enFont: 'الخط الإنجليزي',
      fontSize: 'حجم الكتابة', paper: 'نوع الورق', pen: 'لون القلم',
      coverTitle: 'صفحة غلاف للأسايمنت', coverName: 'الاسم', coverId: 'الرقم الجامعي',
      coverSubject: 'المادة', coverDoctor: 'الدكتور', coverTitleField: 'عنوان الأسايمنت',
      downloadPng: 'صورة PNG', downloadPdf: 'ملف PDF', working: 'بيتظبط…',
      footnote: 'المعاينة تقريبية، والملف النهائي بيتنزّل بدقة 300 DPI.',
      footerRights: 'مكسل اكتب — أداة عربية لتحويل النص لخط يد.',
      footerPlans: 'خطط الاشتراك (قريبًا)',
      empty: 'اكتب أو الصق نص الأول.', extracting: 'بقرأ الملف…',
      extracted: 'تم استخراج {n} حرف من الملف.', badFile: 'الملف مش مدعوم. جرّب PDF أو DOCX أو TXT.',
      pdfFail: 'مش قادر أقرأ الـPDF ده (ممكن يكون صورة مسكانر). جرّب تنسخ النص وتلصقه.',
      chars: '{n} حرف', page: '{a} / {b}', pngDone: 'الصورة نزلت.', pdfDone: 'الـPDF نزل.',
      downloadVideo: 'فيديو', videoWorking: 'بنسجّل الفيديو… {p}%', videoDone: 'الفيديو نزل.', videoBad: 'المتصفح ده مش بيدعم تسجيل الفيديو. جرّب كروم على الكمبيوتر.',
      shareWa: 'واتساب', shareFallback: 'نزّلنا الصورة — ارفقها في واتساب من المعرض.',
      penType: 'نوع القلم', fontUpload: 'ارفع خط من جهازك', fontLoaded: 'الخط اتحمّل: {n}', fontBad: 'الملف مش خط صالح.',
      tilt: 'ميل الكتابة', spacing: 'المسافة بين السطور', headPen: 'لون العناوين',
      headerOn: 'اسم وتاريخ ورقم صفحة فوق الورقة', headerName: 'الاسم', headerDate: 'التاريخ',
      pricingTitle: 'الأسعار', pricingSub: 'جرّب مجانًا. تدفع لما تحتاج تكتب أكتر من صفحتين.',
      planFree: 'مجاني', planFreeNote: 'أول صفحتين من أي كلام',
      planWeek: 'أسبوع', planWeekNote: 'صفحات مفتوحة ٧ أيام',
      planMonth: 'شهر', planMonthNote: 'صفحات مفتوحة ٣٠ يوم',
      planTerm: 'ترم', planTermNote: '٤ شهور كاملة', planPopular: 'الأكثر اختيارًا', egp: 'جنيه',
      payTitle: 'الدفع على إنستاباي', payStep1: 'حوّل المبلغ على رقم الإنستاباي اللي فوق.',
      payStep2: 'ابعت صورة التحويل على واتساب على نفس الرقم.',
      payStep3: 'يوصلك كود تفعيل، تكتبه هنا وتفتح الصفحات.',
      codeTitle: 'عندك كود؟', codeNote: 'اكتب كود التفعيل اللي وصلك بعد التحويل.',
      activate: 'تفعيل', codeOk: 'تم التفعيل. الصفحات كلها مفتوحة.', codeBad: 'الكود مش صحيح. راجع الرسالة اللي وصلك.',
      codeSaved: 'مفعّل على الجهاز ده.', checking: 'بيتحقق…',
      codeUntil: 'لحد', codeExpired: 'الكود ده انتهت مدته. جدّد الباقة.',
      codeDevice: 'الكود ده مستخدم على جهازين خلاص.', codeRevoked: 'الكود ده متوقف.',
      codeOffline: 'مش قادر أوصل للسيرفر دلوقتي. جرّب تاني بعد شوية.', freeLimit: 'النسخة المجانية أول صفحتين. فعّل كود عشان تفتح كل الصفحات.',
      footerPlans: 'الأسعار والدفع'
    },
    en: {
      brand: 'Too Lazy to Write', tagline: 'Your notes, in your own hand',
      textTitle: 'Text', textPlaceholder: 'Paste your text here, or upload a PDF or Word file…',
      uploadFile: 'Upload file', trySample: 'Try a sample', clear: 'Clear', dropHere: 'Drop the file here',
      styleTitle: 'Writing style', arFont: 'Arabic font', enFont: 'English font',
      fontSize: 'Writing size', paper: 'Paper', pen: 'Pen colour',
      coverTitle: 'Assignment cover page', coverName: 'Name', coverId: 'Student ID',
      coverSubject: 'Subject', coverDoctor: 'Doctor', coverTitleField: 'Assignment title',
      downloadPng: 'PNG image', downloadPdf: 'PDF file', working: 'Working…',
      footnote: 'Preview is approximate. Downloads render at 300 DPI.',
      footerRights: 'Too Lazy to Write — an Arabic handwriting typesetter.',
      footerPlans: 'Plans (soon)',
      empty: 'Type or paste some text first.', extracting: 'Reading the file…',
      extracted: 'Extracted {n} characters from the file.', badFile: 'Unsupported file. Try PDF, DOCX or TXT.',
      pdfFail: 'Could not read that PDF (it may be a scan). Copy the text and paste it instead.',
      chars: '{n} chars', page: '{a} / {b}', pngDone: 'Image downloaded.', pdfDone: 'PDF downloaded.',
      downloadVideo: 'Video', videoWorking: 'Recording… {p}%', videoDone: 'Video downloaded.', videoBad: 'This browser cannot record video. Try Chrome on a computer.',
      shareWa: 'WhatsApp', shareFallback: 'Image downloaded — attach it in WhatsApp from your gallery.',
      penType: 'Pen type', fontUpload: 'Upload your own font', fontLoaded: 'Font loaded: {n}', fontBad: 'That file is not a valid font.',
      tilt: 'Writing tilt', spacing: 'Line spacing', headPen: 'Heading colour',
      headerOn: 'Name, date and page number at the top', headerName: 'Name', headerDate: 'Date',
      pricingTitle: 'Pricing', pricingSub: 'Start free. Pay when you need more than two pages.',
      planFree: 'Free', planFreeNote: 'First two pages of any text',
      planWeek: 'Week', planWeekNote: 'Unlimited pages for 7 days',
      planMonth: 'Month', planMonthNote: 'Unlimited pages for 30 days',
      planTerm: 'Term', planTermNote: 'Four full months', planPopular: 'Most popular', egp: 'EGP',
      payTitle: 'Pay with InstaPay', payStep1: 'Transfer the amount to the InstaPay number above.',
      payStep2: 'Send the transfer screenshot on WhatsApp to the same number.',
      payStep3: 'You get an activation code: enter it here to unlock your pages.',
      codeTitle: 'Have a code?', codeNote: 'Enter the activation code you received after paying.',
      activate: 'Activate', codeOk: 'Activated. All pages are unlocked.', codeBad: 'That code is not valid. Check the message you received.',
      codeSaved: 'Active on this device.', checking: 'Checking…',
      codeUntil: 'until', codeExpired: 'That code has expired. Renew your plan.',
      codeDevice: 'That code is already used on two devices.', codeRevoked: 'That code was revoked.',
      codeOffline: 'Could not reach the server. Try again in a moment.', freeLimit: 'The free version covers the first two pages. Activate a code to unlock every page.',
      footerPlans: 'Pricing and payment'
    }
  };
  function t(key, vars) {
    var s = (I18N[state.lang] && I18N[state.lang][key]) || I18N.ar[key] || key;
    if (vars) for (var k in vars) s = s.replace('{' + k + '}', vars[k]);
    return s;
  }

  var SAMPLE = '# بسم الله الرحمن الرحيم\n\n' +
    'الذكاء الاصطناعي بقى جزء من حياتنا اليومية، من الموبايل اللي في إيدك لحد أكبر مصنع في العالم. ' +
    'الفرق بين اللي بيفهم الأداة واللي بيستخدمها بس، إن الأول عارف هي بتغلط إمتى وإزاي يصلّح لها.\n\n' +
    '# في المحاضرة الجاية\n' +
    'هنتكلم عن الشبكات العصبية، وهنشوف مثال عملي صغير نقدر نجرّبه على اللابتوب.\n\n' +
    'Assignment 3 — Machine Learning Basics\n' +
    'Write a short summary of supervised learning and give two real examples.';

  /* ---------- persistence ---------- */
  function save() {
    try {
      localStorage.setItem('khatti', JSON.stringify({
        lang: state.lang, text: state.text, arFont: state.arFont, enFont: state.enFont,
        fontSize: state.fontSize, paper: state.paper, pen: state.pen, penType: state.penType, headPen: state.headPen,
        tilt: state.tilt, spacing: state.spacing,
        headerOn: state.headerOn, headerName: state.headerName, headerDate: state.headerDate,
        coverOn: state.coverOn, cover: state.cover, code: state.code, activation: state.activation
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
    if (userFonts.length) {
      [arSel, enSel].forEach(function (sel) {
        var g = document.createElement('optgroup');
        g.label = state.lang === 'ar' ? 'خطوطك' : 'Your fonts';
        userFonts.forEach(function (f) {
          var o = document.createElement('option');
          o.value = f.id; o.textContent = f.label;
          g.appendChild(o);
        });
        sel.appendChild(g);
      });
    }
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

    var pt = $('#penType');
    if (pt) {
      pt.innerHTML = '';
      Object.keys(Khatti.PEN_TYPES).forEach(function (key) {
        var o = document.createElement('option');
        o.value = key;
        o.textContent = state.lang === 'ar' ? Khatti.PEN_TYPES[key].ar : Khatti.PEN_TYPES[key].en;
        pt.appendChild(o);
      });
      pt.value = state.penType || 'ballpoint';
    }

    var hp = $('#headPen');
    if (hp) {
      hp.innerHTML = '';
      Object.keys(Khatti.PENS).forEach(function (key) {
        var o = document.createElement('option');
        o.value = key;
        o.textContent = state.lang === 'ar' ? Khatti.PENS[key].ar : Khatti.PENS[key].en;
        hp.appendChild(o);
      });
      hp.value = state.headPen;
    }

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
    document.title = state.lang === 'ar' ? 'مكسل اكتب — حوّل نصك لصفحة مكتوبة بإيدك' : 'Too Lazy to Write — turn text into handwriting';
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
      fontSize: state.fontSize, paper: state.paper, pen: state.pen, penType: state.penType, headPen: state.headPen,
      tilt: state.tilt, spacing: state.spacing,
      headerOn: state.headerOn, headerName: state.headerName, headerDate: state.headerDate,
      coverOn: state.coverOn, cover: state.cover
    };
  }
  function pick(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    for (var j = 0; j < userFonts.length; j++) if (userFonts[j].id === id) return userFonts[j];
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
    if (!activated() && state.page >= FREE_PAGES) { setStatus(t('freeLimit'), true); location.hash = 'pricing'; return; }
    busy(true);
    try {
      var c = exportCanvas(state.page);
      var blob = await new Promise(function (res) { c.toBlob(res, 'image/png'); });
      download(blob, 'khatti-page-' + (state.page + 1) + '.png');
      setStatus(t('pngDone'));
    } finally { busy(false); }
  }

  async function exportVideo() {
    if (!state.text.trim()) { setStatus(t('empty'), true); return; }
    if (!activated() && state.page >= FREE_PAGES) { setStatus(t('freeLimit'), true); location.hash = 'pricing'; return; }
    if (!window.VideoExport || !VideoExport.supported()) { setStatus(t('videoBad'), true); return; }
    busy(true, t('videoWorking', { p: 0 }));
    try {
      var page = pages[state.page];
      page.index = state.page;
      var blob = await VideoExport.render(buildState(), page, {
        seconds: 8,
        onProgress: function (p) { $('#busyText').textContent = t('videoWorking', { p: Math.round(p * 100) }); }
      });
      download(blob, 'maksal-aktab-video.mp4');
      setStatus(t('videoDone'));
    } catch (e) {
      setStatus(t('videoBad'), true);
    } finally { busy(false); }
  }

  async function shareWhatsapp() {
    if (!state.text.trim()) { setStatus(t('empty'), true); return; }
    if (!activated() && state.page >= FREE_PAGES) { setStatus(t('freeLimit'), true); location.hash = 'pricing'; return; }
    busy(true);
    try {
      var c = exportCanvas(state.page);
      var blob = await new Promise(function (res) { c.toBlob(res, 'image/png'); });
      var file = null;
      try { file = new File([blob], 'maksal-aktab.png', { type: 'image/png' }); } catch (e) {}
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: state.lang === 'ar' ? 'ورقة مكتوبة بإيد' : 'A handwritten page' });
      } else {
        download(blob, 'maksal-aktab.png');
        setStatus(t('shareFallback'));
      }
    } catch (e) {
    } finally { busy(false); }
  }

  async function exportPdf() {
    if (!state.text.trim()) { setStatus(t('empty'), true); return; }
    busy(true);
    try {
      var items = [];
      var limit = activated() ? pages.length : Math.min(pages.length, FREE_PAGES);
      if (limit < pages.length) setStatus(t('freeLimit'), true);
      for (var i = 0; i < limit; i++) {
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

    $('#fontUploadBtn').addEventListener('click', function () { $('#fontFile').click(); });
    $('#fontFile').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      var st = $('#fontStatus');
      var reader = new FileReader();
      reader.onload = function () {
        var id = 'UserFont' + (userFonts.length + 1) + '_' + Date.now().toString(36);
        try {
          var face = new FontFace(id, reader.result);
          face.load().then(function (loaded) {
            document.fonts.add(loaded);
            var label = file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 28);
            userFonts.push({ id: id, ar: label, en: label, weight: 400 });
            state.arFont = id;
            buildOptions();
            st.textContent = t('fontLoaded', { n: label });
            st.className = 'hint';
            schedule();
          }).catch(function () {
            st.textContent = t('fontBad'); st.className = 'hint err';
          });
        } catch (err) {
          st.textContent = t('fontBad'); st.className = 'hint err';
        }
      };
      reader.readAsArrayBuffer(file);
    });

    $('#arFont').addEventListener('change', function (e) { state.arFont = e.target.value; schedule(); save(); });
    $('#enFont').addEventListener('change', function (e) { state.enFont = e.target.value; schedule(); save(); });
    $('#fontSize').addEventListener('input', function (e) { state.fontSize = +e.target.value; schedule(); save(); });
    $('#tilt').addEventListener('input', function (e) { state.tilt = +e.target.value; schedule(); save(); });
    $('#spacing').addEventListener('input', function (e) { state.spacing = +e.target.value; schedule(); save(); });
    $('#penType').addEventListener('change', function (e) { state.penType = e.target.value; schedule(); save(); });
    $('#headPen').addEventListener('change', function (e) { state.headPen = e.target.value; schedule(); save(); });
    $('#headerOn').addEventListener('change', function (e) {
      state.headerOn = e.target.checked;
      $('#headerFields').hidden = !e.target.checked;
      schedule(); save();
    });
    $('#headerName').addEventListener('input', function (e) { state.headerName = e.target.value; schedule(); save(); });
    $('#headerDate').addEventListener('input', function (e) { state.headerDate = e.target.value; schedule(); save(); });

    $('#prevPage').addEventListener('click', function () { if (state.page > 0) { state.page--; renderPreview(); } });
    $('#nextPage').addEventListener('click', function () { if (state.page < pages.length - 1) { state.page++; renderPreview(); } });

    $('#pngBtn').addEventListener('click', exportPng);
    $('#waBtn').addEventListener('click', shareWhatsapp);
    $('#videoBtn').addEventListener('click', exportVideo);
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
    $('#plansLink').addEventListener('click', function () {});
    $('#codeBtn').addEventListener('click', function () {
      var v = ($('#codeInput').value || '').trim().toUpperCase();
      var st = $('#codeStatus');
      var btn = this;
      if (!/^KH-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(v)) {
        st.textContent = t('codeBad'); st.className = 'hint err'; return;
      }
      btn.disabled = true;
      st.textContent = t('checking'); st.className = 'hint';
      fetch('/api/activate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: v, device: deviceId() })
      }).then(function (r) { return r.json(); }).then(function (r) {
        if (r && r.ok) {
          state.code = v;
          state.activation = { code: v, plan: r.plan, expires: r.expires };
          save();
          st.textContent = t('codeOk') + (r.expires ? ' ' + t('codeUntil') + ' ' + String(r.expires).slice(0, 10) : '');
          st.className = 'hint';
          schedule();
        } else {
          var reason = (r && r.reason) || 'unknown';
          var msg = t('codeBad');
          if (reason === 'expired') msg = t('codeExpired');
          else if (reason === 'device_limit') msg = t('codeDevice');
          else if (reason === 'revoked') msg = t('codeRevoked');
          else if (reason === 'not_configured') msg = t('codeOffline');
          st.textContent = msg; st.className = 'hint err';
        }
      }).catch(function () {
        st.textContent = t('codeOffline'); st.className = 'hint err';
      }).then(function () { btn.disabled = false; });
    });

    window.addEventListener('resize', function () { clearTimeout(window.__rz); window.__rz = setTimeout(renderPreview, 180); });
  }

  async function boot() {
    load();
    bind();
    if (!state.text) state.text = SAMPLE;
    $('#text').value = state.text || '';
    $('#fontSize').value = state.fontSize;
    $('#tilt').value = state.tilt;
    $('#spacing').value = state.spacing;
    $('#headerOn').checked = !!state.headerOn;
    $('#headerFields').hidden = !state.headerOn;
    $('#headerName').value = state.headerName || '';
    $('#headerDate').value = state.headerDate || '';
    applyI18n();
    if (state.code) {
      $('#codeInput').value = state.code;
      $('#codeStatus').textContent = activated() ? t('codeSaved') : t('codeExpired');
    }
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
