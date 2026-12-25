/* استخراج النص من الملفات: TXT / DOCX / PDF */
(function (global) {
  'use strict';

  function decodeEntities(s) {
    return s.replace(/&(#x?[0-9a-fA-F]+|amp|lt|gt|quot|apos|nbsp);/g, function (m, e) {
      if (e === 'amp') return '&';
      if (e === 'lt') return '<';
      if (e === 'gt') return '>';
      if (e === 'quot') return '"';
      if (e === 'apos') return "'";
      if (e === 'nbsp') return ' ';
      if (e.charAt(1) === 'x' || e.charAt(1) === 'X') return String.fromCharCode(parseInt(e.slice(2), 16));
      if (e.charAt(0) === '#') return String.fromCharCode(parseInt(e.slice(1), 10));
      return m;
    });
  }

  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

  async function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('no-inflate');
    var ds = new DecompressionStream('deflate-raw');
    var stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function readZipEntry(buf, wanted) {
    var eocd = -1;
    for (var i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) {
      if (u32(buf, i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('bad-zip');
    var count = u16(buf, eocd + 10);
    var pos = u32(buf, eocd + 16);
    for (var n = 0; n < count; n++) {
      if (u32(buf, pos) !== 0x02014b50) break;
      var method = u16(buf, pos + 10);
      var compSize = u32(buf, pos + 20);
      var nameLen = u16(buf, pos + 28);
      var extraLen = u16(buf, pos + 30);
      var commentLen = u16(buf, pos + 32);
      var localOff = u32(buf, pos + 42);
      var name = new TextDecoder('utf-8').decode(buf.subarray(pos + 46, pos + 46 + nameLen));
      if (name === wanted) {
        var lNameLen = u16(buf, localOff + 26);
        var lExtraLen = u16(buf, localOff + 28);
        var dataStart = localOff + 30 + lNameLen + lExtraLen;
        var data = buf.subarray(dataStart, dataStart + compSize);
        if (method === 0) return data;
        return await inflateRaw(data);
      }
      pos += 46 + nameLen + extraLen + commentLen;
    }
    throw new Error('entry-not-found');
  }

  async function docxText(file) {
    var buf = new Uint8Array(await file.arrayBuffer());
    var xmlBytes = await readZipEntry(buf, 'word/document.xml');
    var xml = new TextDecoder('utf-8').decode(xmlBytes);
    var text = xml
      .replace(/<w:br\s*\/>/g, '\n')
      .replace(/<w:tab\s*\/>/g, ' ')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<[^>]+>/g, '');
    return decodeEntities(text).replace(/\n{3,}/g, '\n\n').trim();
  }

  function loadPdfJs() {
    if (global.pdfjsLib) return Promise.resolve(global.pdfjsLib);
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'assets/vendor/pdfjs/pdf.min.js';
      s.onload = function () {
        try {
          global.pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdfjs/pdf.worker.min.js';
          resolve(global.pdfjsLib);
        } catch (e) { reject(e); }
      };
      s.onerror = function () { reject(new Error('pdfjs-load')); };
      document.head.appendChild(s);
    });
  }

  function normArabic(s) {
    try { return s.normalize('NFKC'); } catch (e) { return s; }
  }

  function scriptOf(ch) {
    if (/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(ch)) return 'ar';
    if (/[A-Za-z]/.test(ch)) return 'en';
    return 'neutral';
  }

  function boxGap(a, b) {
    var aL = a.x, aR = a.x + a.w, bL = b.x, bR = b.x + b.w;
    return Math.max(bL - aR, aL - bR);
  }

  function assembleLine(items, fontSize) {
    if (!items.length) return '';
    var arr = items.slice().sort(function (a, b) { return a.x - b.x; });
    var groups = [];
    for (var i = 0; i < arr.length; i++) {
      var sc = scriptOf(arr[i].str.charAt(0));
      var last = groups[groups.length - 1];
      if (last && last.sc === sc) last.items.push(arr[i]);
      else groups.push({ sc: sc, items: [arr[i]] });
    }
    for (var g = 0; g < groups.length; g++) if (groups[g].sc === 'ar') groups[g].items.reverse();
    var firstStrong = null;
    for (var f = 0; f < groups.length; f++) if (groups[f].sc !== 'neutral') { firstStrong = groups[f]; break; }
    var rtl = firstStrong ? firstStrong.sc === 'ar' : false;
    if (rtl) groups.reverse();
    var seq = [];
    for (var k = 0; k < groups.length; k++) for (var j = 0; j < groups[k].items.length; j++) seq.push(groups[k].items[j]);
    var out = '';
    for (var n = 0; n < seq.length; n++) {
      if (n > 0 && boxGap(seq[n - 1], seq[n]) > fontSize * 0.2) out += ' ';
      out += seq[n].str;
    }
    return out;
  }

  async function pdfText(file) {
    var pdfjs = await loadPdfJs();
    var data = new Uint8Array(await file.arrayBuffer());
    var doc = await pdfjs.getDocument({ data: data }).promise;
    var out = [];
    for (var p = 1; p <= Math.min(doc.numPages, 60); p++) {
      var page = await doc.getPage(p);
      var content = await page.getTextContent();
      var lines = [], cur = null;
      for (var i = 0; i < content.items.length; i++) {
        var it = content.items[i];
        if (typeof it.str !== 'string' || !it.str.length) continue;
        var tr = it.transform || [1, 0, 0, 1, 0, 0];
        var y = Math.round(tr[5] * 10) / 10;
        var size = Math.abs(tr[3] || tr[0]) || 12;
        var x = tr[4];
        var w = it.width || 0;
        if (!cur || Math.abs(cur.y - y) > Math.max(2, size * 0.4)) {
          cur = { y: y, size: size, items: [] };
          lines.push(cur);
        }
        cur.items.push({ str: it.str, x: x, w: w });
        cur.size = Math.max(cur.size, size);
      }
      lines.sort(function (a, b) { return b.y - a.y; });
      var parts = [];
      for (var L = 0; L < lines.length; L++) {
        var line = assembleLine(lines[L].items, lines[L].size || 12).replace(/[\u200b\u200e\u200f\ufeff]/g, '').trim();
        if (!line) continue;
        var lead = line.match(/^[.،,؛;:!؟?]+/);
        if (lead && parts.length) {
          var prev = parts[parts.length - 1];
          if (prev.slice(-1) === lead[0]) { line = line.slice(lead[0].length).trim(); if (!line) continue; }
          else if (line.length === lead[0].length) { parts[parts.length - 1] = prev + lead[0]; continue; }
        }
        parts.push(line);
      }
      out.push(parts.join('\n'));
    }
    return normArabic(out.join('\n\n')).replace(/[ \t]{2,}/g, ' ').trim();
  }

  async function fromFile(file) {
    var name = (file.name || '').toLowerCase();
    if (/\.(txt|md|markdown|csv)$/.test(name) || (file.type || '').indexOf('text/') === 0) {
      return await file.text();
    }
    if (/\.docx$/.test(name)) return await docxText(file);
    if (/\.pdf$/.test(name) || file.type === 'application/pdf') return await pdfText(file);
    throw new Error('unsupported');
  }

  global.Extract = { fromFile: fromFile };
})(window);
