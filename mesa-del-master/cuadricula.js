/* Geometría del tablero: casillas cuadradas o hexagonales (punta arriba, filas impares media casilla a la derecha).
   Sirve igual para un mapa del máster (cell, hex) y para el tablero que reciben los jugadores (c, hx). */
(function (g) {
  "use strict";
  var R3 = Math.sqrt(3), GROSOR = 3, MAX = 8;
  function lado(m) { return m.cell || m.c; }
  function esHex(m) { return m.hex === true || m.hx === true; }
  function radio(m) { return lado(m) / R3; }
  function impar(y) { return Math.abs(y % 2); }
  function grosor(m) { var n = typeof m.gw === "number" && isFinite(m.gw) ? m.gw : GROSOR; return Math.max(0, Math.min(MAX, n)); }
  function columnas(m) { return Math.max(1, Math.ceil(m.w / lado(m))); }
  function filas(m) { var r = radio(m); return Math.max(1, Math.ceil(esHex(m) ? (m.h - r / 2) / (1.5 * r) - 1e-6 : m.h / lado(m))); }
  /* alto en píxeles de un mapa con esas filas */
  function alto(m, n) { return esHex(m) ? radio(m) * (1.5 * n + 0.5) : n * lado(m); }

  function uno(m, x, y) {
    var c = lado(m);
    return esHex(m) ? { x: m.ox + (x + 0.5 + impar(y) / 2) * c, y: m.oy + radio(m) * (1 + 1.5 * y) } : { x: m.ox + (x + 0.5) * c, y: m.oy + (y + 0.5) * c };
  }
  function bloque(x, y, s) { var L = [], n = s || 1; for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) L.push([x + i, y + j]); return L; }
  /* centro de una casilla o del bloque que ocupa una figura grande */
  function centro(m, x, y, s) {
    if (!s || s === 1) return uno(m, x, y);
    var L = bloque(x, y, s).map(function (q) { return uno(m, q[0], q[1]); });
    return { x: L.reduce(function (a, p) { return a + p.x; }, 0) / L.length, y: L.reduce(function (a, p) { return a + p.y; }, 0) / L.length };
  }
  function celda(m, px, py) {
    var c = lado(m);
    if (!esHex(m)) return { x: Math.floor((px - m.ox) / c), y: Math.floor((py - m.oy) / c) };
    var f = Math.floor((py - m.oy) / (1.5 * radio(m))), best = null, bd = Infinity;
    for (var y = f - 1; y <= f + 1; y++) {
      var x0 = Math.floor((px - m.ox) / c - impar(y) / 2);
      for (var x = x0 - 1; x <= x0 + 1; x++) { var p = uno(m, x, y), d = (p.x - px) * (p.x - px) + (p.y - py) * (p.y - py); if (d < bd) { bd = d; best = { x: x, y: y }; } }
    }
    return best;
  }
  function pasos(m, x0, y0, x1, y1) {
    if (!esHex(m)) return Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    var dq = (x1 - (y1 - impar(y1)) / 2) - (x0 - (y0 - impar(y0)) / 2), dr = y1 - y0;
    return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
  }
  /* pasos entre dos figuras, contando todo lo que ocupan */
  function dist(m, a, b) {
    var best = Infinity, B = bloque(b.x, b.y, b.size);
    bloque(a.x, a.y, a.size).forEach(function (p) { B.forEach(function (q) { best = Math.min(best, pasos(m, p[0], p[1], q[0], q[1])); }); });
    return best;
  }
  function vecinas(m, x, y) {
    var L = [];
    for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) if ((i || j) && pasos(m, x, y, x + i, y + j) === 1) L.push([x + i, y + j]);
    return L;
  }
  /* casillas que cruza la recta entre dos centros; el orden de los extremos no cambia el camino */
  function linea(m, x0, y0, x1, y1) {
    if (y1 < y0 || (y1 === y0 && x1 < x0)) return linea(m, x1, y1, x0, y0).reverse();
    var n = pasos(m, x0, y0, x1, y1), a = uno(m, x0, y0), b = uno(m, x1, y1), e = lado(m) * 1e-4, L = [[x0, y0]];
    for (var i = 1; i < n; i++) { var q = celda(m, a.x + (b.x - a.x) * i / n + e, a.y + (b.y - a.y) * i / n + e / 3); L.push([q.x, q.y]); }
    if (n) L.push([x1, y1]);
    return L;
  }
  function enRadio(m, x, y, r) {
    var L = [];
    for (var j = -r; j <= r; j++) for (var i = -r - 1; i <= r + 1; i++) if (pasos(m, x, y, x + i, y + j) <= r) L.push([x + i, y + j]);
    return L;
  }
  /* contorno de una casilla, listo para el atributo «d»; k la agranda un poco para que no queden rendijas */
  function contorno(m, x, y, k) {
    var p = uno(m, x, y), z = k || 1, c = lado(m) / 2 * z, r = radio(m) * z;
    if (!esHex(m)) return "M" + (p.x - c) + " " + (p.y - c) + "h" + 2 * c + "v" + 2 * c + "h" + -2 * c + "z";
    return "M" + p.x + " " + (p.y - r) + "l" + c + " " + r / 2 + "v" + r + "l" + -c + " " + r / 2 + "l" + -c + " " + -r / 2 + "v" + -r + "z";
  }
  /* estado(x, y): 0 sin explorar, 1 explorada pero fuera de la vista, 2 a la vista */
  function niebla(m, estado) {
    var C = columnas(m), F = filas(m), o = [], t = [];
    for (var y = -1; y <= F; y++) for (var x = -1; x <= C; x++) {
      var e = estado(Math.max(0, Math.min(C - 1, x)), Math.max(0, Math.min(F - 1, y)));
      if (e !== 2) (e ? t : o).push(contorno(m, x, y, 1.02));
    }
    return { oscura: o.join(""), tenue: t.join("") };
  }
  /* patrón SVG de la cuadrícula: línea clara sobre un borde oscuro para que se vea en cualquier mapa. Grosor en proporción a la casilla */
  function patron(m, id) {
    var w = grosor(m); if (!w) return "";
    var c = lado(m), r = radio(m), h = esHex(m) ? 3 * r : c, a = w * c / 100,
      d = esHex(m) ? "M0 " + r / 2 + "L" + c / 2 + " 0L" + c + " " + r / 2 + "V" + 1.5 * r + "L" + c / 2 + " " + 2 * r + "L0 " + 1.5 * r + "zM" + c / 2 + " " + 2 * r + "V" + 3 * r + "M0 " + 3.5 * r + "L" + c / 2 + " " + 3 * r + "L" + c + " " + 3.5 * r : "M0 0H" + c + "V" + c + "H0z";
    return '<pattern id="' + id + '" width="' + c + '" height="' + h + '" patternUnits="userSpaceOnUse" x="' + m.ox + '" y="' + m.oy + '">' +
      '<path class="gl0" d="' + d + '" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="' + a * 2 + '"/><path class="gl" d="' + d + '" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="' + a + '"/></pattern>';
  }
  /* El mismo mapa con la otra forma: figuras, terreno y niebla pasan a la casilla que cae en su sitio. No modifica el original. */
  function convertir(m, aHex) {
    if (esHex(m) === !!aHex) return m;
    var n = {}, k; for (k in m) n[k] = m[k];
    n.hex = !!aHex;
    var C = columnas(n), F = filas(n), usada = {};
    function dentro(q) { return q.x >= 0 && q.y >= 0 && q.x < C && q.y < F; }
    function sitio(p) {
      var q = celda(n, p.x, p.y); q = { x: Math.max(0, Math.min(C - 1, q.x)), y: Math.max(0, Math.min(F - 1, q.y)) };
      if (!usada[q.x + "," + q.y]) return q;
      for (var r = 1; r < 6; r++) {
        var L = enRadio(n, q.x, q.y, r).map(function (a) { return { x: a[0], y: a[1] }; }).filter(function (a) { return dentro(a) && !usada[a.x + "," + a.y]; })
          .sort(function (a, b) { var s = uno(n, a.x, a.y), t = uno(n, b.x, b.y); return Math.hypot(s.x - p.x, s.y - p.y) - Math.hypot(t.x - p.x, t.y - p.y); });
        if (L.length) return L[0];
      }
      return q;
    }
    n.tokens = (m.tokens || []).map(function (t) {
      var o = {}, z; for (z in t) o[z] = t[z];
      var q = sitio(uno(m, t.x, t.y)); usada[q.x + "," + q.y] = 1; o.x = q.x; o.y = q.y; return o;
    });
    function viejo(x, y) { var p = uno(n, x, y), q = celda(m, p.x, p.y); return { x: Math.max(0, Math.min(columnas(m) - 1, q.x)), y: Math.max(0, Math.min(filas(m) - 1, q.y)) }; }
    if (m.ter) {
      n.ter = {};
      Object.keys(m.ter).forEach(function (cl) { var q = cl.split(","), p = uno(m, +q[0], +q[1]), d = celda(n, p.x, p.y); if (dentro(d)) n.ter[d.x + "," + d.y] = m.ter[cl]; });
    }
    if (m.fog && Array.isArray(m.fog.r) && m.fog.r.length) {
      var f = {}; for (k in m.fog) f[k] = m.fog[k];
      f.r = [];
      for (var y = 0; y < F; y++) { var s = ""; for (var x = 0; x < C; x++) { var v = viejo(x, y); s += (m.fog.r[v.y] || "").charAt(v.x) === "1" ? "1" : "0"; } f.r.push(s); }
      n.fog = f;
    }
    return n;
  }

  g.CUADRICULA = { esHex: esHex, grosor: grosor, columnas: columnas, filas: filas, alto: alto, centro: centro, celda: celda, pasos: pasos, dist: dist, bloque: bloque, vecinas: vecinas, linea: linea, enRadio: enRadio, contorno: contorno, niebla: niebla, patron: patron, convertir: convertir };
})(typeof window !== "undefined" ? window : globalThis);
