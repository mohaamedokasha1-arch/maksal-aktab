/* مكسل اكتب — الحساب والبانر والإشعارات (بيتحمّل في كل الصفحات) */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var acct = { loggedIn: false, active: false, pagesUsed: 0, freeLimit: 2 };
  window.KhattiAccount = acct;

  function api(path, opts) {
    return fetch(path, Object.assign({ credentials: 'same-origin', headers: { 'content-type': 'application/json' } }, opts || {}))
      .then(function (r) { return r.json().catch(function () { return {}; }); });
  }
  window.KhattiApi = api;

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function loadAccount() {
    return api('/api/auth?action=me').then(function (me) {
      Object.assign(acct, me || {});
      acct.loggedIn = !!(me && me.loggedIn);
      window.KhattiAccount = acct;
      document.dispatchEvent(new CustomEvent('khatti:account', { detail: acct }));
      return acct;
    }).catch(function () { return acct; });
  }

  /* ---------- بانر العرض ---------- */
  function renderBanner(cfg) {
    var host = $('#offerBanner');
    if (!host) return;
    var b = (cfg && cfg.banner) || {};
    var expired = b.until && Date.parse(b.until) < Date.now();
    if (!b.on || !b.text || expired) { host.hidden = true; host.innerHTML = ''; return; }
    host.hidden = false;
    host.innerHTML =
      '<div class="wrap offer-inner">' +
        '<p class="offer-text">' + esc(b.text) + '</p>' +
        '<div class="offer-cta">' +
          (b.badge ? '<span class="offer-badge">' + esc(b.badge) + '</span>' : '') +
          '<a class="offer-link" href="' + esc(b.link || '/pricing') + '">شوف الباقات</a>' +
        '</div>' +
      '</div>';
  }

  function waHref(num, plan) {
    var d = String(num || '').replace(/[^0-9]/g, '');
    if (d.charAt(0) === '0') d = '2' + d;
    var msg = 'السلام عليكم، حوّلت اشتراك مكسل اكتب وبعت صورة التحويل.';
    if (plan) msg += ' (باقة ' + plan + ')';
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(msg);
  }
  function num(n) {
    try { return Number(n || 0).toLocaleString('ar-EG'); } catch (e) { return String(n || 0); }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- جرس الإشعارات ---------- */
  var BELL_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7"/><path d="M13.7 20a2 2 0 0 1-3.4 0"/></svg>';

  function renderHeaderSlot() {
    var slot = $('[data-account-slot]');
    if (!slot) return;
    slot.innerHTML = '';
    if (!acct.loggedIn) {
      var a = el('a', 'ghost-btn', 'دخول');
      a.href = '/login?next=' + encodeURIComponent(location.pathname + location.search);
      a.style.textDecoration = 'none';
      slot.appendChild(a);
      return;
    }
    var wrap = el('div', '');
    wrap.style.cssText = 'display:flex;align-items:center;gap:8px;position:relative';
    var bell = el('button', 'bell', BELL_SVG);
    bell.type = 'button';
    bell.setAttribute('aria-label', 'الإشعارات');
    var dot = el('span', 'bell-dot', '');
    dot.hidden = true;
    bell.appendChild(dot);
    var panel = el('div', 'notif-panel');
    panel.hidden = true;
    var chip = el('a', 'ghost-btn', esc(acct.name || (acct.email || '').split('@')[0] || 'حسابي'));
    chip.href = '/account';
    chip.style.textDecoration = 'none';
    wrap.appendChild(bell); wrap.appendChild(chip); wrap.appendChild(panel);
    slot.appendChild(wrap);

    function paintDot(n) {
      if (n > 0) { dot.hidden = false; dot.textContent = n > 9 ? '٩+' : String(n); }
      else { dot.hidden = true; }
    }
    paintDot(Number(acct.unread || 0));
    window.KhattiAccount = window.KhattiAccount || {};
    window.KhattiAccount.refreshBell = function () {
      api('/api/auth?action=notifications').then(function (r) {
        var list = (r && r.items) || [];
        var n = 0;
        for (var i = 0; i < list.length; i++) if (!list[i].read) n++;
        acct.unread = n; paintDot(n);
      });
    };

    function loadList() {
      panel.innerHTML = '<div class="notif-head"><span>الإشعارات</span><a href="#" class="muted" data-readall style="text-decoration:none">تحديد الكل كمقروء</a></div><div class="notif-list"><div class="notif-empty">بيتحمّل…</div></div>';
      api('/api/auth?action=notifications').then(function (r) {
        var list = (r && r.items) || [];
        var body = $('.notif-list', panel);
        if (!list.length) { body.innerHTML = '<div class="notif-empty">مفيش إشعارات لسه.</div>'; return; }
        body.innerHTML = list.map(function (n) {
          return '<a class="notif-item' + (n.read ? '' : ' unread') + '" href="' + esc(n.link || '/account') + '">' +
            '<b>' + esc(n.title) + '</b><span>' + esc(n.body || '') + '</span></a>';
        }).join('');
      });
      var ra = $('[data-readall]', panel);
      if (ra) ra.addEventListener('click', function (e) {
        e.preventDefault();
        api('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'readall' }) }).then(function () {
          paintDot(0); loadList();
        });
      });
    }

    bell.addEventListener('click', function (e) {
      e.stopPropagation();
      panel.hidden = !panel.hidden;
      if (!panel.hidden) loadList();
    });
    document.addEventListener('click', function (e) {
      if (!panel.hidden && !wrap.contains(e.target)) panel.hidden = true;
    });
  }

  /* ---------- صفحة الدخول ---------- */
  function initLogin() {
    var form = $('#authForm');
    if (!form) return;
    var mode = 'signup';
    var msg = $('#authMsg');
    var submit = $('#authSubmit');
    var tabs = document.querySelectorAll('[data-mode]');

    function setMode(m) {
      mode = m;
      Array.prototype.forEach.call(tabs, function (t) { t.classList.toggle('is-on', t.getAttribute('data-mode') === m); });
      submit.textContent = m === 'signup' ? 'إنشاء الحساب' : 'دخول';
      $('#authTitle').textContent = m === 'signup' ? 'اعمل حسابك وابدأ تكتب' : 'خش على حسابك';
      $('#authSub').textContent = m === 'signup' ? 'الحساب مجاني — أول صفحتين علينا، وبعد كده تفتح بكود.' : 'سجّل دخولك وكمّل شغلك من أي جهاز.';
      msg.textContent = '';
      msg.className = 'form-msg';
    }
    Array.prototype.forEach.call(tabs, function (t) {
      t.addEventListener('click', function () { setMode(t.getAttribute('data-mode')); });
    });
    setMode(new URLSearchParams(location.search).get('mode') === 'login' ? 'login' : 'signup');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = $('#email').value.trim();
      var pass = $('#password').value;
      msg.className = 'form-msg';
      msg.textContent = '';
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) { msg.className = 'form-msg err'; msg.textContent = 'اكتب إيميل مظبوط.'; return; }
      if (pass.length < 8) { msg.className = 'form-msg err'; msg.textContent = 'الباسورد ٨ حروف على الأقل.'; return; }
      submit.disabled = true;
      var label = submit.textContent;
      submit.textContent = mode === 'signup' ? 'بنجهّز حسابك…' : 'بندخّلك…';
      api('/api/auth', { method: 'POST', body: JSON.stringify({ action: mode, email: email, password: pass }) })
        .then(function (r) {
          if (r && r.ok) {
            msg.className = 'form-msg ok';
            msg.textContent = mode === 'signup' ? 'اتعمل الحساب. بنوديك…' : 'أهلاً بيك. بنوديك…';
            var next = new URLSearchParams(location.search).get('next') || '/account';
            setTimeout(function () { location.href = next; }, 500);
            return;
          }
          submit.disabled = false;
          submit.textContent = label;
          msg.className = 'form-msg err';
          var reason = (r && r.reason) || '';
          msg.textContent = reason === 'exists' ? 'الإيميل ده معمول بيه حساب قبل كده — سجّل دخول.' :
            reason === 'credentials' ? 'الإيميل أو الباسورد مش مظبوط. جرّب تاني.' :
            reason === 'password' ? 'الباسورد ٨ حروف على الأقل.' :
            reason === 'email' ? 'اكتب إيميل مظبوط.' : 'حصلت مشكلة. جرّب تاني بعد شوية.';
        })
        .catch(function () {
          submit.disabled = false; submit.textContent = label;
          msg.className = 'form-msg err'; msg.textContent = 'مش قادر أوصل للسيرفر دلوقتي. جرّب تاني.';
        });
    });
  }

  /* ---------- صفحة الحساب ---------- */
  function initAccount() {
    var host = $('#accountApp');
    if (!host) return;
    var cfg = { prices: {}, freeLimit: 2 };
    var qs = new URLSearchParams(location.search || '');
    var pickKey = (qs.get('plan') || '').toLowerCase();
    var wantFocus = !!pickKey || location.hash === '#subscribe';
    var didScroll = false;

    function money(n) { return Number(n || 0).toLocaleString('ar-EG'); }

    function render() {
      if (!acct.loggedIn) {
        var nextUrl = '/account' + (pickKey ? '?plan=' + encodeURIComponent(pickKey) + '#subscribe' : '');
        host.innerHTML = '<div class="card-box center"><p class="card-title">محتاج تدخل الأول</p>' +
          '<p class="muted">الحساب هو اللي بيحفظ اشتراكك وصفحاتك.</p>' +
          '<a class="btn-wide primary" href="/login?mode=login&next=' + encodeURIComponent(nextUrl) + '" style="margin-top:10px">دخول</a></div>';
        return;
      }
      var freeLimit = Number(acct.freeLimit || cfg.freeLimit || 2);
      var used = Number(acct.pagesUsed || 0);
      var pct = Math.min(100, Math.round((used / freeLimit) * 100));
      var dayLimit = Number(acct.dailyLimit || 70);
      var dayUsed = Number(acct.dayPages || 0);
      var dayPct = Math.min(100, Math.round((dayUsed / Math.max(1, dayLimit)) * 100));
      var payNum = (cfg && cfg.pay && cfg.pay.instapay) || '01225990584';
      var pickObj = (pickKey && cfg && cfg.prices) ? cfg.prices[pickKey] : null;
      var pickLabel = pickObj ? (pickObj.label || planName(pickKey)) : (pickKey ? planName(pickKey) : '');
      var pickLine = pickKey
        ? '<div class="plan-pick"><span class="pill accent">' + (pickObj
            ? 'الباقة اللي اختارتها: ' + esc(pickLabel) + ' — ' + Number(pickObj.price || 0).toLocaleString('en-US') + ' جنيه'
            : 'الباقة: ' + esc(pickLabel)) + '</span></div>'
        : '';
      var planPill = acct.active
        ? '<span class="pill accent">باقة ' + planName(acct.plan && acct.plan.plan) + ' · باقي ' + Number(acct.daysLeft || 0) + ' يوم</span>'
        : '<span class="pill">الباقة: مجاني</span>';

      host.innerHTML =
        '<div class="account-head">' +
          '<div><h1>حسابك</h1><p class="muted" style="margin:2px 0 0">' + esc(acct.email) + '</p></div>' +
          '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' + planPill +
            '<button class="ghost-btn" id="logoutBtn" type="button">خروج</button></div>' +
        '</div>' +

        '<div class="card-box">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px">' +
            '<div><p class="card-title">' + (acct.active ? 'اشتراكك' : 'الصفحات المجانية') + '</p>' +
            '<p class="muted" style="margin:2px 0 0">' +
              (acct.active
                ? 'باقي ' + Number(acct.daysLeft || 0) + ' يوم — لحد ' + fmtDate(acct.plan && acct.plan.expires)
                : 'استعملت ' + money(used) + ' من ' + money(freeLimit) + ' صفحة') +
            '</p></div>' +
            (acct.active
              ? '<div style="font-size:22px;font-weight:800;color:var(--accent)">' + money(acct.daysLeft || 0) + ' <span style="font-size:13px;font-weight:600;color:var(--ink-soft)">يوم باقي</span></div>'
              : '<div style="font-size:22px;font-weight:800;color:var(--accent)">' + money(used) + ' <span style="font-size:13px;font-weight:600;color:var(--ink-soft)">من ' + money(freeLimit) + '</span></div>') +
          '</div>' +
          '<div class="meter"><i style="width:' + (acct.active ? 100 : pct) + '%"></i></div>' +
          (acct.active ? '<div class="day-meter"><p class="muted" style="margin:10px 0 0">استخدمت ' + money(dayUsed) + ' من ' + money(dayLimit) + ' صفحة النهاردة</p>' +
            '<div class="meter"><i style="width:' + dayPct + '%"></i></div></div>' : '') +
          (acct.active ? '' : '<p class="muted" style="margin:10px 0 0">' + (used >= freeLimit ? 'خلصت الصفحتين. افتح اشتراكك بكود وكمّل.' : 'باقي ' + money(Math.max(0, freeLimit - used)) + ' صفحة مجانية على حسابك.') + '</p>' +
            (used >= freeLimit ? '<a class="btn-wide primary" href="#subscribe" style="margin-top:12px">اشترك وكمّل</a>' : '')) +
        '</div>' +

        '<div class="card-box hl sub-card" id="subscribe">' +
          '<p class="card-title">إزاي تفتح الاشتراك؟</p>' +
          '<div class="plan-pick-row" id="subPlans"></div>' +
          '<div id="subPick">' + pickLine + '</div>' +
          '<ol class="pay-steps">' +
            '<li>حوّل على إنستاباي <b class="pay-num">' + esc(payNum) + '</b><button type="button" class="copy-num" id="copyNum">نسخ</button></li>' +
            '<li>ابعت صورة التحويل على واتساب نفس الرقم</li>' +
            '<li>هيوصلك كود على واتساب</li>' +
            '<li>حط الكود هنا تحت، والاشتراك يفتح على طول</li>' +
          '</ol>' +
          '<a class="btn-wa" id="subWa" href="' + waHref(payNum, pickLabel) + '" target="_blank" rel="noopener">ابعت التحويل على واتساب</a>' +
          '<div class="code-block">' +
            '<p class="code-title">حط الكود هنا</p>' +
            '<p class="muted" style="margin:0 0 10px">الكود بيوصلك على واتساب بعد التحويل.</p>' +
            '<div class="code-row"><input id="codeInput" type="text" placeholder="MK-XXXX-XXXX" autocomplete="off" spellcheck="false">' +
            '<button id="codeBtn" type="button" disabled>تفعيل</button></div>' +
            '<div id="codeMsg"></div>' +
          '</div>' +
        '</div>' +

        '<div class="card-box">' +
          '<p class="card-title">الإشعارات</p>' +
          '<div id="accNotifs"><p class="muted">بيتحمّل…</p></div>' +
        '</div>' +

        '<p class="muted center" style="margin-top:14px"><a href="/pricing" style="color:var(--accent);font-weight:700;text-decoration:none">شوف الباقات</a> · <a href="/" style="color:var(--accent);font-weight:700;text-decoration:none">ابدأ صفحة جديدة</a></p>';

      var subPlans = $('#subPlans');
      if (subPlans) {
        var prices = (cfg && cfg.prices) || {};
        var order = ['month', 'three', 'term'].filter(function (k) { return prices[k]; });
        subPlans.innerHTML = order.map(function (k) {
          var it = prices[k];
          return '<button type="button" class="plan-pick-btn' + (k === pickKey ? ' is-on' : '') + '" data-pick="' + k + '">' +
            esc(it.label || k) + ' — ' + Number(it.price || 0).toLocaleString('en-US') + ' جنيه</button>';
        }).join('');
        Array.prototype.forEach.call(subPlans.querySelectorAll('[data-pick]'), function (b) {
          b.addEventListener('click', function () {
            var k = b.getAttribute('data-pick');
            var it = prices[k] || {};
            Array.prototype.forEach.call(subPlans.querySelectorAll('[data-pick]'), function (x) { x.classList.remove('is-on'); });
            b.classList.add('is-on');
            var label = it.label || k;
            var pick = $('#subPick');
            if (pick) pick.innerHTML = '<div class="plan-pick"><span class="pill accent">الباقة اللي اختارتها: ' + esc(label) + ' — ' + Number(it.price || 0).toLocaleString('en-US') + ' جنيه</span></div>';
            var wa = $('#subWa');
            if (wa) wa.setAttribute('href', waHref(payNum, label));
          });
        });
      }

      if (wantFocus) {
        var subCard = $('#subscribe');
        if (subCard) {
          subCard.classList.add('focus');
          if (!didScroll) {
            didScroll = true;
            setTimeout(function () { subCard.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
          }
        }
      }
      var copyNum = $('#copyNum');
      if (copyNum) copyNum.addEventListener('click', function () {
        var done = function () { copyNum.textContent = 'اتنسخ'; setTimeout(function () { copyNum.textContent = 'نسخ'; }, 1600); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(payNum).then(done, done);
        else done();
      });

      var input = $('#codeInput');
      var btn = $('#codeBtn');
      input.addEventListener('input', function () { btn.disabled = input.value.trim().length < 6; });
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !btn.disabled) btn.click(); });
      btn.addEventListener('click', function () {
        var code = input.value.trim().toUpperCase();
        var box = $('#codeMsg');
        btn.disabled = true; btn.textContent = 'بنفعّل…';
        api('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'redeem', code: code }) })
          .then(function (r) {
            btn.textContent = 'تفعيل';
            if (r && r.ok) {
              Object.assign(acct, r.user || {});
              acct.loggedIn = true;
              box.innerHTML = '<div class="note ok">اتفتح: ' + planName(acct.plan && acct.plan.plan) + ' — باقي ' + Number(acct.daysLeft || 0) + ' يوم. الاشتراك على حسابك وعلى أي جهاز.</div>';
              render();
              if (window.KhattiAccount && window.KhattiAccount.refreshBell) window.KhattiAccount.refreshBell();
              return;
            }
            btn.disabled = false;
            var reason = (r && r.reason) || '';
            box.innerHTML = '<div class="note err">' + (
              reason === 'used' ? 'الكود ده مستخدم قبل كده. كل كود بيتفتح مرة واحدة — كلّمنا على واتساب ونجهّزلك واحد جديد.' :
              reason === 'unknown' ? 'الكود مش موجود. راجع الرسالة اللي وصلك.' :
              reason === 'revoked' ? 'الكود ده ملغي. كلّمنا ونجهّزلك واحد جديد.' :
              reason === 'format' ? 'الكود ٨ خانات على الأقل — حروف وأرقام.' :
              'مش قادر أفعّل دلوقتي. جرّب تاني.') + '</div>';
          })
          .catch(function () {
            btn.disabled = false; btn.textContent = 'تفعيل';
            $('#codeMsg').innerHTML = '<div class="note err">مش قادر أوصل للسيرفر. جرّب تاني.</div>';
          });
      });

      $('#logoutBtn').addEventListener('click', function () {
        api('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'logout' }) }).then(function () { location.href = '/'; });
      });

      api('/api/auth?action=notifications').then(function (r) {
        var list = (r && r.items) || [];
        var box = $('#accNotifs');
        if (!list.length) { box.innerHTML = '<p class="muted">مفيش إشعارات لسه. أول ما يتفعّل كود أو يقرّب اشتراكك يخلص هتلاقي إشعار هنا.</p>'; return; }
        box.innerHTML = list.map(function (n) {
          return '<div class="note ' + (n.read ? 'info' : 'ok') + '" style="margin-top:8px"><b style="display:block;font-size:13px;margin-bottom:2px">' + esc(n.title) + '</b>' + esc(n.body || '') + '</div>';
        }).join('');
      });
    }

    function planName(p) {
      if (p === 'week') return 'أسبوع';
      if (p === 'three') return '٣ شهور';
      if (p === 'term') return 'ترم';
      return 'شهر';
    }
    function fmtDate(iso) {
      if (!iso) return '';
      try { return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso)); }
      catch (e) { return iso.slice(0, 10); }
    }

    api('/api/config').then(function (c) { cfg = c || cfg; render(); });
    document.addEventListener('khatti:account', render);
  }

  /* ---------- صفحة الأسعار ---------- */
  function initPricing() {
    var host = $('#plansApp');
    if (!host) return;
    api('/api/config').then(function (cfg) {
      var p = (cfg && cfg.prices) || {};
      var order = ['month', 'three', 'term'];
      var labels = { month: 'شهر', three: '٣ شهور', term: 'ترم' };
      var feats = {
        month: ['٧٠ صفحة كل يوم', 'PNG و PDF بجودة طباعة', 'فيديو للكتابة', 'من غير علامة مائية'],
        three: ['كل مميزات الشهر', 'سعر أقل للشهر', 'أولوية في الرد على واتساب'],
        term: ['كل مميزات الشهر', 'أوفر سعر للشهر', 'يغطي الترم كامل']
      };
      var html = order.filter(function (k) { return p[k]; }).map(function (k) {
        var it = p[k];
        var best = k === 'three';
        return '<div class="plan' + (best ? ' best' : '') + '">' +
          (best ? '<span class="plan-badge">أوفر باقة</span>' : '') +
          '<div class="plan-name">' + esc(it.label || labels[k]) + '</div>' +
          '<div class="plan-price">' + Number(it.price || 0).toLocaleString('en-US') + ' <small>جنيه</small></div>' +
          '<p class="plan-note">' + (it.was ? '<s>' + Number(it.was).toLocaleString('en-US') + ' جنيه</s> · بتوفر ' + Number(it.was - it.price).toLocaleString('en-US') + ' جنيه' : num(it.days || 0) + ' يوم من التفعيل') + '</p>' +
          '<ul>' + (feats[k] || []).map(function (f) { return '<li>' + f + '</li>'; }).join('') + '</ul>' +
          '<a class="btn-wide ' + (best ? 'primary' : 'outline') + '" href="/account?plan=' + k + '#subscribe">اشترك</a>' +
        '</div>';
      }).join('');
      host.innerHTML = '<div class="plans">' + html + '</div>' +
        '<div class="free-row"><div><p class="card-title" style="margin:0">لسه بتجرّب؟</p>' +
        '<p class="muted" style="margin:2px 0 0">أول صفحتين مجانًا على حسابك — من غير أي دفع.</p></div>' +
        '<a class="btn-wide outline" style="width:auto;padding:10px 18px" href="/login">ابدأ مجانًا</a></div>' +
        '<p class="launch-offer">٧٠ صفحة كل يوم على كل باقة — الحد بيتصفّر كل يوم الساعة ١٢ بالليل بتوقيت مصر.</p>' +
        '<p class="pay-note">الدفع InstaPay على <b>' + esc((cfg.pay && cfg.pay.instapay) || '') + '</b> · بعد التحويل ابعتلنا الصورة على واتساب، والكود بيوصلك في نفس اليوم.</p>';
    }).catch(function () {
      host.innerHTML = '<p class="muted center">مش قادر أحمّل الأسعار دلوقتي. جرّب تحديث الصفحة.</p>';
    });
  }

  /* ---------- كروت الأسعار في الصفحة الرئيسية ---------- */
  function initHomePlans() {
    var host = $('#homePlans');
    if (!host) return;
    api('/api/config').then(function (cfg) {
      var p = (cfg && cfg.prices) || {};
      var keys = ['month', 'three', 'term'].filter(function (k) { return p[k]; });
      var html = keys.map(function (k) {
        var it = p[k];
        var best = k === 'three';
        return '<div class="mini-plan' + (best ? ' best' : '') + '">' +
          '<div class="mini-name">' + esc(it.label) + '</div>' +
          '<div class="mini-price">' + Number(it.price || 0).toLocaleString('en-US') + ' <small>جنيه</small></div>' +
          '<div class="mini-note">' + (it.was ? '<s>' + Number(it.was).toLocaleString('en-US') + '</s> · توفير ' + Number(it.was - it.price).toLocaleString('en-US') : num(it.days || 0) + ' يوم') + '</div>' +
        '</div>';
      }).join('');
      host.innerHTML = '<p class="launch-offer">٧٠ صفحة كل يوم على كل باقة — الحد بيتصفّر كل يوم الساعة ١٢ بالليل بتوقيت مصر.</p>' +
        '<div class="mini-plans">' + html + '</div>' +
        '<div class="free-row" style="max-width:760px;margin:14px auto 0">' +
          '<div><p class="card-title" style="margin:0">تدفع بكود مرة واحدة</p>' +
          '<p class="muted" style="margin:3px 0 0">الاشتراك بيفتح على حسابك ويفضل معاك على أي جهاز. أول صفحتين مجانًا.</p></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<a class="btn-wide primary" style="width:auto;padding:10px 18px" href="/pricing">شوف الباقات</a>' +
            '<a class="btn-wide outline" style="width:auto;padding:10px 18px" href="/account#subscribe">عندك كود؟</a>' +
          '</div>' +
        '</div>';
    }).catch(function () { host.innerHTML = ''; });
  }

  function boot() {
    initHomePlans();
    initLogin();
    initAccount();
    initPricing();
    api('/api/config').then(renderBanner).catch(function () {});
    loadAccount().then(function () { renderHeaderSlot(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
