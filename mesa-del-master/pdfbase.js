/* Crónicas D&D: escribe un PDF con dibujo, texto y campos que se pueden rellenar. No sabe nada de personajes: la
   plantilla está en fichapdf.js. Las medidas van en puntos, desde arriba a la izquierda, como en una pantalla.
     hoja(ancho, alto): las órdenes de dibujo de una página.   crea({ ancho, alto, paginas: [{ dib, campos, fotos }] }): los bytes.
     fotos: [{ n, w, h, b }], con n el nombre que usa hoja().imagen y b un JPEG en color como texto binario.
   Sin dependencias y sin tocar la página: script normal (window.PDFBASE), probado con node --test. */
(function (g) {
  "use strict";

  /* Ancho de cada letra de Helvetica, del espacio a la virgulilla, en milésimas del cuerpo; y las de Helvetica negrita. */
  var FINA = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  var NEGRA = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
    975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
    333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
  var WIN = { "€": 0x80, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97 };
  var ALTURA = 1.17;

  function txt(v) { return typeof v === "string" || typeof v === "number" ? String(v).replace(/\u2212/g, "-").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim() : ""; }
  function n1(v) { return (Math.round(v * 100) / 100).toString(); }

  /* A la codificación de las letras del PDF; lo que no existe en ella pierde la tilde o sale como interrogación. */
  function codigo(ch) {
    var c = ch.codePointAt(0);
    if (c < 0x7f || c >= 0xa0 && c <= 0xff) return c;
    if (WIN[ch]) return WIN[ch];
    var b = ch.normalize("NFD").codePointAt(0);
    return b < 0x7f ? b : 63;
  }
  function hex(n, d) { return n.toString(16).toUpperCase().padStart(d, "0"); }
  function pinta(t) { return "<" + Array.from(t).map(function (ch) { return hex(codigo(ch), 2); }).join("") + ">"; }
  function guarda(t) { var s = "FEFF"; for (var i = 0; i < t.length; i++) s += hex(t.charCodeAt(i), 4); return "<" + s + ">"; }
  function ancho(t, s, negra) {
    var L = negra ? NEGRA : FINA;
    return Array.from(t).reduce(function (a, ch) { var b = ch.normalize("NFD").codePointAt(0); return a + (b >= 32 && b < 127 ? L[b - 32] : 600); }, 0) * s / 1000;
  }

  /* Un párrafo en líneas de w puntos como mucho; una palabra más ancha que la línea se parte. */
  function parte(t, w, s) {
    var L = [], cur = "";
    t.split(" ").forEach(function (p) {
      var q = cur ? cur + " " + p : p;
      if (ancho(q, s) <= w) { cur = q; return; }
      if (cur) L.push(cur);
      cur = "";
      Array.from(p).forEach(function (ch) { if (cur && ancho(cur + ch, s) > w) { L.push(cur); cur = ""; } cur += ch; });
    });
    return L.concat(cur);
  }
  function lineas(t, w, s) { return t.split("\n").reduce(function (L, p) { return L.concat(parte(p, w, s)); }, []); }

  /* El cuerpo con el que un texto cabe en su caja, entre s y min; si ni así cabe, las líneas que entran y corta = true.
     El visor de Apple vuelve a componer los campos de varias líneas: empieza más abajo redondea hacia arriba el alto del renglón y solo usa cuerpos enteros. */
  function cabe(t, w, h, s, min) {
    var L, caben;
    for (;; s--) {
      L = lineas(t, w - 8, s); caben = Math.floor((h - 9) / Math.ceil(s * ALTURA));
      if (L.length <= caben) return { s: s, L: L, corta: false };
      if (s - 1 < min) return { s: s, L: L.slice(0, Math.max(1, caben)), corta: true };
    }
  }

  /* ---- dibujo ---- */

  function letra(t, x, y, s, negra, gris) { return "BT " + (gris || 0) + " g /" + (negra ? "HeBo" : "Helv") + " " + n1(s) + " Tf " + n1(x) + " " + n1(y) + " Td " + pinta(t) + " Tj ET\n"; }
  function arco(x, y, rx, ry) {
    var k = .5523, p = function () { return Array.prototype.map.call(arguments, n1).join(" "); };
    return p(x + rx, y) + " m " + p(x + rx, y + k * ry, x + k * rx, y + ry, x, y + ry) + " c " + p(x - k * rx, y + ry, x - rx, y + k * ry, x - rx, y) + " c " +
      p(x - rx, y - k * ry, x - k * rx, y - ry, x, y - ry) + " c " + p(x + k * rx, y - ry, x + rx, y - k * ry, x + rx, y) + " c h ";
  }

  /* Junta las órdenes de una página. gris: 0 negro, 1 blanco. En texto, c centra en x y w es el ancho máximo. */
  function hoja(W, H) {
    var o = "";
    return {
      texto: function (t, x, y, s, e) {
        e = e || {};
        var a = ancho(t, s, e.b);
        if (e.w && a > e.w) { s = s * e.w / a; a = e.w; }
        o += letra(t, e.c ? x - a / 2 : e.d ? x - a : x, H - y, s, e.b, e.g);
      },
      linea: function (x1, y1, x2, y2, w, gris) { o += n1(gris == null ? .6 : gris) + " G " + n1(w || .6) + " w " + n1(x1) + " " + n1(H - y1) + " m " + n1(x2) + " " + n1(H - y2) + " l S\n"; },
      forma: function (P, w, gris) { o += n1(gris == null ? .6 : gris) + " G " + n1(w || 1.2) + " w " + P.map(function (p, i) { return n1(p[0]) + " " + n1(H - p[1]) + (i ? " l" : " m"); }).join(" ") + " h S\n"; },
      ovalo: function (x, y, rx, ry, w, gris) { o += n1(gris == null ? .6 : gris) + " G 1 g " + n1(w || 1.2) + " w " + arco(x, H - y, rx, ry) + "B\n"; },
      relleno: function (x, y, w, h, gris) { o += n1(gris || 0) + " g " + n1(x) + " " + n1(H - y - h) + " " + n1(w) + " " + n1(h) + " re f\n"; },
      imagen: function (n, x, y, w, h) { o += "q " + n1(w) + " 0 0 " + n1(h) + " " + n1(x) + " " + n1(H - y - h) + " cm /" + n + " Do Q\n"; },
      sale: function () { return o; }
    };
  }

  /* ---- campos ---- */

  /* En una línea se dejan 9 puntos de aire: con menos, el visor de Apple corta el final («+11» sale «+1»).
     Sin su dibujo, los visores que no lo calculan (el del iPhone, por ejemplo) enseñarían el campo vacío. */
  function apTexto(c) {
    var v = c.v, s = c.s, L;
    if (c.multi) { var q = cabe(v, c.w, c.h, s, c.min || 6); s = q.s; L = q.L; if (q.corta) L[L.length - 1] = L[L.length - 1].replace(/.{0,2}$/, "…"); }
    else { L = [v.replace(/\n/g, " ")]; if (L[0]) s = Math.max(4, Math.min(s, s * (c.w - 9) / ancho(L[0], s, c.b))); }
    var y0 = c.multi ? c.h - 2 - s * .8 : (c.h - s * .72) / 2;
    c.cuerpo = s;
    return "/Tx BMC q 0 0 " + n1(c.w) + " " + n1(c.h) + " re W n\n" + L.map(function (t, i) { return t ? letra(t, c.c ? Math.max(1, (c.w - ancho(t, s, c.b)) / 2) : c.multi ? 3 : 1.5, y0 - i * s * ALTURA, s, c.b) : ""; }).join("") + "Q EMC";
  }
  /* Una casilla: rombo o, en competencias, círculo. */
  function apCasilla(c, si) {
    var m = c.w / 2, r = m - .8, f = function (q) { return c.redonda ? arco(m, m, q, q) : [[m, m + q], [m + q, m], [m, m - q], [m - q, m]].map(function (p, i) { return n1(p[0]) + " " + n1(p[1]) + (i ? " l" : " m"); }).join(" ") + " h "; };
    return "q 0 G 1 g 0.9 w " + f(r) + "B " + (si ? "0 g " + f(r * .62) + "f " : "") + "Q";
  }

  function flujo(dic, s) { return "<< " + dic + " /Length " + s.length + " >>\nstream\n" + s + "\nendstream"; }

  function objetos(d) {
    var O = [null, null, null], pon = function (s) { O.push(s); return O.length; };
    var LET = "/Type /Font /Subtype /Type1 /Encoding /WinAnsiEncoding /BaseFont /Helvetica", he = pon("<< " + LET + " >>"), hb = pon("<< " + LET + "-Bold >>");
    var fuentes = "/Font << /Helv " + he + " 0 R /HeBo " + hb + " 0 R >>", todos = [], pags = [];
    var forma = function (c, s) { return pon(flujo("/Type /XObject /Subtype /Form /BBox [0 0 " + n1(c.w) + " " + n1(c.h) + "] /Resources << " + fuentes + " >>", s)); };
    d.paginas.forEach(function (P) {
      var pag = O.length + 1; O.push(null);
      var A = P.campos.map(function (c) {
        var caja = [c.x, d.alto - c.y - c.h, c.x + c.w, d.alto - c.y].map(n1).join(" "), com = "<< /Type /Annot /Subtype /Widget /F 4 /T (" + c.n + ") /TU " + guarda(c.tu || c.n) + " /Rect [" + caja + "] /P " + pag + " 0 R ";
        if (c.casilla) return pon(com + "/FT /Btn /V /" + (c.v ? "Yes" : "Off") + " /AS /" + (c.v ? "Yes" : "Off") + " /AP << /N << /Yes " + forma(c, apCasilla(c, true)) + " 0 R /Off " + forma(c, apCasilla(c, false)) + " 0 R >> >> >>");
        var ap = forma(c, apTexto(c));
        return pon(com + "/FT /Tx /V " + guarda(c.v) + " /DA (/" + (c.b ? "HeBo " : "Helv ") + n1(c.multi ? c.cuerpo : c.v ? c.cuerpo : 0) + " Tf 0 g) /Q " + (c.c ? 1 : 0) + " /Ff " + (c.multi ? 4096 : 0) + " /AP << /N " + ap + " 0 R >> >>");
      });
      var cont = pon(flujo("", P.dib)), fotos = (P.fotos || []).map(function (f) { return "/" + f.n + " " + pon(flujo("/Type /XObject /Subtype /Image /Width " + f.w + " /Height " + f.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode", f.b)) + " 0 R"; });
      O[pag - 1] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + d.ancho + " " + d.alto + "] /Resources << " + fuentes + (fotos.length ? " /XObject << " + fotos.join(" ") + " >>" : "") + " >> /Contents " + cont + " 0 R /Annots [" + A.map(function (n) { return n + " 0 R"; }).join(" ") + "] >>";
      todos = todos.concat(A); pags.push(pag);
    });
    O[0] = "<< /Type /Catalog /Pages 2 0 R /AcroForm 3 0 R /Lang (es-ES) >>";
    O[1] = "<< /Type /Pages /Count " + pags.length + " /Kids [" + pags.map(function (n) { return n + " 0 R"; }).join(" ") + "] >>";
    O[2] = "<< /Fields [" + todos.map(function (n) { return n + " 0 R"; }).join(" ") + "] /DA (/Helv 0 Tf 0 g) /DR << " + fuentes + " >> >>";
    return O;
  }

  /* Los textos van en hexadecimal y las fotos son un JPEG con una letra por byte, así que las posiciones salen de contar letras. */
  function crea(d) {
    var s = "%PDF-1.7\n", pos = [], O = objetos(d);
    O.forEach(function (x, i) { pos.push(s.length); s += (i + 1) + " 0 obj\n" + x + "\nendobj\n"; });
    var xref = s.length;
    s += "xref\n0 " + (O.length + 1) + "\n0000000000 65535 f \n" + pos.map(function (p) { return String(p).padStart(10, "0") + " 00000 n \n"; }).join("") +
      "trailer\n<< /Size " + (O.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    var b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }

  g.PDFBASE = { txt: txt, ancho: ancho, lineas: lineas, cabe: cabe, hoja: hoja, crea: crea };
})(typeof window !== "undefined" ? window : globalThis);
