/* كاتب PDF صغير: يحوّل صفحات Canvas لملف PDF بمقاس A4 */
(function (global) {
  'use strict';

  var A4 = { w: 595.28, h: 841.89 };

  function strToBytes(s) {
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
    return out;
  }

  function canvasJpeg(canvas, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (!blob) return reject(new Error('jpeg encode failed'));
        var fr = new FileReader();
        fr.onload = function () { resolve(new Uint8Array(fr.result)); };
        fr.onerror = reject;
        fr.readAsArrayBuffer(blob);
      }, 'image/jpeg', quality || 0.94);
    });
  }

  function build(items) {
    var chunks = [], length = 0, offsets = [];
    function push(part) {
      var bytes = typeof part === 'string' ? strToBytes(part) : part;
      chunks.push(bytes); length += bytes.length;
    }
    function objStart(num) { offsets[num] = length; push(num + ' 0 obj\n'); }

    push('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');

    var pageObj = [], contentObj = [], imgObj = [];
    var next = 3;
    for (var i = 0; i < items.length; i++) {
      pageObj.push(next++); contentObj.push(next++); imgObj.push(next++);
    }
    var totalObjs = next - 1;

    objStart(1); push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    var kids = pageObj.map(function (n) { return n + ' 0 R'; }).join(' ');
    objStart(2); push('<< /Type /Pages /Kids [' + kids + '] /Count ' + items.length + ' >>\nendobj\n');

    for (var p = 0; p < items.length; p++) {
      var it = items[p];
      objStart(pageObj[p]);
      push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + A4.w + ' ' + A4.h + '] ' +
        '/Resources << /XObject << /Im0 ' + imgObj[p] + ' 0 R >> >> /Contents ' + contentObj[p] + ' 0 R >>\nendobj\n');

      var stream = 'q ' + A4.w + ' 0 0 ' + A4.h + ' 0 0 cm /Im0 Do Q';
      objStart(contentObj[p]);
      push('<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream\nendobj\n');

      objStart(imgObj[p]);
      push('<< /Type /XObject /Subtype /Image /Width ' + it.width + ' /Height ' + it.height +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + it.jpeg.length + ' >>\nstream\n');
      push(it.jpeg);
      push('\nendstream\nendobj\n');
    }

    var xrefPos = length;
    var xref = 'xref\n0 ' + (totalObjs + 1) + '\n0000000000 65535 f \n';
    for (var n = 1; n <= totalObjs; n++) {
      var off = String(offsets[n] || 0);
      while (off.length < 10) off = '0' + off;
      xref += off + ' 00000 n \n';
    }
    push(xref);
    push('trailer\n<< /Size ' + (totalObjs + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n');

    var out = new Uint8Array(length), pos = 0;
    for (var c = 0; c < chunks.length; c++) { out.set(chunks[c], pos); pos += chunks[c].length; }
    return new Blob([out], { type: 'application/pdf' });
  }

  global.PDFWriter = { build: build, canvasJpeg: canvasJpeg, A4: A4 };
})(window);
