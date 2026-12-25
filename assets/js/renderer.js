/* خطّي — محرك الرسم: يوزّع النص على ورق ويطلعه بخط إيد */
(function (global) {
  'use strict';

  var PAGE = { w: 794, h: 1123 }; // A4 @96dpi

  var PAPERS = {
    ruled:       { ar: 'كشكول مسطر',      en: 'Lined notebook', style: 'ruled',  bg: '#fffdf7', line: '#bcd3e8', margin: '#e9a9a9', lineH: 34 },
    ruledNarrow: { ar: 'مسطر ضيق',         en: 'Narrow ruled',   style: 'ruled',  bg: '#fffdf7', line: '#c6d8ea', margin: '#e9a9a9', lineH: 28 },
    grid:        { ar: 'ورق مربعات',       en: 'Grid',           style: 'grid',   bg: '#fffdf7', line: '#c8dced', margin: '#e9a9a9', lineH: 30, cell: 30 },
    dotted:      { ar: 'ورق نقطي',         en: 'Dotted',         style: 'dotted', bg: '#fffdf7', line: '#b9c6d2', margin: '#e9a9a9', lineH: 30, cell: 30 },
    blank:       { ar: 'سادة أبيض',        en: 'Plain white',    style: 'blank',  bg: '#ffffff', line: '#dde3e8', margin: '#e9a9a9', lineH: 38 },
    cream:       { ar: 'كريمي مسطر',       en: 'Cream lined',    style: 'ruled',  bg: '#fdf6e6', line: '#d8c9a8', margin: '#dda8a8', lineH: 34 },
    yellow:      { ar: 'أصفر (نوتة)',      en: 'Legal pad',      style: 'ruled',  bg: '#fffce3', line: '#d8d2a8', margin: '#dda8a8', lineH: 32 },
    ivory:       { ar: 'عاجي سادة',        en: 'Ivory plain',    style: 'blank',  bg: '#fbf7ee', line: '#e3ddd0', margin: '#dda8a8', lineH: 38 }
  };

  var PENS = {
    blue:    { ar: 'أزرق',        en: 'Blue',      rgb: [26, 74, 158] },
    navy:    { ar: 'أزرق غامق',   en: 'Navy',      rgb: [21, 45, 94] },
    black:   { ar: 'أسود',        en: 'Black',     rgb: [28, 28, 32] },
    pencil:  { ar: 'رصاص',        en: 'Pencil',    rgb: [78, 82, 88] },
    green:   { ar: 'أخضر',        en: 'Green',     rgb: [22, 84, 62] },
    red:     { ar: 'أحمر',        en: 'Red',       rgb: [150, 40, 40] }
  };

  var PEN_TYPES = {
    rotring:   { ar: 'جاف رفيع (روتو)', en: 'Fine ballpoint (Rotring)', alpha: 0.6, weight: 0.12, blots: 0.06 },
    ballpoint: { ar: 'جاف',      en: 'Ballpoint', alpha: 0.92, weight: 1.0, blots: 0.35 },
    gel:       { ar: 'جل',       en: 'Gel',       alpha: 1.0,  weight: 1.15, blots: 0.75 },
    pencil:    { ar: 'رصاص',     en: 'Pencil',    alpha: 0.55, weight: 0.8, blots: 0.0 },
    marker:    { ar: 'فلوماستر', en: 'Marker',    alpha: 0.98, weight: 1.6, blots: 0.5 }
  };

  var AR_FONTS = [
    { id: 'Playpen Sans Arabic', ar: 'بلايبن (إيد بسيطة)', en: 'Playpen (clean hand)', weight: 400 },
    { id: 'Aref Ruqaa',      ar: 'رقعة (عارف)',      en: 'Aref Ruqaa',      weight: 400 },
    { id: 'Aref Ruqaa Ink',  ar: 'رقعة بالحبر',      en: 'Aref Ruqaa Ink',  weight: 400 },
    { id: 'Ruwudu',          ar: 'روودو',            en: 'Ruwudu',          weight: 400 },
    { id: 'Katibeh',         ar: 'كاتبة',            en: 'Katibeh',         weight: 400 },
    { id: 'Marhey',          ar: 'مرحّ',             en: 'Marhey',          weight: 400 },
    { id: 'Lemonada',        ar: 'ليمونادة',         en: 'Lemonada',        weight: 400 },
    { id: 'Baloo Bhaijaan 2',ar: 'بالو',             en: 'Baloo Bhaijaan 2',weight: 400 }
  ];

  var EN_FONTS = [
    { id: 'Caveat',       ar: 'كافيات',      en: 'Caveat',       weight: 400 },
    { id: 'Patrick Hand', ar: 'باتريك هاند', en: 'Patrick Hand', weight: 400 },
    { id: 'Kalam',        ar: 'كلام',        en: 'Kalam',        weight: 400 },
    { id: 'Indie Flower', ar: 'إندي فلاور',  en: 'Indie Flower', weight: 400 },
    { id: 'Sedgwick Ave', ar: 'Sedgwick Ave', en: 'Sedgwick Ave', weight: 400 },
    { id: 'Over the Rainbow', ar: 'Over the Rainbow', en: 'Over the Rainbow', weight: 400 },
    { id: 'Walter Turncoat', ar: 'Walter Turncoat', en: 'Walter Turncoat', weight: 400 },
    { id: 'Grape Nuts', ar: 'Grape Nuts', en: 'Grape Nuts', weight: 400 },
    { id: 'Mynerve', ar: 'Mynerve', en: 'Mynerve', weight: 400 },
    { id: 'Swanky and Moo Moo', ar: 'Swanky and Moo Moo', en: 'Swanky and Moo Moo', weight: 400 },
    { id: 'Neucha', ar: 'Neucha', en: 'Neucha', weight: 400 },
    { id: 'Architects Daughter', ar: 'Architects Daughter', en: 'Architects Daughter', weight: 400 },
    { id: 'Edu NSW ACT Foundation', ar: 'Edu NSW ACT Foundation', en: 'Edu NSW ACT Foundation', weight: 400 },
    { id: 'Handlee', ar: 'Handlee', en: 'Handlee', weight: 400 },
    { id: 'Rock Salt', ar: 'Rock Salt', en: 'Rock Salt', weight: 400 },
    { id: 'Zeyada', ar: 'Zeyada', en: 'Zeyada', weight: 400 },
    { id: 'Give You Glory', ar: 'Give You Glory', en: 'Give You Glory', weight: 400 },
    { id: 'Dawning of a New Day', ar: 'Dawning of a New Day', en: 'Dawning of a New Day', weight: 400 },
    { id: 'Just Me Again Down Here', ar: 'Just Me Again Down Here', en: 'Just Me Again Down Here', weight: 400 },
    { id: 'Reenie Beanie', ar: 'Reenie Beanie', en: 'Reenie Beanie', weight: 400 },
    { id: 'Homemade Apple', ar: 'Homemade Apple', en: 'Homemade Apple', weight: 400 },
    { id: 'Nothing You Could Do', ar: 'Nothing You Could Do', en: 'Nothing You Could Do', weight: 400 },
    { id: 'Loved by the King', ar: 'Loved by the King', en: 'Loved by the King', weight: 400 },
    { id: 'Kristi', ar: 'Kristi', en: 'Kristi', weight: 400 },
    { id: 'Waiting for the Sunrise', ar: 'Waiting for the Sunrise', en: 'Waiting for the Sunrise', weight: 400 },
    { id: 'Square Peg', ar: 'Square Peg', en: 'Square Peg', weight: 400 },
    { id: 'Shadows Into Light', ar: 'Shadows Into Light', en: 'Shadows Into Light', weight: 400 },
    { id: 'Sue Ellen Francisco', ar: 'Sue Ellen Francisco', en: 'Sue Ellen Francisco', weight: 400 },
    { id: 'Covered By Your Grace', ar: 'Covered By Your Grace', en: 'Covered By Your Grace', weight: 400 },
    { id: 'Annie Use Your Telescope', ar: 'Annie Use Your Telescope', en: 'Annie Use Your Telescope', weight: 400 },
    { id: 'Gochi Hand', ar: 'Gochi Hand', en: 'Gochi Hand', weight: 400 },
    { id: 'Nanum Pen Script', ar: 'Nanum Pen Script', en: 'Nanum Pen Script', weight: 400 },
    { id: 'La Belle Aurore', ar: 'La Belle Aurore', en: 'La Belle Aurore', weight: 400 },
    { id: 'Gloria Hallelujah', ar: 'Gloria Hallelujah', en: 'Gloria Hallelujah', weight: 400 },
    { id: 'Coming Soon', ar: 'Coming Soon', en: 'Coming Soon', weight: 400 },
    { id: 'Schoolbell', ar: 'Schoolbell', en: 'Schoolbell', weight: 400 },
    { id: 'Edu SA Beginner', ar: 'Edu SA Beginner', en: 'Edu SA Beginner', weight: 400 },
    { id: 'Cedarville Cursive', ar: 'Cedarville Cursive', en: 'Cedarville Cursive', weight: 400 },
    { id: 'Bad Script', ar: 'Bad Script', en: 'Bad Script', weight: 400 },
    { id: 'Playwrite US Trad', ar: 'Playwrite US Trad', en: 'Playwrite US Trad', weight: 400 }
  ];

  var NONJOIN = 'اأإآدذرزوؤةىئء';
  var MARK = /[\u064B-\u0652\u0670\u06D6-\u06ED\u0653-\u0655]/;

  var measureCanvas = document.createElement('canvas');
  var mctx = measureCanvas.getContext('2d');

  function isArabic(ch) { return /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(ch); }
  function hasArabic(s) { return /[\u0600-\u06FF]/.test(s); }

  function splitSegments(word) {
    var segs = [], start = 0;
    for (var i = 0; i < word.length; i++) {
      var ch = word.charAt(i);
      if (MARK.test(ch)) continue;
      if (NONJOIN.indexOf(ch) !== -1) {
        var j = i + 1;
        while (j < word.length && MARK.test(word.charAt(j))) j++;
        if (j < word.length) { segs.push(word.slice(start, j)); start = j; i = j - 1; }
      }
    }
    if (start < word.length) segs.push(word.slice(start));
    return segs.length ? segs : [word];
  }

  function fontStr(size, family, weight) { return (weight || 400) + ' ' + size + 'px "' + family + '"'; }

  /* deterministic pseudo-random so a page always looks the same */
  function rng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function pickFont(word, state) {
    return hasArabic(word) ? state.arFont : state.enFont;
  }

  function measure(word, size, state) {
    var f = pickFont(word, state);
    mctx.font = fontStr(size, f.id, f.weight);
    var segs = hasArabic(word) ? splitSegments(word) : [word];
    var w = 0;
    for (var i = 0; i < segs.length; i++) w += mctx.measureText(segs[i]).width;
    return w;
  }

  function stripBidi(s) {
    return String(s == null ? '' : s).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u061c]/g, '');
  }

  function textDirection(text) {
    var ar = 0, lat = 0;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (isArabic(ch)) ar++;
      else if (/[A-Za-z]/.test(ch)) lat++;
    }
    return ar >= lat ? 'rtl' : 'ltr';
  }

  function geometry(state) {
    var paper = PAPERS[state.paper];
    var size = state.fontSize;
    var spacing = state.spacing || 1;
    var lineH = Math.round(Math.max(paper.lineH, Math.round(size * 1.42)) * spacing);
    var marginX = 62;
    var left = 56;
    var right = PAGE.w - marginX - 16;
    var firstBaseline = (state.headerOn ? 150 : 120);
    var bottom = PAGE.h - 84;
    return { paper: paper, size: size, lineH: lineH, left: left, right: right, top: firstBaseline, bottom: bottom };
  }

  var BRACKETS = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<' };
  function mirrorBrackets(w) {
    var out = '';
    for (var i = 0; i < w.length; i++) {
      var ch = w.charAt(i);
      out += BRACKETS[ch] || ch;
    }
    return out;
  }

  function layoutLines(text, state) {
    var g = geometry(state);
    var maxW = g.right - g.left;
    var lines = [];
    var paragraphs = stripBidi(text).replace(/\r/g, '').split(/\n/);
    for (var p = 0; p < paragraphs.length; p++) {
      var para = paragraphs[p].trim();
      if (!para) { lines.push({ empty: true }); continue; }
      var dir = textDirection(para);
      var heading = /^#\s?/.test(para);
      if (heading) para = para.replace(/^#\s?/, '');
      var raw = para.split(/\s+/);
      var words = [];
      var splitTokens = [];
      for (var si = 0; si < raw.length; si++) {
        var tk0 = raw[si];
        if (hasArabic(tk0) && /[A-Za-z]/.test(tk0)) {
          var parts = tk0.match(/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]+|[^\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]+/g) || [tk0];
          for (var pi = 0; pi < parts.length; pi++) if (parts[pi].length) splitTokens.push(parts[pi]);
        } else {
          splitTokens.push(tk0);
        }
      }
      raw = splitTokens;
      for (var wi = 0; wi < raw.length; wi++) {
        var tk = raw[wi];
        var prev = words.length ? words[words.length - 1] : '';
        if (prev && !hasArabic(tk) && !hasArabic(prev) && /[A-Za-z0-9]/.test(tk) && /[A-Za-z0-9]/.test(prev)) {
          words[words.length - 1] = prev + ' ' + tk;
        } else {
          words.push(tk);
        }
      }

      var cur = [], curW = 0, spaceW = g.size * 0.34;
      for (var i = 0; i < words.length; i++) {
        var w = measure(words[i], g.size, state);
        var add = cur.length ? spaceW + w : w;
        if (curW + add > maxW && cur.length) {
          lines.push({ words: cur, dir: dir, width: curW, heading: heading });
          cur = [words[i]]; curW = w;
        } else { cur.push(words[i]); curW += add; }
      }
      if (cur.length) lines.push({ words: cur, dir: dir, width: curW, heading: heading });
    }
    return lines;
  }

  function paginate(lines, state) {
    var g = geometry(state);
    var perPage = Math.max(1, Math.floor((g.bottom - g.top) / g.lineH) + 1);
    var pages = [], cur = [], used = 0;
    for (var i = 0; i < lines.length; i++) {
      if (used + 1 > perPage) { pages.push(cur); cur = []; used = 0; }
      cur.push(lines[i]); used++;
    }
    if (cur.length || !pages.length) pages.push(cur);
    return pages;
  }

  function drawPaper(ctx, state) {
    var g = geometry(state), paper = g.paper;
    ctx.fillStyle = paper.bg;
    ctx.fillRect(0, 0, PAGE.w, PAGE.h);

    if (paper.style === 'ruled' || paper.style === 'grid' || paper.style === 'dotted') {
      ctx.save();
      ctx.strokeStyle = paper.line;
      ctx.lineWidth = 1;
      if (paper.style === 'ruled') {
        for (var y = g.top + 6; y < PAGE.h - 40; y += g.lineH) {
          ctx.beginPath(); ctx.moveTo(44, y + .5); ctx.lineTo(PAGE.w - 44, y + .5); ctx.stroke();
        }
      } else if (paper.style === 'grid') {
        var c = paper.cell || 30;
        ctx.globalAlpha = .75;
        for (var x = 44; x < PAGE.w - 40; x += c) { ctx.beginPath(); ctx.moveTo(x + .5, 50); ctx.lineTo(x + .5, PAGE.h - 50); ctx.stroke(); }
        for (var yy = 50; yy < PAGE.h - 50; yy += c) { ctx.beginPath(); ctx.moveTo(44, yy + .5); ctx.lineTo(PAGE.w - 44, yy + .5); ctx.stroke(); }
      } else {
        ctx.fillStyle = paper.line;
        var cc = paper.cell || 30;
        for (var gx = 50; gx < PAGE.w - 44; gx += cc) for (var gy = 56; gy < PAGE.h - 50; gy += cc) {
          ctx.beginPath(); ctx.arc(gx, gy, 1.15, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    // margin line (right side for Arabic notebooks)
    if (paper.style !== 'blank') {
      ctx.save();
      ctx.strokeStyle = paper.margin;
      ctx.globalAlpha = .85;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(PAGE.w - 62, 52); ctx.lineTo(PAGE.w - 62, PAGE.h - 46); ctx.stroke();
      ctx.restore();
    }

    // punch holes on the right edge
    if (paper.style === 'ruled' || paper.style === 'grid' || paper.style === 'dotted') {
      ctx.save();
      for (var k = 0; k < 3; k++) {
        var hy = PAGE.h * (0.22 + k * 0.28);
        var grad = ctx.createRadialGradient(PAGE.w - 22, hy, 1, PAGE.w - 22, hy, 9);
        grad.addColorStop(0, 'rgba(140,132,120,.55)');
        grad.addColorStop(1, 'rgba(140,132,120,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(PAGE.w - 22, hy, 9, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawLine(ctx, line, y, state, g, rand, dir, opts) {
    opts = opts || {};
    var reveal = opts.reveal == null ? 1 : opts.reveal;
    if (reveal <= 0) return;
    if (line.empty) return;
    var size = g.size;
    var pen = PENS[state.pen] || PENS.blue;
    var spaceW = size * 0.34;
    var cursor = dir === 'rtl' ? g.right : g.left;
    var fatigue = opts.fatigue || 0;
    var tiltAmt = (state.tilt == null ? 0.35 : state.tilt);
    var lineDy = (rand() - .5) * (1.2 + tiltAmt * 2.2) + fatigue * tiltAmt * 3.2;
    var lineTilt = (rand() - .5) * (0.004 + tiltAmt * 0.01) + fatigue * tiltAmt * 0.012;

    ctx.save();
    ctx.translate((rand() - .5) * tiltAmt * 1.4 - fatigue * tiltAmt * 2.2, y + lineDy);
    ctx.rotate(lineTilt);
    ctx.textBaseline = 'alphabetic';

    var wordLimit = Math.round(line.words.length * reveal);
    var boxes = opts.boxes;
    for (var i = 0; i < line.words.length; i++) {
      if (i >= wordLimit) break;
      var word = line.words[i];
      var f = pickFont(word, state);
      ctx.font = fontStr(size, f.id, f.weight);
      var latinWord = !hasArabic(word);
      var segs = latinWord ? [word] : splitSegments(word);
      var segM = [];
      var wordW = 0;
      for (var s = 0; s < segs.length; s++) {
        var adv = ctx.measureText(segs[s]).width;
        segM.push(adv);
        wordW += adv;
      }

      var wleft = dir === 'rtl' ? (cursor - wordW) : cursor;
      var segCursor = latinWord ? wleft : (wleft + wordW);
      for (var k = 0; k < segs.length; k++) {
        var seg = segs[k];
        var segW = segM[k];
        var ptype = PEN_TYPES[state.penType] || PEN_TYPES.ballpoint;
        var alpha = (0.84 + rand() * 0.16) * ptype.alpha * (opts.ink || 1);
        var jk = (state.jitter == null ? 0.6 : state.jitter / 100);
        var jx = (rand() - .5) * (0.3 + 2.9 * jk);
        var jy = (rand() - .5) * (0.5 + 5.6 * jk);
        var wave = Math.sin((segCursor + line.width * 0.35) / Math.max(60, g.right - g.left) * Math.PI * 2.4) * (0.2 + 4.4 * jk);
        var rot = (rand() - .5) * (0.003 + 0.03 * jk);
        var sy = 1 + (rand() - .5) * (0.01 + 0.075 * jk);
        var th = Math.max(0, (rand() - .35) * 0.55 * jk) * ((PEN_TYPES[state.penType] || PEN_TYPES.ballpoint).weight || 1);
        ctx.save();
        ctx.direction = latinWord ? 'ltr' : 'rtl';
        if (latinWord) {
          ctx.translate(segCursor + jx, jy + wave);
          ctx.textAlign = 'left';
        } else {
          ctx.translate(segCursor + jx, jy + wave);
          ctx.textAlign = 'right';
        }
        ctx.rotate(rot);
        ctx.scale(1, sy);
        var ink = 'rgba(' + pen.rgb[0] + ',' + pen.rgb[1] + ',' + pen.rgb[2] + ',' + alpha.toFixed(3) + ')';
        ctx.fillStyle = ink;
        ctx.fillText(seg, 0, 0);
        if (th > 0.03) {
          ctx.lineWidth = th;
          ctx.strokeStyle = ink;
          ctx.lineJoin = 'round';
          ctx.strokeText(seg, 0, 0);
        }
        ctx.restore();
        if (!latinWord) segCursor -= (segW + 0.15 + (rand() - .5) * 1.7 * jk);
      }
      if (boxes) boxes.push({ x: wleft, w: wordW, dir: dir, line: line, text: word });
      cursor += (dir === 'rtl' ? -(wordW + spaceW) : (wordW + spaceW));
    }
    if (opts.underline) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = Math.max(1, g.size * 0.055 * ((PEN_TYPES[state.penType] || PEN_TYPES.ballpoint).weight));
      var x1 = dir === 'rtl' ? g.right : g.left;
      var x2 = dir === 'rtl' ? g.right - (line.width || 0) : g.left + (line.width || 0);
      ctx.beginPath(); ctx.moveTo(x1, g.size * 0.28); ctx.lineTo(x2, g.size * 0.28); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCover(ctx, state) {
    var g = geometry(state), size = g.size;
    var pen = PENS[state.pen] || PENS.blue;
    var rand = rng(7);
    var c = state.cover || {};
    var lines = [];
    if (c.heading) lines.push({ text: c.heading, size: size * 1.55, gap: size * 2.6 });
    if (c.subject) lines.push({ text: 'المادة: ' + c.subject, size: size * 1.15, gap: size * 2.2 });
    if (c.name) lines.push({ text: 'الاسم: ' + c.name, size: size * 1.15, gap: size * 1.9 });
    if (c.id) lines.push({ text: 'الرقم الجامعي: ' + c.id, size: size * 1.15, gap: size * 1.9 });
    if (c.doctor) lines.push({ text: 'د. ' + c.doctor, size: size * 1.15, gap: size * 1.9 });
    if (!lines.length) return;

    var y = PAGE.h * 0.26;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      var f = pickFont(ln.text, state);
      ctx.font = fontStr(Math.round(ln.size), f.id, f.weight);
      var words = ln.text.split(/\s+/);
      var total = 0;
      for (var w = 0; w < words.length; w++) total += ctx.measureText(words[w]).width + ln.size * 0.3;
      var cx = PAGE.w / 2 + total / 2;
      for (var j = 0; j < words.length; j++) {
        var ww = ctx.measureText(words[j]).width;
        ctx.save();
        ctx.translate(cx + (rand() - .5), y + (rand() - .5) * 2);
        ctx.rotate((rand() - .5) * 0.012);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(' + pen.rgb[0] + ',' + pen.rgb[1] + ',' + pen.rgb[2] + ',' + (0.86 + rand() * 0.14).toFixed(3) + ')';
        ctx.fillText(words[j], 0, 0);
        ctx.restore();
        cx -= (ww + ln.size * 0.3);
      }
      y += ln.gap;
    }
    ctx.restore();
  }

  var Khatti = {
    PAGE: PAGE, PAPERS: PAPERS, PENS: PENS, PEN_TYPES: PEN_TYPES, AR_FONTS: AR_FONTS, EN_FONTS: EN_FONTS,
    geometry: geometry,
    build: function (state) {
      var lines = layoutLines(state.text, state);
      var pages = paginate(lines, state);
      var out = [];
      if (state.coverOn) out.push({ cover: true, lines: [] });
      for (var i = 0; i < pages.length; i++) out.push({ cover: false, lines: pages[i] });
      return out;
    },
    draw: function (ctx, state, page) {
      drawPaper(ctx, state);
      var g = geometry(state);
      var pen = PENS[state.pen] || PENS.blue;
      var headPen = PENS[state.headPen] || PENS.red;

      function layer(paint, color) {
        var c = document.createElement('canvas');
        c.width = ctx.canvas.width; c.height = ctx.canvas.height;
        var lc = c.getContext('2d');
        var t = ctx.getTransform ? ctx.getTransform() : { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
        lc.setTransform(t.a, t.b, t.c, t.d, t.e, t.f);
        paint(lc);
        lc.setTransform(1, 0, 0, 1, 0, 0);
        lc.globalCompositeOperation = 'source-in';
        lc.fillStyle = 'rgb(' + color[0] + ',' + color[1] + ',' + color[2] + ')';
        lc.fillRect(0, 0, c.width, c.height);
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(c, 0, 0);
        ctx.restore();
      }

      var pageNo = (page.index || 0) + 1;
      var seed = 1234 + (page.index || 0) * 977;

      // whole-page skew: a real sheet is never perfectly straight
      var pageTilt = ((rng(seed)() - .5) * 0.012) * (state.tilt == null ? 0.35 : state.tilt) * 3;

      function withTilt(c) {
        c.translate(Khatti.PAGE.w / 2, Khatti.PAGE.h / 2);
        c.rotate(pageTilt);
        c.translate(-Khatti.PAGE.w / 2, -Khatti.PAGE.h / 2);
      }

      if (page.cover) {
        layer(function (c) { withTilt(c); drawCover(c, state); }, pen.rgb);
        return;
      }

      // header: name + date, page number
      if (state.headerOn) {
        layer(function (c) {
          withTilt(c);
          var rand = rng(seed + 11);
          var f = state.arFont;
          c.font = '400 ' + Math.round(g.size * 0.82) + 'px "' + f.id + '"';
          c.textAlign = 'right';
          c.fillStyle = 'rgba(0,0,0,.95)';
          var label = (state.headerName || '') + (state.headerDate ? '   ' + state.headerDate : '');
          if (label.trim()) c.fillText(label, g.right, 96);
          c.textAlign = 'center';
          c.font = '400 ' + Math.round(g.size * 0.78) + 'px "' + f.id + '"';
          c.fillText(String(pageNo), Khatti.PAGE.w / 2, Khatti.PAGE.h - 46);
        }, pen.rgb);
      }

      var ptype = PEN_TYPES[state.penType] || PEN_TYPES.ballpoint;
      var inkVariation = 0.93 + rng(seed + 77)() * 0.1;

      layer(function (c) {
        withTilt(c);
        var rand = rng(seed);
        var y = g.top;
        var n = page.lines.length || 1;
        if (ptype.blots > 0 && page.lines.length > 2) {
          var dots = 1 + Math.floor(rng(seed + 5)() * 3);
          for (var d = 0; d < dots; d++) {
            var bx = g.left + rng(seed + 90 + d)() * (g.right - g.left);
            var by = g.top + rng(seed + 200 + d)() * Math.min(g.bottom - g.top, page.lines.length * g.lineH);
            c.beginPath();
            c.arc(bx, by, 0.7 + rng(seed + 300 + d)() * 1.5, 0, Math.PI * 2);
            c.fillStyle = 'rgba(0,0,0,' + (0.35 * ptype.blots).toFixed(2) + ')';
            c.fill();
          }
        }
        var allBoxes = [];
        for (var i = 0; i < page.lines.length; i++) {
          var line = page.lines[i];
          var fatigue = i / n;
          line.__y = y;
          var rev = (state.reveal == null) ? 1 : Math.max(0, Math.min(1, state.reveal * page.lines.length - i));
          if (!line.heading) drawLine(c, line, y, state, g, rand, line.dir || 'rtl', { fatigue: fatigue, ink: inkVariation, reveal: rev, boxes: allBoxes });
          y += g.lineH;
        }

        if (state.corrections && allBoxes.length > 6) {
          var cr = rng(seed + 555);
          var picks = 1 + Math.floor(cr() * 2);
          for (var k = 0; k < picks; k++) {
            var box = allBoxes[Math.floor(cr() * allBoxes.length)];
            var ly = box.line.__y || g.top;
            var top = ly - g.size * 0.62;
            // شطب خفيف فوق الكلمة (النص بيفضل زي ما هو)
            c.strokeStyle = 'rgba(0,0,0,.8)';
            c.lineWidth = Math.max(1, g.size * 0.032);
            for (var t = 0; t < 2; t++) {
              c.beginPath();
              c.moveTo(box.x - box.w - 1, top + g.size * 0.5 + t * 2.4);
              c.lineTo(box.x + 1, top + g.size * 0.5 + t * 2.4);
              c.stroke();
            }
          }
        }
      }, pen.rgb);

      // headings on their own layer so they can carry a second colour
      layer(function (c) {
        withTilt(c);
        var rand = rng(seed + 31);
        var y = g.top;
        for (var i = 0; i < page.lines.length; i++) {
          var line = page.lines[i];
          if (line.heading && !line.empty) {
            var hrev = (state.reveal == null) ? 1 : Math.max(0, Math.min(1, state.reveal * page.lines.length - i));
            if (hrev > 0) drawLine(c, line, y, state, g, rand, line.dir || 'rtl', { underline: true, fatigue: i / (page.lines.length || 1), reveal: hrev });
          }
          y += g.lineH;
        }
      }, headPen.rgb);
    },
    splitSegments: splitSegments
  };

  global.Khatti = Khatti;
})(window);
