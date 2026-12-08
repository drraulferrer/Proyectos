/* Crónicas D&D: descarga en bloque de los mapas de una historia. Arma un .zip sin comprimir (las imágenes ya vienen
   comprimidas) y decide qué imágenes de cada lugar entran y con qué nombre.
   Sin dependencias y sin tocar la página: script normal (window.ZIPS), probado con node --test. */
(function (g) {
  "use strict";

  var TABLA = (function () {
    var T = [], c, n, k;
    for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T.push(c >>> 0); }
    return T;
  })();
  var EXT = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
  var V_PLANO = "2:";

  function crc32(u) {
    var c = 0xffffffff;
    for (var i = 0; i < u.length; i++) c = TABLA[(c ^ u[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  /* Un nombre de archivo que vale en cualquier sistema: minúsculas, sin acentos y solo letras, cifras y guiones. */
  function nombre(t) {
    var s = String(t == null ? "" : t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
    return s || "mapa";
  }
  function ext(tipo) { return Object.prototype.hasOwnProperty.call(EXT, tipo) ? EXT[tipo] : "jpg"; }
  function dos(n) { return (n < 10 ? "0" : "") + n; }

  /* Qué imágenes guardadas en el navegador entran, en el orden de los lugares: k es la clave en IndexedDB y name el
     nombre sin extensión. Un mapa antiguo (sin tablero cenital) solo tiene la imagen en perspectiva, que es ambientación. */
  function lista(places, maps) {
    var M = {}, visto = {}, L = [], n = 0;
    (Array.isArray(maps) ? maps : []).forEach(function (m) { if (m && m.id) M[m.id] = m; });
    (Array.isArray(places) ? places : []).forEach(function (p) {
      var m = p && p.map ? M[p.map] : null;
      if (!m || visto[m.id] || !m.src || m.src.t !== "idb") return;
      visto[m.id] = 1; n++;
      var base = dos(n) + "-" + nombre(p.title || m.name);
      L.push({ k: m.id, name: base + (m.cen ? "-tablero" : "-ambientacion") });
      if (m.amb) L.push({ k: "amb-" + m.id, name: base + "-ambientacion" });
      if (typeof m.plan === "string" && m.plan.indexOf(V_PLANO) === 0) L.push({ k: "plan-" + m.id, name: base + "-plano" });
    });
    return L;
  }

  function unico(name, usados) {
    var i = name.lastIndexOf("."), a = i > 0 ? name.slice(0, i) : name, b = i > 0 ? name.slice(i) : "", r = name, n = 1;
    while (usados[r]) { n++; r = a + "-" + n + b; }
    usados[r] = 1;
    return r;
  }

  /* files: [{name, data: Uint8Array}]. Devuelve los bytes del .zip (método 0, sin comprimir). */
  function armar(files, cuando) {
    var d = cuando instanceof Date && !isNaN(cuando) ? cuando : new Date(), usados = {}, partes = [], central = [], pos = 0;
    var hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dia = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    (Array.isArray(files) ? files : []).forEach(function (f) {
      if (!f || !(f.data instanceof Uint8Array)) return;
      var nm = new TextEncoder().encode(unico(String(f.name || "archivo"), usados)), crc = crc32(f.data), n = f.data.length;
      var cab = new DataView(new ArrayBuffer(30));
      cab.setUint32(0, 0x04034b50, true); cab.setUint16(4, 20, true); cab.setUint16(6, 0x0800, true); cab.setUint16(8, 0, true);
      cab.setUint16(10, hora, true); cab.setUint16(12, dia, true); cab.setUint32(14, crc, true); cab.setUint32(18, n, true); cab.setUint32(22, n, true);
      cab.setUint16(26, nm.length, true); cab.setUint16(28, 0, true);
      var cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true); cen.setUint16(10, 0, true);
      cen.setUint16(12, hora, true); cen.setUint16(14, dia, true); cen.setUint32(16, crc, true); cen.setUint32(20, n, true); cen.setUint32(24, n, true);
      cen.setUint16(28, nm.length, true); cen.setUint32(42, pos, true);
      partes.push(new Uint8Array(cab.buffer), nm, f.data);
      central.push(new Uint8Array(cen.buffer), nm);
      pos += 30 + nm.length + n;
    });
    var tam = central.reduce(function (a, x) { return a + x.length; }, 0), fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, central.length / 2, true); fin.setUint16(10, central.length / 2, true); fin.setUint32(12, tam, true); fin.setUint32(16, pos, true);
    var todo = partes.concat(central, [new Uint8Array(fin.buffer)]), out = new Uint8Array(pos + tam + 22), o = 0;
    todo.forEach(function (x) { out.set(x, o); o += x.length; });
    return out;
  }

  g.ZIPS = { crc32: crc32, nombre: nombre, ext: ext, lista: lista, armar: armar };
})(typeof window !== "undefined" ? window : globalThis);
