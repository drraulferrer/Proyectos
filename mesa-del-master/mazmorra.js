/* Crónicas D&D: genera mazmorras sin IA. Con la misma semilla, tamaño y estilo sale siempre la misma.
     generar({ t, e, s }): plano con salas, pasillos, puertas, entrada y sala del fondo.   tablero(M, lado): los campos del mapa.
     puestos(m, desde, n, lejos, ocupadas): casillas de suelo para colocar figuras.   ficha y limpia: lo que se guarda en m.maz.
   Plano: # roca · . suelo · ~ agua o escombro (terreno difícil) · o columna o peñasco (cobertura). Una puerta va en el borde, como en muros.js.
   Funciones puras. Script normal (window.MAZMORRA), probado con node --test. El dibujo está en mazmorra-dibujo.js. */
(function (g) {
  "use strict";

  var TAM = { p: { t: "Pequeña", w: 20, h: 15, n: 5, min: 4, sala: 6 }, m: { t: "Mediana", w: 30, h: 20, n: 8, min: 6, sala: 7 }, g: { t: "Grande", w: 40, h: 28, n: 12, min: 9, sala: 8 } };
  var ESTILO = { s: "Losas y puertas", c: "Cueva" };
  var TERRENO = { "#": "w", "~": "d", "o": "c" }, HUECO = 3, INTENTOS = 200;
  var LADOS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  function azar(s) {
    var a = s >>> 0;
    return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function entero(r, a, z) { return a + Math.floor(r() * (z - a + 1)); }
  function centro(r) { return { x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) }; }
  function lejos(a, b) { var p = centro(a), q = centro(b); return Math.abs(p.x - q.x) + Math.abs(p.y - q.y); }

  /* Salas al azar con tres casillas de roca entre ellas, para que quepa un pasillo que no roce ninguna. */
  function salas(r, T) {
    var L = [], i, s;
    for (i = 0; i < 500 && L.length < T.n; i++) {
      s = { w: entero(r, 4, T.sala), h: entero(r, 3, T.sala - 1) };
      s.x = entero(r, 1, T.w - 1 - s.w); s.y = entero(r, 1, T.h - 1 - s.h);
      if (L.every(function (o) { return s.x >= o.x + o.w + HUECO || o.x >= s.x + s.w + HUECO || s.y >= o.y + o.h + HUECO || o.y >= s.y + s.h + HUECO; })) L.push(s);
    }
    return L;
  }
  function cava(r, T, L, cueva) {
    var P = Array.from({ length: T.h }, function () { return new Array(T.w).fill("#"); });
    L.forEach(function (s) {
      for (var y = 0; y < s.h; y++) for (var x = 0; x < s.w; x++) {
        var a = (x + 0.5 - s.w / 2) / (s.w / 2), b = (y + 0.5 - s.h / 2) / (s.h / 2);
        if (!cueva || a * a + b * b <= 0.95 + r() * 0.3) P[s.y + y][s.x + x] = ".";
      }
    });
    return P;
  }

  /* Qué salas se unen: un árbol con los tramos más cortos y algún paso de más, para que haya vueltas. */
  function uniones(L) {
    var dentro = [0], U = [], pares = [], ya = {};
    while (dentro.length < L.length) {
      var m = null;
      dentro.forEach(function (i) { L.forEach(function (s, j) { var d = lejos(L[i], s); if (dentro.indexOf(j) < 0 && (!m || d < m.d)) m = { i: i, j: j, d: d }; }); });
      dentro.push(m.j); U.push([m.i, m.j]); ya[m.i + "," + m.j] = ya[m.j + "," + m.i] = 1;
    }
    L.forEach(function (a, i) { L.forEach(function (b, j) { if (i < j && !ya[i + "," + j]) pares.push([i, j, lejos(a, b)]); }); });
    return U.concat(pares.sort(function (a, b) { return a[2] - b[2]; }).slice(0, Math.floor(L.length / 4)).map(function (p) { return [p[0], p[1]]; }));
  }

  /* Los lados de una sala, del que mira a la otra al contrario: casilla de fuera y borde donde iría la puerta. */
  function salidas(P, T, a, b) {
    var p = centro(a), q = centro(b), dx = q.x - p.x, dy = q.y - p.y;
    return LADOS.map(function (d) {
      var h = d[0] !== 0, C = [], i, x, y;
      for (i = 0; i < (h ? a.h : a.w); i++) {
        x = h ? (d[0] < 0 ? a.x : a.x + a.w - 1) : a.x + i; y = h ? a.y + i : (d[1] < 0 ? a.y : a.y + a.h - 1);
        if (P[y][x] === ".") C.push({ x: x + d[0], y: y + d[1], k: (d[0] > 0 ? x + 1 : x) + "," + (d[1] > 0 ? y + 1 : y) + "," + (h ? "o" : "n") });
      }
      return { v: d[0] * dx + d[1] * dy, C: C.filter(function (c) { return c.x > 0 && c.y > 0 && c.x < T.w - 1 && c.y < T.h - 1; }) };
    }).filter(function (s) { return s.C.length; }).sort(function (s, t) { return t.v - s.v; }).map(function (s) { return s.C; });
  }

  /* El pasillo más corto entre dos casillas, con pocas esquinas y aprovechando los que ya hay. «veda» son las que rozan una sala. */
  function pasillo(P, T, veda, a, b) {
    var D = {}, antes = {}, cubos = [[]], c, q, k, fin = null;
    function apunta(x, y, d, v, de) { var n = x + "," + y + "," + d; if (D[n] != null && D[n] <= v) return; D[n] = v; antes[n] = de; (cubos[v] = cubos[v] || []).push([x, y, d]); }
    apunta(a.x, a.y, -1, 0, null);
    for (c = 0; c < cubos.length && !fin; c++) while (cubos[c] && cubos[c].length) {
      q = cubos[c].pop(); k = q.join(",");
      if (D[k] < c) continue;
      if (q[0] === b.x && q[1] === b.y) { fin = k; break; }
      LADOS.forEach(function (d, i) {
        var x = q[0] + d[0], y = q[1] + d[1], meta = x === b.x && y === b.y;
        if (x < 1 || y < 1 || x > T.w - 2 || y > T.h - 2 || P[y][x] === "." || !meta && veda[x + "," + y] && P[y][x] !== "+") return;
        apunta(x, y, i, c + (P[y][x] === "+" ? 1 : 2) + (q[2] >= 0 && q[2] !== i ? 3 : 0), k);
      });
    }
    for (c = []; fin; fin = antes[fin]) c.push(fin.split(",").slice(0, 2).map(Number));
    return c;
  }
  function vedadas(P) {
    var V = {};
    P.forEach(function (f, y) { f.forEach(function (c, x) { if (c === ".") LADOS.forEach(function (d) { V[(x + d[0]) + "," + (y + d[1])] = 1; }); }); });
    return V;
  }

  /* Une todas las salas o devuelve null. Una sala usa una sola salida por lado. */
  function une(r, P, T, L) {
    var veda = vedadas(P), hechas = L.map(function () { return {}; });
    function opciones(i, j) {
      return salidas(P, T, L[i], L[j]).map(function (C) {
        return C.filter(function (c) { return hechas[i][c.k]; })[0] || C[entero(r, Math.floor(C.length / 4), Math.ceil(C.length * 3 / 4) - 1)] || C[0];
      });
    }
    var bien = uniones(L).every(function (u, n) {
      var A = opciones(u[0], u[1]), B = opciones(u[1], u[0]);
      for (var i = 0; i < A.length; i++) for (var j = 0; j < B.length; j++) {
        var C = pasillo(P, T, veda, A[i], B[j]);
        if (!C.length) continue;
        C.forEach(function (c) { P[c[1]][c[0]] = "+"; });
        hechas[u[0]][A[i].k] = 1; hechas[u[1]][B[j].k] = 1;
        return true;
      }
      return n >= L.length - 1; // los pasos de más pueden faltar
    });
    return bien ? hechas.map(function (h) { return Object.keys(h); }) : null;
  }

  /* Pasos desde una casilla a todas las que se alcanzan, en orden de cercanía. */
  function marea(x0, y0, pasa) {
    var D = {}, Q = [[x0, y0, 0]], i;
    D[x0 + "," + y0] = 0;
    for (i = 0; i < Q.length; i++) LADOS.forEach(function (d) {
      var x = Q[i][0] + d[0], y = Q[i][1] + d[1], k = x + "," + y;
      if (D[k] == null && pasa(Q[i][0], Q[i][1], x, y)) { D[k] = Q[i][2] + 1; Q.push([x, y, D[k]]); }
    });
    return { D: D, Q: Q };
  }
  function abierto(P) { return function (a, b, x, y) { return !!P[y] && P[y][x] !== undefined && P[y][x] !== "#"; }; }

  function ordena(P, L, puertas) {
    var T0 = L.map(function (s, i) { return { s: s, k: puertas[i], b: Math.min(s.x, s.y, P[0].length - s.x - s.w, P.length - s.y - s.h) }; });
    var e = T0.slice().sort(function (a, b) { return a.k.length - b.k.length || a.b - b.b; })[0], c = centro(e.s), D = marea(c.x, c.y, abierto(P)).D;
    return T0.map(function (t) { var q = centro(t.s); return { s: t.s, k: t.k, d: D[q.x + "," + q.y] }; }).sort(function (a, b) { return a.d - b.d; });
  }

  /* Columnas en las salas grandes y una con agua o escombro. El anillo de fuera queda libre, así que no tapan ningún paso. */
  function viste(r, P, O) {
    var medio = O.slice(1, -1), moja = medio.length ? medio[entero(r, 0, medio.length - 1)] : null;
    medio.forEach(function (o) {
      var s = o.s, x, y;
      if (o === moja) { for (y = s.y + 1; y < s.y + s.h - 1; y++) for (x = s.x + 1; x < s.x + s.w - 1; x++) if (P[y][x] === "." && r() < 0.8) P[y][x] = "~"; }
      else if (s.w >= 6 && s.h >= 5 && r() < 0.7) [[1, 1], [s.w - 2, 1], [1, s.h - 2], [s.w - 2, s.h - 2]].forEach(function (c) { if (P[s.y + c[1]][s.x + c[0]] === ".") P[s.y + c[1]][s.x + c[0]] = "o"; });
    });
  }

  function intento(semilla, t, e) {
    var r = azar(semilla), T = TAM[t], L = salas(r, T);
    if (L.length < T.min) return null;
    var P = cava(r, T, L, e === "c"), pasos = une(r, P, T, L);
    if (!pasos) return null;
    P = P.map(function (f) { return f.map(function (c) { return c === "+" ? "." : c; }); });
    var O = ordena(P, L, pasos), ini = centro(O[0].s), V = marea(ini.x, ini.y, abierto(P)).D, mur = {};
    if (O.some(function (o) { return o.d == null; })) return null;
    P = P.map(function (f, y) { return f.map(function (c, x) { return V[x + "," + y] == null ? "#" : c; }); }); // un rincón de cueva suelto vuelve a ser roca
    viste(r, P, O);
    if (e !== "c") O.forEach(function (o) { o.k.forEach(function (k) { if (r() < 0.65) mur[k] = "p"; }); });
    return { t: t, e: e, plano: P.map(function (f) { return f.join(""); }), mur: mur, ent: ini, fin: centro(O[O.length - 1].s),
      salas: O.map(function (o, i) { return { n: i + 1, x: o.s.x, y: o.s.y, w: o.s.w, h: o.s.h, pasos: o.k.length }; }) };
  }

  function generar(op) {
    op = op || {};
    var t = TAM[op.t] ? op.t : "m", e = ESTILO[op.e] ? op.e : "s", s = Math.floor(Number(op.s)) >>> 0, M = null, i;
    for (i = 0; i < INTENTOS && !M; i++) M = intento(s + i * 1000003 >>> 0, t, e);
    if (!M) throw new Error("No ha salido ninguna mazmorra con la semilla " + s);
    return Object.assign({ s: s }, M);
  }

  function texto(M) {
    var n = M.salas.length, agua = M.salas.filter(function (r) { return M.plano.slice(r.y, r.y + r.h).some(function (f) { return f.slice(r.x, r.x + r.w).indexOf("~") >= 0; }); })[0];
    return (M.e === "c" ? "Cueva" : "Mazmorra") + " de " + n + " salas unidas por pasillos de una casilla. Se entra por la escalera de la sala 1. La sala " + n + " es la más alejada y guarda un cofre." +
      (agua ? " La sala " + agua.n + " está " + (M.e === "c" ? "encharcada" : "llena de escombros") + "." : "");
  }
  function tablero(M, lado) {
    var ter = {};
    M.plano.forEach(function (f, y) { Array.from(f).forEach(function (c, x) { if (TERRENO[c]) ter[x + "," + y] = TERRENO[c]; }); });
    return { w: M.plano[0].length * lado, h: M.plano.length * lado, cell: lado, ox: 0, oy: 0, ter: ter, mur: Object.assign({}, M.mur), rum: { x: M.fin.x, y: M.fin.y, f: 1 }, desc: texto(M) };
  }

  /* Hasta n casillas de suelo libres, las primeras a «separa» pasos de «desde». Antes las que se alcanzan sin abrir puertas. */
  function puestos(m, desde, n, separa, ocupadas) {
    var CQ = g.CUADRICULA, C = CQ.columnas(m), F = CQ.filas(m), ya = {}, R = [];
    function suelo(x, y) { return x >= 0 && y >= 0 && x < C && y < F && (m.ter || {})[x + "," + y] !== "w"; }
    (ocupadas || []).forEach(function (q) { ya[q[0] + "," + q[1]] = 1; });
    [function (a, b, x, y) { return suelo(x, y) && g.MUROS.pasa(m, a, b, x, y, 1); }, function (a, b, x, y) { return suelo(x, y); }].forEach(function (pasa) {
      marea(desde.x, desde.y, pasa).Q.slice().sort(function (a, b) { return Math.abs(a[2] - separa) - Math.abs(b[2] - separa); }).forEach(function (q) {
        var k = q[0] + "," + q[1];
        if (R.length < n && !ya[k]) { ya[k] = 1; R.push([q[0], q[1]]); }
      });
    });
    return R;
  }

  /* m.maz: con qué se hizo, para volver a dibujarla al imprimir, y dónde está cada sala. «v» es la imagen a la que corresponde. */
  function ficha(M, v) {
    return { s: M.s, t: M.t, e: M.e, v: String(v), ent: { x: M.ent.x, y: M.ent.y }, salas: M.salas.map(function (r) { return { n: r.n, x: r.x, y: r.y, w: r.w, h: r.h }; }) };
  }
  function limpia(z) {
    function n(v) { return Number.isInteger(v) && v >= 0 && v < 1000; }
    if (!z || typeof z !== "object" || !Number.isInteger(z.s) || z.s < 0 || z.s > 4294967295 || !TAM[z.t] || !ESTILO[z.e] || !z.ent || !n(z.ent.x) || !n(z.ent.y) || !Array.isArray(z.salas)) return null;
    var L = z.salas.filter(function (r) { return r && n(r.n) && n(r.x) && n(r.y) && n(r.w) && n(r.h); }).slice(0, 40);
    return L.length ? ficha(Object.assign({}, z, { salas: L }), z.v) : null;
  }

  g.MAZMORRA = { TAM: TAM, ESTILO: ESTILO, generar: generar, tablero: tablero, texto: texto, puestos: puestos, ficha: ficha, limpia: limpia };
})(typeof window !== "undefined" ? window : globalThis);
