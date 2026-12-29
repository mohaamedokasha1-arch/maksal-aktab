/* خطّي — واجهة الاستخدام */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var EXPORT_DPI = 300;
  var FREE_PAGES = 2;
  function accountActive() {
    var a = window.KhattiAccount;
    return !!(a && a.loggedIn && a.active);
  }
  function accountLoggedIn() {
    var a = window.KhattiAccount;
    return !!(a && a.loggedIn);
  }
  function freeLeft() {
    var a = window.KhattiAccount;
    var lim = Number((a && a.freeLimit) || FREE_PAGES);
    var used = a && a.loggedIn ? Number(a.pagesUsed || 0) : 0;
    return Math.max(0, lim - used);
  }
  function activated() {
    return accountActive();
  }
  function legacyActivated() {
    var a = state.activation;
    if (!a || !a.code) return false;
    return !a.expires || Date.now() < Date.parse(a.expires);
  }
  function postPage(count) {
    return fetch('/api/auth', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'page', count: count || 1 })
    }).then(function (r) { return r.json().catch(function () { return { ok: false, reason: 'net' }; }); })
      .catch(function () { return { ok: false, reason: 'net' }; });
  }
  function applyPage(j) {
    var a = window.KhattiAccount;
    if (!a || !j) return;
    var wasLocked = lockedPreview();
    if (j.pagesUsed != null) a.pagesUsed = j.pagesUsed;
    if (j.freeLimit != null) a.freeLimit = j.freeLimit;
    if (j.dayPages != null) a.dayPages = j.dayPages;
    if (j.dailyLimit != null) a.dailyLimit = j.dailyLimit;
    if (j.active != null) a.active = !!j.active;
    window.KhattiAccount = a;
    if (lockedPreview() !== wasLocked) refreshPreviewLock();
  }
  var payNum = null;
  function loadPay() {
    if (payNum) return Promise.resolve(payNum);
    return fetch('/api/config').then(function (r) { return r.json(); }).then(function (c) {
      payNum = (c && c.pay && c.pay.instapay) || '01225990584';
      return payNum;
    }).catch(function () { payNum = '01225990584'; return payNum; });
  }
  function waHref(num) {
    var d = String(num || '').replace(/[^0-9]/g, '');
    if (d.charAt(0) === '0') d = '2' + d;
    var msg = 'السلام عليكم، حوّلت اشتراك مكسل اكتب وبعت صورة التحويل.';
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(msg);
  }
  var siteCfg = null;
  function loadSiteConfig() {
    if (siteCfg) return Promise.resolve(siteCfg);
    return fetch('/api/config').then(function (r) { return r.json(); }).then(function (c) {
      siteCfg = c || {};
      payNum = (siteCfg.pay && siteCfg.pay.instapay) || payNum || '01225990584';
      return siteCfg;
    }).catch(function () { siteCfg = {}; return siteCfg; });
  }

  function money0(n) { try { return Number(n || 0).toLocaleString('en-US'); } catch (e) { return String(n || 0); } }

  // رسالة الحد: الباقات الأول، وبعد ما يختار تظهر خطوات التحويل والكود
  function blockFree() {
    var el = $('#fileStatus');
    if (!el) return;
    el.className = 'hint';
    el.innerHTML = '<div class="limit-box">' +
      '<p class="limit-title">خلصت الصفحتين المجانيتين</p>' +
      '<p class="limit-sub">اختار باقة الأول، وبعدها خطوات التحويل والكود.</p>' +
      '<div class="limit-plans" id="limitPlans"><p class="muted" style="margin:0">بيحمّل الباقات…</p></div>' +
      '<div id="limitPay" hidden></div>' +
      '</div>';

    loadSiteConfig().then(function (cfg) {
      var prices = (cfg && cfg.prices) || {};
      var order = ['month', 'three', 'term'];
      var box = document.querySelector('#limitPlans');
      if (!box) return;
      var keys = order.filter(function (k) { return prices[k]; });
      if (!keys.length) { box.innerHTML = '<a class="btn-acc" href="/pricing">شوف الباقات</a>'; return; }
      box.innerHTML = keys.map(function (k) {
        var it = prices[k];
        return '<button type="button" class="limit-plan" data-plan="' + k + '">' +
          '<b>' + (it.label || k) + '</b><span>' + money0(it.price) + ' جنيه</span></button>';
      }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('[data-plan]'), function (b) {
        b.addEventListener('click', function () {
          var k = b.getAttribute('data-plan');
          var it = prices[k] || {};
          Array.prototype.forEach.call(box.querySelectorAll('.limit-plan'), function (x) { x.classList.remove('is-on'); });
          b.classList.add('is-on');
          showPaySteps(it.label || k, Number(it.price || 0), k);
        });
      });
    });
  }

  function showPaySteps(label, price, planKey) {
    var host = document.querySelector('#limitPay');
    if (!host) return;
    var num = payNum || '01225990584';
    host.hidden = false;
    host.innerHTML =
      '<div class="plan-pick" style="margin:10px 0 8px"><span class="pill accent">الباقة اللي اختارتها: ' + label + ' — ' + money0(price) + ' جنيه</span></div>' +
      '<ol class="pay-steps">' +
        '<li>حوّل على إنستاباي <b class="pay-num">' + num + '</b></li>' +
        '<li>ابعت صورة التحويل على واتساب نفس الرقم</li>' +
        '<li>هيوصلك كود على واتساب</li>' +
        '<li>حط الكود هنا تحت، والاشتراك يفتح على طول</li>' +
      '</ol>' +
      '<a class="btn-wa" id="limitWa" href="' + waHref(num, label) + '" target="_blank" rel="noopener">ابعت التحويل على واتساب</a>' +
      '<div class="code-block">' +
        '<p class="code-title">حط الكود هنا</p>' +
        '<p class="muted" style="margin:0 0 10px">الكود بيوصلك على واتساب بعد التحويل.</p>' +
        '<div class="code-row"><input id="limitCode" type="text" placeholder="MK-XXXX-XXXX" autocomplete="off" spellcheck="false" dir="ltr">' +
        '<button id="limitCodeBtn" type="button" disabled>تفعيل</button></div>' +
        '<div id="limitCodeMsg"></div>' +
      '</div>' +
      '<div class="code-block">' +
        '<p class="code-title">حوّلت ومفيش كود؟</p>' +
        '<p class="muted" style="margin:0 0 10px">اكتب رقم عملية التحويل ورقمك، وهنفعّلك أول ما نتأكد.</p>' +
        '<div class="code-row"><input id="orderRef" type="text" placeholder="رقم عملية التحويل" autocomplete="off" spellcheck="false" dir="ltr"></div>' +
        '<div class="code-row" style="margin-top:8px"><input id="orderPhone" type="tel" placeholder="01xxxxxxxxx" autocomplete="off" spellcheck="false" dir="ltr">' +
        '<button id="orderBtn" type="button" disabled>أنا حوّلت</button></div>' +
        '<div id="orderMsg"></div>' +
      '</div>' +
      '<div class="limit-actions" style="margin-top:10px"><a class="btn-acc" href="/account#subscribe">صفحة حسابي</a></div>';

    var oRef = document.querySelector('#orderRef');
    var oPhone = document.querySelector('#orderPhone');
    var oBtn = document.querySelector('#orderBtn');
    var oMsg = document.querySelector('#orderMsg');
    if (oBtn) {
      var oCheck = function () {
        var r = (oRef.value || '').trim();
        var ph = (oPhone.value || '').replace(/\D/g, '');
        oBtn.disabled = !(r.length >= 4 && ph.length >= 10);
      };
      oRef.addEventListener('input', oCheck);
      oPhone.addEventListener('input', oCheck);
      oBtn.addEventListener('click', function () {
        var ref = (oRef.value || '').trim();
        var phone = (oPhone.value || '').trim();
        oMsg.className = 'hint';
        oMsg.textContent = 'بيبعت…';
        oBtn.disabled = true;
        fetch('/api/auth', {
          method: 'POST', credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'order', plan: planKey || 'month', ref: ref, phone: phone })
        }).then(function (r) { return r.json(); }).then(function (r) {
          if (r && r.ok) {
            oMsg.className = 'hint ok';
            oMsg.textContent = 'طلبك وصل' + (r.duplicate ? ' (عندك طلب مستني بالفعل).' : '.') + ' هنفعّلك أول ما نتأكد التحويل، والكود بيوصلك على واتساب.';
            oBtn.textContent = 'تم الإرسال';
            return;
          }
          oBtn.disabled = false;
          oMsg.className = 'hint bad';
          var rs = (r && r.reason) || '';
          oMsg.textContent = rs === 'ref' ? 'اكتب رقم عملية التحويل.' : (rs === 'phone' ? 'اكتب رقم موبايلك صح.' : 'حصلت مشكلة، جرّب تاني.');
        });
      });
    }

    var input = document.querySelector('#limitCode');
    var btn = document.querySelector('#limitCodeBtn');
    input.addEventListener('input', function () { btn.disabled = input.value.trim().length < 6; });
    btn.addEventListener('click', function () {
      var code = input.value.trim().toUpperCase();
      var msg = document.querySelector('#limitCodeMsg');
      btn.disabled = true; btn.textContent = 'بنفعّل…';
      fetch('/api/auth', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'redeem', code: code })
      }).then(function (r) { return r.json(); }).then(function (r) {
        btn.textContent = 'تفعيل';
        if (r && r.ok) {
          Object.assign(window.KhattiAccount || {}, r.user || {});
          refreshPreviewLock();
          var st = $('#fileStatus');
          if (st) { st.className = 'hint ok'; st.textContent = 'اتفتح: ' + label + ' — كمّل ونزّل براحتك.'; }
          if (window.KhattiAccount && window.KhattiAccount.refreshBell) window.KhattiAccount.refreshBell();
          return;
        }
        btn.disabled = false;
        var reason = (r && r.reason) || '';
        msg.innerHTML = '<div class="note err">' + (
          reason === 'used' ? 'الكود ده مستخدم قبل كده. كلّمنا على واتساب ونجهّزلك واحد جديد.' :
          reason === 'unknown' ? 'الكود مش موجود. راجع الرسالة اللي وصلك.' :
          reason === 'revoked' ? 'الكود ده ملغي. كلّمنا ونجهّزلك واحد جديد.' :
          reason === 'format' ? 'الكود ٨ خانات على الأقل — حروف وأرقام.' :
          'مش قادر أفعّل دلوقتي. جرّب تاني.') + '</div>';
      }).catch(function () {
        btn.disabled = false; btn.textContent = 'تفعيل';
        document.querySelector('#limitCodeMsg').innerHTML = '<div class="note err">مش قادر أوصل للسيرفر. جرّب تاني.</div>';
      });
    });
  }
  function blockDaily(dayPages, dayLimit) {
    var el = $('#fileStatus');
    if (!el) return;
    el.className = 'hint';
    var lim = Number(dayLimit || 70);
    var left = Math.max(0, lim - Number(dayPages || 0));
    var ar = function (n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); };
    el.innerHTML = '<div class="limit-box"><p class="limit-title">وصلت حد النهاردة: ' + ar(lim) + ' صفحة</p>' +
      '<p class="limit-sub">باقي <b>' + ar(left) + '</b> صفحة النهاردة. الحد بيتجدد بكرة الساعة <b>١٢:٠٠ بالليل</b> بتوقيت مصر.</p>' +
      '<div class="limit-actions"><a class="btn-acc" href="/account">صفحة حسابي</a></div></div>';
  }

  // بيرجع {ok:true, n} أو {ok:false, left} — السيرفر هو اللي بيحسب مش المتصفح
  async function reservePage(count) {
    var n = Math.max(1, Number(count || 1));
    if (!accountLoggedIn()) {
      setStatus(t('loginNeeded'), true);
      setTimeout(function () { location.href = '/login?next=' + encodeURIComponent('/'); }, 900);
      return { ok: false, left: 0 };
    }
    var j = await postPage(n);
    applyPage(j);
    if (j && j.ok) return { ok: true, n: n };
    if (j && j.reason === 'daily_limit') {
      blockDaily(Number(j.dayPages || 0), Number(j.dailyLimit || 70));
      return { ok: false, left: 0 };
    }
    if (j && j.reason === 'free_limit') {
      var left = Math.max(0, Number(j.freeLimit || FREE_PAGES) - Number(j.pagesUsed || 0));
      if (left > 0 && n > left) return { ok: false, left: left };
      blockFree();
      return { ok: false, left: 0 };
    }
    setStatus(t('codeOffline'), true);
    return { ok: false, left: 0 };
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
  var tracked = {};
  function track(ev) {
    try {
      if (tracked[ev]) return;
      tracked[ev] = 1;
      var payload = JSON.stringify({ event: ev, device: deviceId() });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/stats', new Blob([payload], { type: 'application/json' }));
      } else {
        fetch('/api/stats', { method: 'POST', headers: { 'content-type': 'application/json' }, body: payload, keepalive: true }).catch(function () {});
      }
    } catch (e) {}
  }
  var state = {
    lang: 'ar', text: '', arFont: 'Playpen Sans Arabic', enFont: 'Mynerve',
    fontSize: 21, paper: 'ruled', pen: 'blue', penType: 'rotring', headPen: 'red', tilt: 0.35, spacing: 1, jitter: 35,
    headerOn: false, headerName: '', headerDate: '', corrections: false,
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
      watchWrite: 'شوفها وهي بتتكتب', jitterLabel: 'اهتزاز الخط',
      copyPrompt: 'انسخ برومبت الحل لـAI', copied: 'البرومبت اتنسخ — الصقه في أي AI وارجع بالناتج هنا.', nothingToCopy: 'اكتب أو الصق النص الأول.',
      step1: '١. الكتابة والملفات', step2: '٢. الخط والورق', step3: '٣. التحميل', step4: '٤. حل الأسايمنت',
      ocrTitle: 'حل الأسايمنت', ocrHint: 'ارفع صورة الأسايمنت (أو PDF)، والأداة تقرا النص وتحطه في خانة الكتابة.', ocrBtn: 'اقرا النص', ocrPick: 'اختار صورة', ocrNoFile: 'مفيش ملف مختار', solveBtn: 'اطلع الحل', useSolveBtn: 'استخدم الحل ده',
      downloadTitle: 'التحميل', downloadHint: 'الملفات بتتنزّل بدقة 300 DPI، من غير علامة مائية.',
      downloadHint2: 'لو الصفحات أكتر من اتنين، التحميل بيطلب كود تفعيل من قسم الأسعار.',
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
      corrections: 'تصحيحات طبيعية (شطب وكوريكتور)', penType: 'نوع القلم', fontUpload: 'ارفع خط من جهازك', fontLoaded: 'الخط اتحمّل: {n}', fontBad: 'الملف مش خط صالح.',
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
      codeOffline: 'مش قادر أوصل للسيرفر دلوقتي. جرّب تاني بعد شوية.', freeLimit: 'خلصت الصفحتين المجانيتين. افتح اشتراكك بكود من صفحة حسابك وكمّل.', loginNeeded: 'اعمل حسابك الأول — أول صفحتين مجانًا على حسابك.',
      footerPlans: 'الأسعار والدفع'
    },
    en: {
      brand: 'Too Lazy to Write', tagline: 'Your notes, in your own hand',
      textTitle: 'Text', textPlaceholder: 'Paste your text here, or upload a PDF or Word file…',
      uploadFile: 'Upload file', trySample: 'Try a sample', clear: 'Clear', dropHere: 'Drop the file here',
      styleTitle: 'Writing style', arFont: 'Arabic font', enFont: 'English font',
      watchWrite: 'Watch it being written', jitterLabel: 'Handwriting wobble',
      copyPrompt: 'Copy AI prompt', copied: 'Prompt copied — paste it in any AI, then bring the answer back here.', nothingToCopy: 'Add some text first.',
      step1: '1. Text & files', step2: '2. Font & paper', step3: '3. Download', step4: '4. Solve assignment',
      ocrTitle: 'Solve assignment', ocrHint: 'Upload a photo of the assignment (or a PDF) and we put the text into the writing box.', ocrBtn: 'Read the text', ocrPick: 'Choose a file', ocrNoFile: 'No file chosen', solveBtn: 'Get the answer', useSolveBtn: 'Use this answer',
      downloadTitle: 'Download', downloadHint: 'Files export at 300 DPI, no watermark.',
      downloadHint2: 'More than 2 pages needs an activation code from the pricing section.',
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
      corrections: 'Natural corrections (strike / white-out)', penType: 'Pen type', fontUpload: 'Upload your own font', fontLoaded: 'Font loaded: {n}', fontBad: 'That file is not a valid font.',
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
      loginNeeded: 'Create your account to download the page — the first two pages are free.',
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
    if (!Khatti.AR_FONTS.some(function (f) { return f.id === state.arFont; })) state.arFont = Khatti.AR_FONTS[0].id;
    if (!Khatti.EN_FONTS.some(function (f) { return f.id === state.enFont; })) state.enFont = Khatti.EN_FONTS[0].id;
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
      pt.value = state.penType || 'rotring';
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
      tilt: state.tilt, spacing: state.spacing, jitter: state.jitter, corrections: state.corrections,
      headerOn: state.headerOn, headerName: state.headerName, headerDate: state.headerDate,
      coverOn: state.coverOn, cover: state.cover
    };
  }
  function pick(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    for (var j = 0; j < userFonts.length; j++) if (userFonts[j].id === id) return userFonts[j];
    return list[0];
  }

  // معاينة مقفولة: خلص الحد المجاني ومش مشترك — علامة مائية + جودة أقل
  function lockedPreview(pageIndex) {
    var a = window.KhattiAccount || {};
    if (a.active) return false;
    if (!a.loggedIn) return false;
    var lim = Number(a.freeLimit || FREE_PAGES);
    var used = Number(a.pagesUsed || 0);
    if (used >= lim) return true;
    return Number(pageIndex || 0) >= lim;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawLock(ctx, cx, cy, size) {
    var bw = size * 1.5, bh = size * 1.15;
    ctx.save();
    ctx.strokeStyle = '#14655a';
    ctx.lineWidth = Math.max(2, size * 0.16);
    ctx.beginPath();
    ctx.arc(cx, cy - bh * 0.25, bw * 0.34, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#14655a';
    roundRect(ctx, cx - bw / 2, cy - bh * 0.25, bw, bh, size * 0.18);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx, cy + bh * 0.22, size * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function watermarkPreview(canvas, ctx) {
    var w = canvas.width, h = canvas.height;
    if (!w || !h) return;
    // غشاوة قوية: تصغير لـ12% وبعدها تكبير مع blur
    var tmp = document.createElement('canvas');
    tmp.width = Math.max(1, Math.round(w * 0.12));
    tmp.height = Math.max(1, Math.round(h * 0.12));
    var tctx = tmp.getContext('2d');
    tctx.drawImage(canvas, 0, 0, tmp.width, tmp.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    try { ctx.filter = 'blur(' + Math.max(4, Math.round(w * 0.012)) + 'px)'; } catch (e) {}
    ctx.drawImage(tmp, 0, 0, w, h);
    try { ctx.filter = 'none'; } catch (e) {}

    var a = window.KhattiAccount || {};
    var line1 = 'maksal-aktab';
    var line2 = String(a.email || '');
    var size = Math.max(11, Math.round(w * 0.030));
    var span = Math.hypot(w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-19 * Math.PI / 180);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var stepY = size * 4.4;
    var stepX = size * 11;
    for (var y = -span / 2; y <= span / 2; y += stepY) {
      var shift = (Math.round(y / stepY) % 2) ? stepX / 2 : 0;
      for (var x = -span / 2; x <= span / 2; x += stepX) {
        ctx.font = '700 ' + size + 'px "IBM Plex Sans Arabic", system-ui, sans-serif';
        ctx.fillStyle = 'rgba(20,101,90,0.22)';
        ctx.fillText(line1, x + shift, y);
        if (line2) {
          ctx.font = '600 ' + Math.round(size * 0.78) + 'px "IBM Plex Sans Arabic", system-ui, sans-serif';
          ctx.fillStyle = 'rgba(20,101,90,0.18)';
          ctx.fillText(line2, x + shift, y + size * 1.25);
        }
      }
    }
    ctx.restore();

    // قفل في وسط الصفحة
    var cx = w / 2, cy = h / 2;
    var pw = Math.round(w * 0.66), ph = Math.round(h * 0.17);
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    roundRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, Math.round(ph * 0.24));
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,101,90,0.30)';
    ctx.lineWidth = Math.max(2, Math.round(w * 0.004));
    ctx.stroke();
    drawLock(ctx, cx, cy - ph * 0.14, Math.round(ph * 0.22));
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#14655a';
    ctx.font = '700 ' + Math.round(ph * 0.19) + 'px "IBM Plex Sans Arabic", system-ui, sans-serif';
    ctx.fillText('مقفولة — اشترك عشان تشوفها', cx, cy + ph * 0.27);
    ctx.restore();
  }

  function refreshPreviewLock() {
    try { renderPreview({ noTrack: true }); } catch (e) {}
  }

  function loadFontFace(f) {
    if (!f || !f.id || !document.fonts) return Promise.resolve();
    try { return document.fonts.load((f.weight || 400) + ' 21px "' + f.id + '"', 'أبجد ABC'); }
    catch (e) { return Promise.resolve(); }
  }
  function renderPreview(opts) {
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
    var locked = lockedPreview(state.page);
    if (locked) watermarkPreview(canvas, ctx);
    var note = $('#wmNote');
    if (note) note.hidden = !locked;
    updatePager();
    if (!(opts && opts.noTrack) && (st.text || '').trim().length > 0) track('generate');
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
    var rp = await reservePage(1);
    if (!rp.ok) return;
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
    var rp = await reservePage(1);
    if (!rp.ok) return;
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
    var rp = await reservePage(1);
    if (!rp.ok) return;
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
    var want = accountActive() ? pages.length : Math.min(pages.length, Math.max(1, freeLeft()));
    var rp = await reservePage(want);
    if (!rp.ok && rp.left > 0) rp = await reservePage(rp.left);
    if (!rp.ok) return;
    var limit = Math.min(pages.length, rp.n);
    busy(true);
    try {
      var items = [];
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

    var jit = $('#jitter');
    if (jit) jit.addEventListener('input', function () { state.jitter = parseInt(jit.value, 10); schedule(); save(); });
    $('#arFont').addEventListener('change', function (e) { state.arFont = e.target.value; schedule(); save(); });
    $('#enFont').addEventListener('change', function (e) { state.enFont = e.target.value; schedule(); save(); });
    $('#fontSize').addEventListener('input', function (e) { state.fontSize = +e.target.value; schedule(); save(); });
    $('#tilt').addEventListener('input', function (e) { state.tilt = +e.target.value; schedule(); save(); });
    $('#spacing').addEventListener('input', function (e) { state.spacing = +e.target.value; schedule(); save(); });
    $('#penType').addEventListener('change', function (e) { state.penType = e.target.value; schedule(); save(); });
    $('#headPen').addEventListener('change', function (e) { state.headPen = e.target.value; schedule(); save(); });
    $('#corrections').addEventListener('change', function (e) { state.corrections = e.target.checked; schedule(); save(); });
    $('#headerOn').addEventListener('change', function (e) {
      state.headerOn = e.target.checked;
      $('#headerFields').hidden = !e.target.checked;
      schedule(); save();
    });
    $('#headerName').addEventListener('input', function (e) { state.headerName = e.target.value; schedule(); save(); });
    $('#headerDate').addEventListener('input', function (e) { state.headerDate = e.target.value; schedule(); save(); });

    $('#prevPage').addEventListener('click', function () { if (state.page > 0) { state.page--; renderPreview(); } });
    $('#nextPage').addEventListener('click', function () { if (state.page < pages.length - 1) { state.page++; renderPreview(); } });

    var pv = $('#page');
    if (pv) {
      pv.setAttribute('draggable', 'false');
      try { pv.style.webkitUserDrag = 'none'; } catch (e) {}
      try { pv.style.webkitTouchCallout = 'none'; } catch (e) {}
      pv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      pv.addEventListener('dragstart', function (e) { e.preventDefault(); });
      pv.addEventListener('selectstart', function (e) { e.preventDefault(); });
    }

    $('#pngBtn').addEventListener('click', exportPng);
    $('#waBtn').addEventListener('click', shareWhatsapp);
    $('#videoBtn').addEventListener('click', exportVideo);

    $('#writeBtn').addEventListener('click', function () {
      var data = pages[state.page];
      var cvs = $('#page');
      if (!data || !window.VideoExport || !VideoExport.frameCanvas) { renderPreview(); return; }
      var ctx = cvs.getContext('2d');
      var dur = 3200, t0 = 0, busyEl = $('#busy');
      if (busyEl) busyEl.hidden = true;
      this.disabled = true;
      var btn = this;
      function step(now) {
        if (!t0) t0 = now;
        var p = Math.min(1, (now - t0) / dur);
        var eased = Math.min(1, Math.max(0, (p - 0.03) / 0.94));
        var c = VideoExport.frameCanvas(buildState(), data, eased);
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, cvs.width, cvs.height);
        ctx.drawImage(c, 0, 0, cvs.width, cvs.height);
        ctx.restore();
        if (p < 1) { requestAnimationFrame(step); }
        else { btn.disabled = false; renderPreview(); }
      }
      requestAnimationFrame(step);
    });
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

    $('#promptBtn').addEventListener('click', function () {
      var st = $('#fileStatus');
      var body = (state.text || '').trim();
      if (!body) { st.textContent = t('nothingToCopy'); st.className = 'hint err'; return; }
      var prompt = 'أنت طالب جامعي. المطلوب منك حل/إجابة المحتوى التالي بأسلوب طبيعي ومختصر، بصياغة طالب مش روبوت، ومن غير مقدمات ولا خاتمة. اكتب الناتج كنص جاهز أنسخه زي ما هو:\n\n' + body;
      function done() { st.textContent = t('copied'); st.className = 'hint ok'; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(prompt).then(done).catch(function () { fallback(); });
      } else { fallback(); }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = prompt; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { st.textContent = t('nothingToCopy'); st.className = 'hint err'; }
        document.body.removeChild(ta);
      }
    });

    var symWrap = $('#symbols');
    if (symWrap) symWrap.addEventListener('click', function (e) {
      var btn = e.target.closest('.sym');
      if (!btn) return;
      var ta = $('#text');
      var ins = btn.getAttribute('data-sym') || '';
      var s0 = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
      var s1 = ta.selectionEnd == null ? s0 : ta.selectionEnd;
      ta.value = ta.value.slice(0, s0) + ins + ta.value.slice(s1);
      ta.focus();
      var caret = s0 + ins.length;
      ta.setSelectionRange(caret, caret);
      ta.dispatchEvent(new Event('input'));
    });

    var stepBtns = document.querySelectorAll('.steps .step');
    function setStep(n) {
      stepBtns.forEach(function (b) {
        var on = b.getAttribute('data-step') === String(n);
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      document.querySelectorAll('.panel .card[data-step]').forEach(function (c2) {
        c2.hidden = c2.getAttribute('data-step') !== String(n);
      });
      document.body.classList.toggle('step3', n === 3);
    }
    stepBtns.forEach(function (b) {
      b.addEventListener('click', function () { setStep(parseInt(b.getAttribute('data-step'), 10)); });
    });
    [['#dlPdf', '#pdfBtn'], ['#dlPng', '#pngBtn'], ['#dlWa', '#waBtn'], ['#dlVideo', '#videoBtn']].forEach(function (pair) {
      var b = $(pair[0]);
      if (b) b.addEventListener('click', function () { var o = $(pair[1]); if (o) o.click(); });
    });
    setStep(1);
    if ($('#plansLink')) $('#plansLink').addEventListener('click', function () {});
    if ($('#codeBtn')) $('#codeBtn').addEventListener('click', function () {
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
    track('visit');
    load();
    if (!Khatti.AR_FONTS.some(function (f) { return f.id === state.arFont; })) state.arFont = Khatti.AR_FONTS[0].id;
    if (!Khatti.EN_FONTS.some(function (f) { return f.id === state.enFont; })) state.enFont = Khatti.EN_FONTS[0].id;
    $('#arFont').value = state.arFont; $('#enFont').value = state.enFont;
    if ($('#jitter')) $('#jitter').value = state.jitter == null ? 60 : state.jitter;
    bind();
    if (!state.text) state.text = SAMPLE;
    $('#text').value = state.text || '';
    $('#fontSize').value = state.fontSize;
    $('#tilt').value = state.tilt;
    $('#spacing').value = state.spacing;
    $('#headerOn').checked = !!state.headerOn;
    $('#corrections').checked = !!state.corrections;
    $('#headerFields').hidden = !state.headerOn;
    $('#headerName').value = state.headerName || '';
    $('#headerDate').value = state.headerDate || '';
    applyI18n();
    if (state.code && $('#codeInput')) {
      $('#codeInput').value = state.code;
      $('#codeStatus').textContent = legacyActivated() ? t('codeSaved') : t('codeExpired');
    }
    document.addEventListener('khatti:account', function () { renderPreview(); });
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

  var OCR_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  function loadTesseract() {
    return new Promise(function (resolve, reject) {
      if (window.Tesseract) return resolve(window.Tesseract);
      var s = document.createElement('script');
      s.src = OCR_CDN;
      s.onload = function () { window.Tesseract ? resolve(window.Tesseract) : reject(new Error('tesseract')); };
      s.onerror = function () { reject(new Error('cdn')); };
      document.head.appendChild(s);
    });
  }
  function goWrite() {
    var b = document.querySelector('.steps button[data-step="1"]');
    if (b) b.click();
  }
  function ocrSay(msg, err) {
    var el = $('#ocrStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = err ? '#b3261e' : '';
  }
  function imgToDataUrl(file, maxSide) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var scale = Math.min(1, (maxSide || 1400) / Math.max(img.width, img.height));
          var c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          var cx = c.getContext('2d');
          cx.fillStyle = '#fff';
          cx.fillRect(0, 0, c.width, c.height);
          cx.drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          resolve(c.toDataURL('image/jpeg', 0.88));
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image')); };
      img.src = url;
    });
  }
  async function visionOcr(file) {
    var dataUrl = await imgToDataUrl(file, 1400);
    var r = await fetch('/api/ocr', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ image: dataUrl })
    });
    var j = await r.json().catch(function () { return {}; });
    if (!j.ok || !j.text) throw new Error(j.reason || 'vision');
    return j.text;
  }
  async function runOcr() {
    var input = $('#ocrFile');
    var f = input && input.files && input.files[0];
    if (!f) { ocrSay('اختار صورة أو PDF الأول.', true); return; }
    var btn = $('#ocrBtn');
    if (btn) btn.disabled = true;
    try {
      if (/pdf$/i.test(f.name) || f.type === 'application/pdf') {
        ocrSay('بقرا نص الـPDF…');
        var txt = (await Extract.fromFile(f) || '').trim();
        if (txt.length < 20) {
          ocrSay('الـPDF ده صور مش نص. صوّره أو ارفع صورة منه.', true);
          return;
        }
        var el0 = $('#text'); el0.value = txt; el0.dispatchEvent(new Event('input'));
        ocrSay('اتقرا ' + txt.length + ' حرف من الـPDF. راجع النص في خطوة الكتابة.');
        goWrite();
        return;
      }
      var visionText = '';
      try {
        ocrSay('بقرا الصورة بالـAI…');
        visionText = (await visionOcr(f) || '').trim();
      } catch (e) {
        visionText = '';
      }
      if (visionText.length >= 5) {
        var elv = $('#text');
        elv.value = visionText;
        elv.dispatchEvent(new Event('input'));
        ocrSay('اتقرا ' + visionText.length + ' حرف بالـAI. راجع النص في خطوة الكتابة قبل التحميل.');
        goWrite();
        return;
      }
      ocrSay('الـAI مقراش نص واضح، بجرّب القارئ العادي… (أول مرة بتنزّل ~٥ ميجا)');
      var T = await loadTesseract();
      var worker = await T.createWorker('ara+eng', 1, {
        logger: function (m) {
          if (m && m.status === 'recognizing text') ocrSay('بقرا الصورة… ' + Math.round((m.progress || 0) * 100) + '%');
        }
      });
      var res = await worker.recognize(f);
      await worker.terminate();
      var text = ((res && res.data && res.data.text) || '').replace(/\n{3,}/g, '\n\n').trim();
      if (text.length < 5) { ocrSay('مقدرتش أقرا نص واضح. جرّب صورة أوضح وإضاءة أحسن.', true); return; }
      var el = $('#text');
      el.value = text;
      el.dispatchEvent(new Event('input'));
      ocrSay('اتقرا ' + text.length + ' حرف. راجع النص في خطوة الكتابة قبل التحميل.');
      goWrite();
    } catch (e) {
      ocrSay('حصلت مشكلة في القراءة: ' + ((e && e.message) || e), true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }
  function solveSay(msg, err) {
    var el = $('#solveStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = err ? '#b3261e' : '';
  }
  async function runSolve() {
    var text = ($('#text').value || '').trim();
    if (text.length < 10) { solveSay('اقرا صورة الأسايمنت الأول (أو اكتب السؤال) وبعدين اطلب الحل.', true); return; }
    var btn = $('#solveBtn');
    if (btn) btn.disabled = true;
    solveSay('بجهّز الحل… ممكن ياخد نص دقيقة.');
    try {
      var r = await fetch('/api/solve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: text })
      });
      var j = await r.json().catch(function () { return {}; });
      if (!j.ok) {
        var msg = j.reason === 'ai_not_configured' ? 'خدمة الحل مش متفعّلة على السيرفر لسه.'
          : j.reason === 'too_short' ? 'النص قصير جدًا.'
          : 'معرفتش أطلع الحل دلوقتي، جرّب تاني.';
        solveSay(msg, true);
        return;
      }
      var out = $('#solveOut');
      out.value = j.answer;
      out.hidden = false;
      var use = $('#useSolveBtn');
      if (use) use.hidden = false;
      solveSay('الحل جاهز تحت — راجعه وبعدين دوس «استخدم الحل ده».');
    } catch (e) {
      solveSay('حصلت مشكلة في الاتصال.', true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }
  document.addEventListener('DOMContentLoaded', function () {
    var pick = $('#ocrPick'), fileEl = $('#ocrFile'), nameEl = $('#ocrFileName');
    if (pick && fileEl) {
      pick.addEventListener('click', function () { fileEl.click(); });
      fileEl.addEventListener('change', function () {
        var f = fileEl.files && fileEl.files[0];
        if (nameEl) nameEl.textContent = f ? f.name : (state.lang === 'en' ? 'No file chosen' : 'مفيش ملف مختار');
      });
    }
    var b = $('#solveBtn');
    if (b) b.addEventListener('click', runSolve);
    var u = $('#useSolveBtn');
    if (u) u.addEventListener('click', function () {
      var out = $('#solveOut');
      if (!out || !out.value) return;
      var el = $('#text');
      el.value = out.value;
      el.dispatchEvent(new Event('input'));
      solveSay('الحل اتحط في خانة الكتابة.');
      goWrite();
    });
  });

  document.addEventListener('DOMContentLoaded', function () {
    var b = $('#ocrBtn');
    if (b) b.addEventListener('click', runOcr);
  });

  document.addEventListener('DOMContentLoaded', boot);
})();
/**
 * Minified by jsDelivr using Terser v5.19.2.
 * Original file: /npm/mp4-muxer@5.1.5/build/mp4-muxer.js
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
"use strict";var Mp4Muxer=(()=>{var e=Object.defineProperty,t=Object.getOwnPropertyDescriptor,i=Object.getOwnPropertyNames,s=Object.prototype.hasOwnProperty,a=(e,t,i)=>{if(!t.has(e))throw TypeError("Cannot "+i)},r=(e,t,i)=>(a(e,t,"read from private field"),i?i.call(e):t.get(e)),n=(e,t,i)=>{if(t.has(e))throw TypeError("Cannot add the same private member more than once");t instanceof WeakSet?t.add(e):t.set(e,i)},o=(e,t,i,s)=>(a(e,t,"write to private field"),s?s.call(e,i):t.set(e,i),i),h=(e,t,i)=>(a(e,t,"access private method"),i),l={};((t,i)=>{for(var s in i)e(t,s,{get:i[s],enumerable:!0})})(l,{ArrayBufferTarget:()=>Me,FileSystemWritableFileStreamTarget:()=>Oe,Muxer:()=>It,StreamTarget:()=>We});var d,f,u,m,p,c,w,g,b=new Uint8Array(8),y=new DataView(b.buffer),k=e=>[(e%256+256)%256],T=e=>(y.setUint16(0,e,!1),[b[0],b[1]]),C=e=>(y.setUint32(0,e,!1),[b[1],b[2],b[3]]),v=e=>(y.setUint32(0,e,!1),[b[0],b[1],b[2],b[3]]),S=e=>(y.setUint32(0,Math.floor(e/2**32),!1),y.setUint32(4,e,!1),[b[0],b[1],b[2],b[3],b[4],b[5],b[6],b[7]]),x=e=>(y.setInt16(0,256*e,!1),[b[0],b[1]]),z=e=>(y.setInt32(0,65536*e,!1),[b[0],b[1],b[2],b[3]]),E=e=>(y.setInt32(0,2**30*e,!1),[b[0],b[1],b[2],b[3]]),A=(e,t=!1)=>{let i=Array(e.length).fill(null).map(((t,i)=>e.charCodeAt(i)));return t&&i.push(0),i},M=e=>e&&e[e.length-1],W=e=>{let t;for(let i of e)(!t||i.presentationTimestamp>t.presentationTimestamp)&&(t=i);return t},O=(e,t,i=!0)=>{let s=e*t;return i?Math.round(s):s},B=e=>{let t=e*(Math.PI/180),i=Math.cos(t),s=Math.sin(t);return[i,s,0,-s,i,0,0,0,1]},U=B(0),j=e=>[z(e[0]),z(e[1]),E(e[2]),z(e[3]),z(e[4]),E(e[5]),z(e[6]),z(e[7]),E(e[8])],D=e=>e?"object"!=typeof e?e:Array.isArray(e)?e.map(D):Object.fromEntries(Object.entries(e).map((([e,t])=>[e,D(t)]))):e,R=e=>e>=0&&e<2**32,I=(e,t,i)=>({type:e,contents:t&&new Uint8Array(t.flat(10)),children:i}),N=(e,t,i,s,a)=>I(e,[k(t),C(i),s??[]],a),V=e=>({type:"mdat",largeSize:e}),L=(e,t,i=!1)=>I("moov",null,[F(t,e),...e.map((e=>$(e,t))),i?me(e):null]),F=(e,t)=>{let i=O(Math.max(0,...t.filter((e=>e.samples.length>0)).map((e=>{const t=W(e.samples);return t.presentationTimestamp+t.duration}))),Ut),s=Math.max(...t.map((e=>e.id)))+1,a=!R(e)||!R(i),r=a?S:v;return N("mvhd",+a,0,[r(e),r(e),v(Ut),r(i),z(1),x(1),Array(10).fill(0),j(U),Array(24).fill(0),v(s)])},$=(e,t)=>I("trak",null,[P(e,t),H(e,t)]),P=(e,t)=>{let i,s=W(e.samples),a=O(s?s.presentationTimestamp+s.duration:0,Ut),r=!R(t)||!R(a),n=r?S:v;return i="video"===e.info.type?"number"==typeof e.info.rotation?B(e.info.rotation):e.info.rotation:U,N("tkhd",+r,3,[n(t),n(t),v(e.id),v(0),n(a),Array(8).fill(0),T(0),T(0),x("audio"===e.info.type?1:0),T(0),j(i),z("video"===e.info.type?e.info.width:0),z("video"===e.info.type?e.info.height:0)])},H=(e,t)=>I("mdia",null,[_(e,t),q("video"===e.info.type?"vide":"soun"),G(e)]),_=(e,t)=>{let i=W(e.samples),s=O(i?i.presentationTimestamp+i.duration:0,e.timescale),a=!R(t)||!R(s),r=a?S:v;return N("mdhd",+a,0,[r(t),r(t),v(e.timescale),r(s),T(21956),T(0)])},q=e=>N("hdlr",0,0,[A("mhlr"),A(e),v(0),v(0),v(0),A("mp4-muxer-hdlr",!0)]),G=e=>I("minf",null,["video"===e.info.type?J():K(),Q(),Z(e)]),J=()=>N("vmhd",0,1,[T(0),T(0),T(0),T(0)]),K=()=>N("smhd",0,0,[T(0),T(0)]),Q=()=>I("dinf",null,[X()]),X=()=>N("dref",0,0,[v(1)],[Y()]),Y=()=>N("url ",0,1),Z=e=>{const t=e.compositionTimeOffsetTable.length>1||e.compositionTimeOffsetTable.some((e=>0!==e.sampleCompositionTimeOffset));return I("stbl",null,[ee(e),oe(e),he(e),le(e),de(e),fe(e),t?ue(e):null])},ee=e=>N("stsd",0,0,[v(1)],["video"===e.info.type?te(Se[e.info.codec],e):ne(ze[e.info.codec],e)]),te=(e,t)=>{return I(e,[Array(6).fill(0),T(1),T(0),T(0),Array(12).fill(0),T(t.info.width),T(t.info.height),v(4718592),v(4718592),v(0),T(1),Array(32).fill(0),T(24),(i=65535,y.setInt16(0,i,!1),[b[0],b[1]])],[xe[t.info.codec](t),t.info.decoderConfig.colorSpace?re(t):null]);var i},ie={bt709:1,bt470bg:5,smpte170m:6},se={bt709:1,smpte170m:6,"iec61966-2-1":13},ae={rgb:0,bt709:1,bt470bg:5,smpte170m:6},re=e=>I("colr",[A("nclx"),T(ie[e.info.decoderConfig.colorSpace.primaries]),T(se[e.info.decoderConfig.colorSpace.transfer]),T(ae[e.info.decoderConfig.colorSpace.matrix]),k((e.info.decoderConfig.colorSpace.fullRange?1:0)<<7)]),ne=(e,t)=>I(e,[Array(6).fill(0),T(1),T(0),T(0),v(0),T(t.info.numberOfChannels),T(16),T(0),T(0),z(t.info.sampleRate)],[Ee[t.info.codec](t)]),oe=e=>N("stts",0,0,[v(e.timeToSampleTable.length),e.timeToSampleTable.map((e=>[v(e.sampleCount),v(e.sampleDelta)]))]),he=e=>{if(e.samples.every((e=>"key"===e.type)))return null;let t=[...e.samples.entries()].filter((([,e])=>"key"===e.type));return N("stss",0,0,[v(t.length),t.map((([e])=>v(e+1)))])},le=e=>N("stsc",0,0,[v(e.compactlyCodedChunkTable.length),e.compactlyCodedChunkTable.map((e=>[v(e.firstChunk),v(e.samplesPerChunk),v(1)]))]),de=e=>N("stsz",0,0,[v(0),v(e.samples.length),e.samples.map((e=>v(e.size)))]),fe=e=>e.finalizedChunks.length>0&&M(e.finalizedChunks).offset>=2**32?N("co64",0,0,[v(e.finalizedChunks.length),e.finalizedChunks.map((e=>S(e.offset)))]):N("stco",0,0,[v(e.finalizedChunks.length),e.finalizedChunks.map((e=>v(e.offset)))]),ue=e=>N("ctts",0,0,[v(e.compositionTimeOffsetTable.length),e.compositionTimeOffsetTable.map((e=>[v(e.sampleCount),v(e.sampleCompositionTimeOffset)]))]),me=e=>I("mvex",null,e.map(pe)),pe=e=>N("trex",0,0,[v(e.id),v(1),v(0),v(0),v(0)]),ce=(e,t)=>I("moof",null,[we(e),...t.map(be)]),we=e=>N("mfhd",0,0,[v(e)]),ge=e=>{let t=0,i=0,s="delta"===e.type;return i|=+s,t|=s?1:2,0|(t<<24|i<<16)},be=e=>I("traf",null,[ye(e),ke(e),Te(e)]),ye=e=>{let t=0;t|=8,t|=16,t|=32,t|=131072;let i=e.currentChunk.samples[1]??e.currentChunk.samples[0],s={duration:i.timescaleUnitsToNextSample,size:i.size,flags:ge(i)};return N("tfhd",0,131128,[v(e.id),v(s.duration),v(s.size),v(s.flags)])},ke=e=>N("tfdt",1,0,[S(O(e.currentChunk.startTimestamp,e.timescale))]),Te=e=>{let t=e.currentChunk.samples.map((e=>e.timescaleUnitsToNextSample)),i=e.currentChunk.samples.map((e=>e.size)),s=e.currentChunk.samples.map(ge),a=e.currentChunk.samples.map((t=>O(t.presentationTimestamp-t.decodeTimestamp,e.timescale))),r=new Set(t),n=new Set(i),o=new Set(s),h=new Set(a),l=2===o.size&&s[0]!==s[1],d=r.size>1,f=n.size>1,u=!l&&o.size>1,m=h.size>1||[...h].some((e=>0!==e)),p=0;return p|=1,p|=4*+l,p|=256*+d,p|=512*+f,p|=1024*+u,p|=2048*+m,N("trun",1,p,[v(e.currentChunk.samples.length),v(e.currentChunk.offset-e.currentChunk.moofOffset||0),l?v(s[0]):[],e.currentChunk.samples.map(((e,r)=>{return[d?v(t[r]):[],f?v(i[r]):[],u?v(s[r]):[],m?(n=a[r],y.setInt32(0,n,!1),[b[0],b[1],b[2],b[3]]):[]];var n}))])},Ce=(e,t)=>N("tfra",1,0,[v(e.id),v(63),v(e.finalizedChunks.length),e.finalizedChunks.map((i=>[S(O(i.startTimestamp,e.timescale)),S(i.moofOffset),v(t+1),v(1),v(1)]))]),ve=()=>N("mfro",0,0,[v(0)]),Se={avc:"avc1",hevc:"hvc1",vp9:"vp09",av1:"av01"},xe={avc:e=>e.info.decoderConfig&&I("avcC",[...new Uint8Array(e.info.decoderConfig.description)]),hevc:e=>e.info.decoderConfig&&I("hvcC",[...new Uint8Array(e.info.decoderConfig.description)]),vp9:e=>{if(!e.info.decoderConfig)return null;let t=e.info.decoderConfig;if(!t.colorSpace)throw new Error("'colorSpace' is required in the decoder config for VP9.");let i=t.codec.split("."),s=Number(i[1]),a=Number(i[2]),r=0+(Number(i[3])<<4)+Number(t.colorSpace.fullRange);return N("vpcC",1,0,[k(s),k(a),k(r),k(2),k(2),k(2),T(0)])},av1:()=>I("av1C",[129,0,0,0])},ze={aac:"mp4a",opus:"Opus"},Ee={aac:e=>{let t=new Uint8Array(e.info.decoderConfig.description);return N("esds",0,0,[v(58753152),k(32+t.byteLength),T(1),k(0),v(75530368),k(18+t.byteLength),k(64),k(21),C(0),v(130071),v(130071),v(92307584),k(t.byteLength),...t,v(109084800),k(1),k(2)])},opus:e=>{let t=3840,i=0;const s=e.info.decoderConfig?.description;if(s){if(s.byteLength<18)throw new TypeError("Invalid decoder description provided for Opus; must be at least 18 bytes long.");const e=ArrayBuffer.isView(s)?new DataView(s.buffer,s.byteOffset,s.byteLength):new DataView(s);t=e.getUint16(10,!0),i=e.getInt16(14,!0)}return I("dOps",[k(0),k(e.info.numberOfChannels),T(t),v(e.info.sampleRate),x(i),k(0)])}},Ae=(Symbol("isTarget"),class{}),Me=class extends Ae{constructor(){super(...arguments),this.buffer=null}},We=class extends Ae{constructor(e){if(super(),this.options=e,"object"!=typeof e)throw new TypeError("StreamTarget requires an options object to be passed to its constructor.");if(e.onData){if("function"!=typeof e.onData)throw new TypeError("options.onData, when provided, must be a function.");if(e.onData.length<2)throw new TypeError("options.onData, when provided, must be a function that takes in at least two arguments (data and position). Ignoring the position argument, which specifies the byte offset at which the data is to be written, can lead to broken outputs.")}if(void 0!==e.chunked&&"boolean"!=typeof e.chunked)throw new TypeError("options.chunked, when provided, must be a boolean.");if(void 0!==e.chunkSize&&(!Number.isInteger(e.chunkSize)||e.chunkSize<=0))throw new TypeError("options.chunkSize, when provided, must be a positive integer.")}},Oe=class extends Ae{constructor(e,t){if(super(),this.stream=e,this.options=t,!(e instanceof FileSystemWritableFileStream))throw new TypeError("FileSystemWritableFileStreamTarget requires a FileSystemWritableFileStream instance.");if(void 0!==t&&"object"!=typeof t)throw new TypeError("FileSystemWritableFileStreamTarget's options, when provided, must be an object.");if(t&&void 0!==t.chunkSize&&(!Number.isInteger(t.chunkSize)||t.chunkSize<=0))throw new TypeError("options.chunkSize, when provided, must be a positive integer")}},Be=class{constructor(){this.pos=0,n(this,d,new Uint8Array(8)),n(this,f,new DataView(r(this,d).buffer)),this.offsets=new WeakMap}seek(e){this.pos=e}writeU32(e){r(this,f).setUint32(0,e,!1),this.write(r(this,d).subarray(0,4))}writeU64(e){r(this,f).setUint32(0,Math.floor(e/2**32),!1),r(this,f).setUint32(4,e,!1),this.write(r(this,d).subarray(0,8))}writeAscii(e){for(let t=0;t<e.length;t++)r(this,f).setUint8(t%8,e.charCodeAt(t)),t%8==7&&this.write(r(this,d));e.length%8!=0&&this.write(r(this,d).subarray(0,e.length%8))}writeBox(e){if(this.offsets.set(e,this.pos),e.contents&&!e.children)this.writeBoxHeader(e,e.size??e.contents.byteLength+8),this.write(e.contents);else{let t=this.pos;if(this.writeBoxHeader(e,0),e.contents&&this.write(e.contents),e.children)for(let t of e.children)t&&this.writeBox(t);let i=this.pos,s=e.size??i-t;this.seek(t),this.writeBoxHeader(e,s),this.seek(i)}}writeBoxHeader(e,t){this.writeU32(e.largeSize?1:t),this.writeAscii(e.type),e.largeSize&&this.writeU64(t)}measureBoxHeader(e){return 8+(e.largeSize?8:0)}patchBox(e){let t=this.pos;this.seek(this.offsets.get(e)),this.writeBox(e),this.seek(t)}measureBox(e){if(e.contents&&!e.children){return this.measureBoxHeader(e)+e.contents.byteLength}{let t=this.measureBoxHeader(e);if(e.contents&&(t+=e.contents.byteLength),e.children)for(let i of e.children)i&&(t+=this.measureBox(i));return t}}};d=new WeakMap,f=new WeakMap;var Ue,je,De=class extends Be{constructor(e){super(),n(this,w),n(this,u,void 0),n(this,m,new ArrayBuffer(65536)),n(this,p,new Uint8Array(r(this,m))),n(this,c,0),o(this,u,e)}write(e){h(this,w,g).call(this,this.pos+e.byteLength),r(this,p).set(e,this.pos),this.pos+=e.byteLength,o(this,c,Math.max(r(this,c),this.pos))}finalize(){h(this,w,g).call(this,this.pos),r(this,u).buffer=r(this,m).slice(0,Math.max(r(this,c),this.pos))}};u=new WeakMap,m=new WeakMap,p=new WeakMap,c=new WeakMap,w=new WeakSet,g=function(e){let t=r(this,m).byteLength;for(;t<e;)t*=2;if(t===r(this,m).byteLength)return;let i=new ArrayBuffer(t),s=new Uint8Array(i);s.set(r(this,p),0),o(this,m,i),o(this,p,s)};var Re=class extends Be{constructor(e){super(),n(this,Ue,void 0),n(this,je,[]),o(this,Ue,e)}write(e){r(this,je).push({data:e.slice(),start:this.pos}),this.pos+=e.byteLength}flush(){if(0===r(this,je).length)return;let e=[],t=[...r(this,je)].sort(((e,t)=>e.start-t.start));e.push({start:t[0].start,size:t[0].data.byteLength});for(let i=1;i<t.length;i++){let s=e[e.length-1],a=t[i];a.start<=s.start+s.size?s.size=Math.max(s.size,a.start+a.data.byteLength-s.start):e.push({start:a.start,size:a.data.byteLength})}for(let t of e){t.data=new Uint8Array(t.size);for(let e of r(this,je))t.start<=e.start&&e.start<t.start+t.size&&t.data.set(e.data,e.start-t.start);r(this,Ue).options.onData?.(t.data,t.start)}r(this,je).length=0}finalize(){}};Ue=new WeakMap,je=new WeakMap;var Ie,Ne,Ve,Le,Fe,$e,Pe,He,_e,qe,Ge,Je=class extends Be{constructor(e){if(super(),n(this,Le),n(this,$e),n(this,He),n(this,qe),n(this,Ie,void 0),n(this,Ne,void 0),n(this,Ve,[]),o(this,Ie,e),o(this,Ne,e.options?.chunkSize??16777216),!Number.isInteger(r(this,Ne))||r(this,Ne)<1024)throw new Error("Invalid StreamTarget options: chunkSize must be an integer not smaller than 1024.")}write(e){h(this,Le,Fe).call(this,e,this.pos),h(this,qe,Ge).call(this),this.pos+=e.byteLength}finalize(){h(this,qe,Ge).call(this,!0)}};Ie=new WeakMap,Ne=new WeakMap,Ve=new WeakMap,Le=new WeakSet,Fe=function(e,t){let i=r(this,Ve).findIndex((e=>e.start<=t&&t<e.start+r(this,Ne)));-1===i&&(i=h(this,He,_e).call(this,t));let s=r(this,Ve)[i],a=t-s.start,n=e.subarray(0,Math.min(r(this,Ne)-a,e.byteLength));s.data.set(n,a);let o={start:a,end:a+n.byteLength};if(h(this,$e,Pe).call(this,s,o),0===s.written[0].start&&s.written[0].end===r(this,Ne)&&(s.shouldFlush=!0),r(this,Ve).length>2){for(let e=0;e<r(this,Ve).length-1;e++)r(this,Ve)[e].shouldFlush=!0;h(this,qe,Ge).call(this)}n.byteLength<e.byteLength&&h(this,Le,Fe).call(this,e.subarray(n.byteLength),t+n.byteLength)},$e=new WeakSet,Pe=function(e,t){let i=0,s=e.written.length-1,a=-1;for(;i<=s;){let r=Math.floor(i+(s-i+1)/2);e.written[r].start<=t.start?(i=r+1,a=r):s=r-1}for(e.written.splice(a+1,0,t),(-1===a||e.written[a].end<t.start)&&a++;a<e.written.length-1&&e.written[a].end>=e.written[a+1].start;)e.written[a].end=Math.max(e.written[a].end,e.written[a+1].end),e.written.splice(a+1,1)},He=new WeakSet,_e=function(e){let t={start:Math.floor(e/r(this,Ne))*r(this,Ne),data:new Uint8Array(r(this,Ne)),written:[],shouldFlush:!1};return r(this,Ve).push(t),r(this,Ve).sort(((e,t)=>e.start-t.start)),r(this,Ve).indexOf(t)},qe=new WeakSet,Ge=function(e=!1){for(let t=0;t<r(this,Ve).length;t++){let i=r(this,Ve)[t];if(i.shouldFlush||e){for(let e of i.written)r(this,Ie).options.onData?.(i.data.subarray(e.start,e.end),i.start+e.start);r(this,Ve).splice(t--,1)}}};var Ke,Qe,Xe,Ye,Ze,et,tt,it,st,at,rt,nt,ot,ht,lt,dt,ft,ut,mt,pt,ct,wt,gt,bt,yt,kt,Tt,Ct,vt,St,xt,zt,Et,At,Mt,Wt,Ot,Bt=class extends Je{constructor(e){super(new We({onData:(t,i)=>e.stream.write({type:"write",data:t,position:i}),chunkSize:e.options?.chunkSize}))}},Ut=1e3,jt=["avc","hevc","vp9","av1"],Dt=["aac","opus"],Rt=["strict","offset","cross-track-offset"],It=class{constructor(e){if(n(this,ot),n(this,lt),n(this,ft),n(this,mt),n(this,ct),n(this,gt),n(this,yt),n(this,Tt),n(this,vt),n(this,xt),n(this,Et),n(this,Mt),n(this,Ke,void 0),n(this,Qe,void 0),n(this,Xe,void 0),n(this,Ye,void 0),n(this,Ze,null),n(this,et,null),n(this,tt,Math.floor(Date.now()/1e3)+2082844800),n(this,it,[]),n(this,st,1),n(this,at,[]),n(this,rt,[]),n(this,nt,!1),h(this,ot,ht).call(this,e),e.video=D(e.video),e.audio=D(e.audio),e.fastStart=D(e.fastStart),this.target=e.target,o(this,Ke,{firstTimestampBehavior:"strict",...e}),e.target instanceof Me)o(this,Qe,new De(e.target));else if(e.target instanceof We)o(this,Qe,e.target.options?.chunked?new Je(e.target):new Re(e.target));else{if(!(e.target instanceof Oe))throw new Error(`Invalid target: ${e.target}`);o(this,Qe,new Bt(e.target))}h(this,mt,pt).call(this),h(this,lt,dt).call(this)}addVideoChunk(e,t,i,s){if(!(e instanceof EncodedVideoChunk))throw new TypeError("addVideoChunk's first argument (sample) must be of type EncodedVideoChunk.");if(t&&"object"!=typeof t)throw new TypeError("addVideoChunk's second argument (meta), when provided, must be an object.");if(void 0!==i&&(!Number.isFinite(i)||i<0))throw new TypeError("addVideoChunk's third argument (timestamp), when provided, must be a non-negative real number.");if(void 0!==s&&!Number.isFinite(s))throw new TypeError("addVideoChunk's fourth argument (compositionTimeOffset), when provided, must be a real number.");let a=new Uint8Array(e.byteLength);e.copyTo(a),this.addVideoChunkRaw(a,e.type,i??e.timestamp,e.duration,t,s)}addVideoChunkRaw(e,t,i,s,a,n){if(!(e instanceof Uint8Array))throw new TypeError("addVideoChunkRaw's first argument (data) must be an instance of Uint8Array.");if("key"!==t&&"delta"!==t)throw new TypeError("addVideoChunkRaw's second argument (type) must be either 'key' or 'delta'.");if(!Number.isFinite(i)||i<0)throw new TypeError("addVideoChunkRaw's third argument (timestamp) must be a non-negative real number.");if(!Number.isFinite(s)||s<0)throw new TypeError("addVideoChunkRaw's fourth argument (duration) must be a non-negative real number.");if(a&&"object"!=typeof a)throw new TypeError("addVideoChunkRaw's fifth argument (meta), when provided, must be an object.");if(void 0!==n&&!Number.isFinite(n))throw new TypeError("addVideoChunkRaw's sixth argument (compositionTimeOffset), when provided, must be a real number.");if(h(this,Mt,Wt).call(this),!r(this,Ke).video)throw new Error("No video track declared.");if("object"==typeof r(this,Ke).fastStart&&r(this,Ze).samples.length===r(this,Ke).fastStart.expectedVideoChunks)throw new Error(`Cannot add more video chunks than specified in 'fastStart' (${r(this,Ke).fastStart.expectedVideoChunks}).`);let o=h(this,gt,bt).call(this,r(this,Ze),e,t,i,s,a,n);if("fragmented"===r(this,Ke).fastStart&&r(this,et)){for(;r(this,rt).length>0&&r(this,rt)[0].decodeTimestamp<=o.decodeTimestamp;){let e=r(this,rt).shift();h(this,yt,kt).call(this,r(this,et),e)}o.decodeTimestamp<=r(this,et).lastDecodeTimestamp?h(this,yt,kt).call(this,r(this,Ze),o):r(this,at).push(o)}else h(this,yt,kt).call(this,r(this,Ze),o)}addAudioChunk(e,t,i){if(!(e instanceof EncodedAudioChunk))throw new TypeError("addAudioChunk's first argument (sample) must be of type EncodedAudioChunk.");if(t&&"object"!=typeof t)throw new TypeError("addAudioChunk's second argument (meta), when provided, must be an object.");if(void 0!==i&&(!Number.isFinite(i)||i<0))throw new TypeError("addAudioChunk's third argument (timestamp), when provided, must be a non-negative real number.");let s=new Uint8Array(e.byteLength);e.copyTo(s),this.addAudioChunkRaw(s,e.type,i??e.timestamp,e.duration,t)}addAudioChunkRaw(e,t,i,s,a){if(!(e instanceof Uint8Array))throw new TypeError("addAudioChunkRaw's first argument (data) must be an instance of Uint8Array.");if("key"!==t&&"delta"!==t)throw new TypeError("addAudioChunkRaw's second argument (type) must be either 'key' or 'delta'.");if(!Number.isFinite(i)||i<0)throw new TypeError("addAudioChunkRaw's third argument (timestamp) must be a non-negative real number.");if(!Number.isFinite(s)||s<0)throw new TypeError("addAudioChunkRaw's fourth argument (duration) must be a non-negative real number.");if(a&&"object"!=typeof a)throw new TypeError("addAudioChunkRaw's fifth argument (meta), when provided, must be an object.");if(h(this,Mt,Wt).call(this),!r(this,Ke).audio)throw new Error("No audio track declared.");if("object"==typeof r(this,Ke).fastStart&&r(this,et).samples.length===r(this,Ke).fastStart.expectedAudioChunks)throw new Error(`Cannot add more audio chunks than specified in 'fastStart' (${r(this,Ke).fastStart.expectedAudioChunks}).`);let n=h(this,gt,bt).call(this,r(this,et),e,t,i,s,a);if("fragmented"===r(this,Ke).fastStart&&r(this,Ze)){for(;r(this,at).length>0&&r(this,at)[0].decodeTimestamp<=n.decodeTimestamp;){let e=r(this,at).shift();h(this,yt,kt).call(this,r(this,Ze),e)}n.decodeTimestamp<=r(this,Ze).lastDecodeTimestamp?h(this,yt,kt).call(this,r(this,et),n):r(this,rt).push(n)}else h(this,yt,kt).call(this,r(this,et),n)}finalize(){if(r(this,nt))throw new Error("Cannot finalize a muxer more than once.");if("fragmented"===r(this,Ke).fastStart){for(let e of r(this,at))h(this,yt,kt).call(this,r(this,Ze),e);for(let e of r(this,rt))h(this,yt,kt).call(this,r(this,et),e);h(this,xt,zt).call(this,!1)}else r(this,Ze)&&h(this,vt,St).call(this,r(this,Ze)),r(this,et)&&h(this,vt,St).call(this,r(this,et));let e=[r(this,Ze),r(this,et)].filter(Boolean);if("in-memory"===r(this,Ke).fastStart){let t;for(let i=0;i<2;i++){let i=L(e,r(this,tt)),s=r(this,Qe).measureBox(i);t=r(this,Qe).measureBox(r(this,Ye));let a=r(this,Qe).pos+s+t;for(let e of r(this,it)){e.offset=a;for(let{data:i}of e.samples)a+=i.byteLength,t+=i.byteLength}if(a<2**32)break;t>=2**32&&(r(this,Ye).largeSize=!0)}let i=L(e,r(this,tt));r(this,Qe).writeBox(i),r(this,Ye).size=t,r(this,Qe).writeBox(r(this,Ye));for(let e of r(this,it))for(let t of e.samples)r(this,Qe).write(t.data),t.data=null}else if("fragmented"===r(this,Ke).fastStart){let t=r(this,Qe).pos,i=(e=>I("mfra",null,[...e.map(Ce),ve()]))(e);r(this,Qe).writeBox(i);let s=r(this,Qe).pos-t;r(this,Qe).seek(r(this,Qe).pos-4),r(this,Qe).writeU32(s)}else{let t=r(this,Qe).offsets.get(r(this,Ye)),i=r(this,Qe).pos-t;r(this,Ye).size=i,r(this,Ye).largeSize=i>=2**32,r(this,Qe).patchBox(r(this,Ye));let s=L(e,r(this,tt));if("object"==typeof r(this,Ke).fastStart){r(this,Qe).seek(r(this,Xe)),r(this,Qe).writeBox(s);let e=t-r(this,Qe).pos;r(this,Qe).writeBox({type:"free",size:e})}else r(this,Qe).writeBox(s)}h(this,Et,At).call(this),r(this,Qe).finalize(),o(this,nt,!0)}};return Ke=new WeakMap,Qe=new WeakMap,Xe=new WeakMap,Ye=new WeakMap,Ze=new WeakMap,et=new WeakMap,tt=new WeakMap,it=new WeakMap,st=new WeakMap,at=new WeakMap,rt=new WeakMap,nt=new WeakMap,ot=new WeakSet,ht=function(e){if("object"!=typeof e)throw new TypeError("The muxer requires an options object to be passed to its constructor.");if(!(e.target instanceof Ae))throw new TypeError("The target must be provided and an instance of Target.");if(e.video){if(!jt.includes(e.video.codec))throw new TypeError(`Unsupported video codec: ${e.video.codec}`);if(!Number.isInteger(e.video.width)||e.video.width<=0)throw new TypeError(`Invalid video width: ${e.video.width}. Must be a positive integer.`);if(!Number.isInteger(e.video.height)||e.video.height<=0)throw new TypeError(`Invalid video height: ${e.video.height}. Must be a positive integer.`);const t=e.video.rotation;if("number"==typeof t&&![0,90,180,270].includes(t))throw new TypeError(`Invalid video rotation: ${t}. Has to be 0, 90, 180 or 270.`);if(Array.isArray(t)&&(9!==t.length||t.some((e=>"number"!=typeof e))))throw new TypeError(`Invalid video transformation matrix: ${t.join()}`);if(void 0!==e.video.frameRate&&(!Number.isInteger(e.video.frameRate)||e.video.frameRate<=0))throw new TypeError(`Invalid video frame rate: ${e.video.frameRate}. Must be a positive integer.`)}if(e.audio){if(!Dt.includes(e.audio.codec))throw new TypeError(`Unsupported audio codec: ${e.audio.codec}`);if(!Number.isInteger(e.audio.numberOfChannels)||e.audio.numberOfChannels<=0)throw new TypeError(`Invalid number of audio channels: ${e.audio.numberOfChannels}. Must be a positive integer.`);if(!Number.isInteger(e.audio.sampleRate)||e.audio.sampleRate<=0)throw new TypeError(`Invalid audio sample rate: ${e.audio.sampleRate}. Must be a positive integer.`)}if(e.firstTimestampBehavior&&!Rt.includes(e.firstTimestampBehavior))throw new TypeError(`Invalid first timestamp behavior: ${e.firstTimestampBehavior}`);if("object"==typeof e.fastStart){if(e.video){if(void 0===e.fastStart.expectedVideoChunks)throw new TypeError("'fastStart' is an object but is missing property 'expectedVideoChunks'.");if(!Number.isInteger(e.fastStart.expectedVideoChunks)||e.fastStart.expectedVideoChunks<0)throw new TypeError("'expectedVideoChunks' must be a non-negative integer.")}if(e.audio){if(void 0===e.fastStart.expectedAudioChunks)throw new TypeError("'fastStart' is an object but is missing property 'expectedAudioChunks'.");if(!Number.isInteger(e.fastStart.expectedAudioChunks)||e.fastStart.expectedAudioChunks<0)throw new TypeError("'expectedAudioChunks' must be a non-negative integer.")}}else if(![!1,"in-memory","fragmented"].includes(e.fastStart))throw new TypeError("'fastStart' option must be false, 'in-memory', 'fragmented' or an object.")},lt=new WeakSet,dt=function(){var e;if(r(this,Qe).writeBox((e={holdsAvc:"avc"===r(this,Ke).video?.codec,fragmented:"fragmented"===r(this,Ke).fastStart}).fragmented?I("ftyp",[A("iso5"),v(512),A("iso5"),A("iso6"),A("mp41")]):I("ftyp",[A("isom"),v(512),A("isom"),e.holdsAvc?A("avc1"):[],A("mp41")])),o(this,Xe,r(this,Qe).pos),"in-memory"===r(this,Ke).fastStart)o(this,Ye,V(!1));else if("fragmented"===r(this,Ke).fastStart);else{if("object"==typeof r(this,Ke).fastStart){let e=h(this,ft,ut).call(this);r(this,Qe).seek(r(this,Qe).pos+e)}o(this,Ye,V(!0)),r(this,Qe).writeBox(r(this,Ye))}h(this,Et,At).call(this)},ft=new WeakSet,ut=function(){if("object"!=typeof r(this,Ke).fastStart)return;let e=0,t=[r(this,Ke).fastStart.expectedVideoChunks,r(this,Ke).fastStart.expectedAudioChunks];for(let i of t)i&&(e+=8*Math.ceil(2/3*i),e+=4*i,e+=12*Math.ceil(2/3*i),e+=4*i,e+=8*i);return e+=4096,e},mt=new WeakSet,pt=function(){if(r(this,Ke).video&&o(this,Ze,{id:1,info:{type:"video",codec:r(this,Ke).video.codec,width:r(this,Ke).video.width,height:r(this,Ke).video.height,rotation:r(this,Ke).video.rotation??0,decoderConfig:null},timescale:r(this,Ke).video.frameRate??57600,samples:[],finalizedChunks:[],currentChunk:null,firstDecodeTimestamp:void 0,lastDecodeTimestamp:-1,timeToSampleTable:[],compositionTimeOffsetTable:[],lastTimescaleUnits:null,lastSample:null,compactlyCodedChunkTable:[]}),r(this,Ke).audio&&(o(this,et,{id:r(this,Ke).video?2:1,info:{type:"audio",codec:r(this,Ke).audio.codec,numberOfChannels:r(this,Ke).audio.numberOfChannels,sampleRate:r(this,Ke).audio.sampleRate,decoderConfig:null},timescale:r(this,Ke).audio.sampleRate,samples:[],finalizedChunks:[],currentChunk:null,firstDecodeTimestamp:void 0,lastDecodeTimestamp:-1,timeToSampleTable:[],compositionTimeOffsetTable:[],lastTimescaleUnits:null,lastSample:null,compactlyCodedChunkTable:[]}),"aac"===r(this,Ke).audio.codec)){let e=h(this,ct,wt).call(this,2,r(this,Ke).audio.sampleRate,r(this,Ke).audio.numberOfChannels);r(this,et).info.decoderConfig={codec:r(this,Ke).audio.codec,description:e,numberOfChannels:r(this,Ke).audio.numberOfChannels,sampleRate:r(this,Ke).audio.sampleRate}}},ct=new WeakSet,wt=function(e,t,i){let s=[96e3,88200,64e3,48e3,44100,32e3,24e3,22050,16e3,12e3,11025,8e3,7350].indexOf(t),a=i,r="";r+=e.toString(2).padStart(5,"0"),r+=s.toString(2).padStart(4,"0"),15===s&&(r+=t.toString(2).padStart(24,"0")),r+=a.toString(2).padStart(4,"0");let n=8*Math.ceil(r.length/8);r=r.padEnd(n,"0");let o=new Uint8Array(r.length/8);for(let e=0;e<r.length;e+=8)o[e/8]=parseInt(r.slice(e,e+8),2);return o},gt=new WeakSet,bt=function(e,t,i,s,a,r,n){let o=s/1e6,l=(s-(n??0))/1e6,d=a/1e6,f=h(this,Tt,Ct).call(this,o,l,e);return o=f.presentationTimestamp,l=f.decodeTimestamp,r?.decoderConfig&&(null===e.info.decoderConfig?e.info.decoderConfig=r.decoderConfig:Object.assign(e.info.decoderConfig,r.decoderConfig)),{presentationTimestamp:o,decodeTimestamp:l,duration:d,data:t,size:t.byteLength,type:i,timescaleUnitsToNextSample:O(d,e.timescale)}},yt=new WeakSet,kt=function(e,t){"fragmented"!==r(this,Ke).fastStart&&e.samples.push(t);const i=O(t.presentationTimestamp-t.decodeTimestamp,e.timescale);if(null!==e.lastTimescaleUnits){let s=O(t.decodeTimestamp,e.timescale,!1),a=Math.round(s-e.lastTimescaleUnits);if(e.lastTimescaleUnits+=a,e.lastSample.timescaleUnitsToNextSample=a,"fragmented"!==r(this,Ke).fastStart){let t=M(e.timeToSampleTable);1===t.sampleCount?(t.sampleDelta=a,t.sampleCount++):t.sampleDelta===a?t.sampleCount++:(t.sampleCount--,e.timeToSampleTable.push({sampleCount:2,sampleDelta:a}));const s=M(e.compositionTimeOffsetTable);s.sampleCompositionTimeOffset===i?s.sampleCount++:e.compositionTimeOffsetTable.push({sampleCount:1,sampleCompositionTimeOffset:i})}}else e.lastTimescaleUnits=0,"fragmented"!==r(this,Ke).fastStart&&(e.timeToSampleTable.push({sampleCount:1,sampleDelta:O(t.duration,e.timescale)}),e.compositionTimeOffsetTable.push({sampleCount:1,sampleCompositionTimeOffset:i}));e.lastSample=t;let s=!1;if(e.currentChunk){let i=t.presentationTimestamp-e.currentChunk.startTimestamp;if("fragmented"===r(this,Ke).fastStart){e===(r(this,Ze)??r(this,et))&&"key"===t.type&&i>=1&&(s=!0,h(this,xt,zt).call(this))}else s=i>=.5}else s=!0;s&&(e.currentChunk&&h(this,vt,St).call(this,e),e.currentChunk={startTimestamp:t.presentationTimestamp,samples:[]}),e.currentChunk.samples.push(t)},Tt=new WeakSet,Ct=function(e,t,i){const s="strict"===r(this,Ke).firstTimestampBehavior,a=-1===i.lastDecodeTimestamp;if(s&&a&&0!==t)throw new Error(`The first chunk for your media track must have a timestamp of 0 (received DTS=${t}).Non-zero first timestamps are often caused by directly piping frames or audio data from a MediaStreamTrack into the encoder. Their timestamps are typically relative to the age of thedocument, which is probably what you want.\n\nIf you want to offset all timestamps of a track such that the first one is zero, set firstTimestampBehavior: 'offset' in the options.\n`);if("offset"===r(this,Ke).firstTimestampBehavior||"cross-track-offset"===r(this,Ke).firstTimestampBehavior){let s;void 0===i.firstDecodeTimestamp&&(i.firstDecodeTimestamp=t),s="offset"===r(this,Ke).firstTimestampBehavior?i.firstDecodeTimestamp:Math.min(r(this,Ze)?.firstDecodeTimestamp??1/0,r(this,et)?.firstDecodeTimestamp??1/0),t-=s,e-=s}if(t<i.lastDecodeTimestamp)throw new Error(`Timestamps must be monotonically increasing (DTS went from ${1e6*i.lastDecodeTimestamp} to ${1e6*t}).`);return i.lastDecodeTimestamp=t,{presentationTimestamp:e,decodeTimestamp:t}},vt=new WeakSet,St=function(e){if("fragmented"===r(this,Ke).fastStart)throw new Error("Can't finalize individual chunks if 'fastStart' is set to 'fragmented'.");if(e.currentChunk)if(e.finalizedChunks.push(e.currentChunk),r(this,it).push(e.currentChunk),0!==e.compactlyCodedChunkTable.length&&M(e.compactlyCodedChunkTable).samplesPerChunk===e.currentChunk.samples.length||e.compactlyCodedChunkTable.push({firstChunk:e.finalizedChunks.length,samplesPerChunk:e.currentChunk.samples.length}),"in-memory"!==r(this,Ke).fastStart){e.currentChunk.offset=r(this,Qe).pos;for(let t of e.currentChunk.samples)r(this,Qe).write(t.data),t.data=null;h(this,Et,At).call(this)}else e.currentChunk.offset=0},xt=new WeakSet,zt=function(e=!0){if("fragmented"!==r(this,Ke).fastStart)throw new Error("Can't finalize a fragment unless 'fastStart' is set to 'fragmented'.");let t=[r(this,Ze),r(this,et)].filter((e=>e&&e.currentChunk));if(0===t.length)return;let i=(s=this,a=st,{set _(e){o(s,a,e,n)},get _(){return r(s,a,l)}})._++;var s,a,n,l;if(1===i){let e=L(t,r(this,tt),!0);r(this,Qe).writeBox(e)}let d=r(this,Qe).pos,f=ce(i,t);r(this,Qe).writeBox(f);{let e=V(!1),i=0;for(let e of t)for(let t of e.currentChunk.samples)i+=t.size;let s=r(this,Qe).measureBox(e)+i;s>=2**32&&(e.largeSize=!0,s=r(this,Qe).measureBox(e)+i),e.size=s,r(this,Qe).writeBox(e)}for(let e of t){e.currentChunk.offset=r(this,Qe).pos,e.currentChunk.moofOffset=d;for(let t of e.currentChunk.samples)r(this,Qe).write(t.data),t.data=null}let u=r(this,Qe).pos;r(this,Qe).seek(r(this,Qe).offsets.get(f));let m=ce(i,t);r(this,Qe).writeBox(m),r(this,Qe).seek(u);for(let e of t)e.finalizedChunks.push(e.currentChunk),r(this,it).push(e.currentChunk),e.currentChunk=null;e&&h(this,Et,At).call(this)},Et=new WeakSet,At=function(){r(this,Qe)instanceof Re&&r(this,Qe).flush()},Mt=new WeakSet,Wt=function(){if(r(this,nt))throw new Error("Cannot add new video or audio chunks after the file has been finalized.")},Ot=l,((a,r,n,o)=>{if(r&&"object"==typeof r||"function"==typeof r)for(let h of i(r))s.call(a,h)||h===n||e(a,h,{get:()=>r[h],enumerable:!(o=t(r,h))||o.enumerable});return a})(e({},"__esModule",{value:!0}),Ot)})();"object"==typeof module&&"object"==typeof module.exports&&Object.assign(module.exports,Mp4Muxer);
//# sourceMappingURL=/sm/964bf135bd1e16b0881aa1881147425acd9747c7a4d2351af84e3de91e346a1e.map/* تصدير فيديو MP4 للصفحة وهي بتتكتب */
(function (global) {
  'use strict';

  var W = 1080, H = 1528; // 9:12.7 ~ A4 portrait at ~130 DPI

  function supported() {
    return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined' && global.Mp4Muxer;
  }

  function frameCanvas(state, page, reveal) {
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var ctx = c.getContext('2d');
    var s = W / Khatti.PAGE.w;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    var st = Object.assign({}, state, { reveal: reveal });
    Khatti.draw(ctx, st, page);
    return c;
  }

  async function pickCodec() {
    var tries = [
      { webcodec: 'avc1.42001f', muxer: 'avc' },
      { webcodec: 'avc1.4d0028', muxer: 'avc' },
      { webcodec: 'vp09.00.10.08', muxer: 'vp9' }
    ];
    for (var i = 0; i < tries.length; i++) {
      try {
        var r = await VideoEncoder.isConfigSupported({ codec: tries[i].webcodec, width: W, height: H, bitrate: 4_000_000, framerate: 30 });
        if (r && r.supported) return tries[i];
      } catch (e) {}
    }
    return null;
  }

  async function render(state, page, opts) {
    opts = opts || {};
    var seconds = opts.seconds || 8;
    var fps = opts.fps || 30;
    var total = Math.round(seconds * fps);

    if (!supported()) throw new Error('unsupported');

    var codec = await pickCodec();
    if (!codec) throw new Error('unsupported');

    var muxer = new global.Mp4Muxer.Muxer({
      target: new global.Mp4Muxer.ArrayBufferTarget(),
      video: { codec: codec.muxer, width: W, height: H },
      fastStart: 'in-memory'
    });

    var encoder = new VideoEncoder({
      output: function (chunk, meta) { muxer.addVideoChunk(chunk, meta); },
      error: function (e) { throw e; }
    });
    encoder.configure({ codec: codec.webcodec, width: W, height: H, bitrate: 4_000_000, framerate: fps });

    for (var i = 0; i <= total; i++) {
      var p = i / total;
      var eased = Math.min(1, Math.max(0, (p - 0.06) / 0.86));
      var c = frameCanvas(state, page, eased);
      var frame = new VideoFrame(c, { timestamp: Math.round((i / fps) * 1e6), duration: Math.round(1e6 / fps) });
      encoder.encode(frame, { keyFrame: i % fps === 0 });
      frame.close();
      if (i % 10 === 0 && opts.onProgress) opts.onProgress(p);
      if (encoder.encodeQueueSize > 12) await new Promise(function (r) { setTimeout(r, 8); });
    }

    await encoder.flush();
    encoder.close();
    muxer.finalize();
    var buf = muxer.target.buffer;
    return new Blob([buf], { type: 'video/mp4' });
  }

  global.VideoExport = { render: render, supported: supported, frameCanvas: frameCanvas };
})(window);
