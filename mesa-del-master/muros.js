/* Crónicas D&D: muros finos y puertas. Van en el borde entre dos casillas y no ocupan ninguna, así que una habitación
   mide lo que mide. Se guardan en el mapa como m.mur = { "x,y,o": "m", "x,y,n": "p" }: «o» es el borde izquierdo de la
   casilla y «n» el de arriba; «m» es muro, «p» puerta cerrada y «a» puerta abierta. Solo en mapas de casillas cuadradas.
   Funciones puras: no tocan el mapa. Script normal (window.MUROS), probado con node --test. */
(function (g) {
  "use strict";

  var CQ = g.CUADRICULA, CLAVE = /^\d{1,4},\d{1,4},[on]$/, TIPO = { m: 1, p: 2, a: 3 }, MAX = 3000;

  function hay(m) { return !!(m && m.mur) && !CQ.esHex(m); }
  function firme(M, x, y, l) { var v = M[x + "," + y + "," + l]; return v === "m" || v === "p"; }

  /* El borde que queda cerca de un punto del mapa, o "" si cae en medio de la casilla, en un cruce o fuera.
     Con «l» («o» o «n») solo mira los bordes de esa dirección. */
  function borde(m, px, py, l) {
    if (CQ.esHex(m)) return "";
    var C = CQ.columnas(m), F = CQ.filas(m), u = (px - m.ox) / m.cell, v = (py - m.oy) / m.cell, x = Math.floor(u), y = Math.floor(v), a = u - x, b = v - y;
    if (x < 0 || y < 0 || x >= C || y >= F) return "";
    var L = [[a, x, y, "o"], [1 - a, x + 1, y, "o"], [b, x, y, "n"], [1 - b, x, y + 1, "n"]].filter(function (p) { return !l || p[3] === l; }).sort(function (p, q) { return p[0] - q[0]; })[0];
    var t = L[3] === "o" ? b : a; // por dónde cae a lo largo del borde
    if (L[0] > 0.3 || t < 0.15 || t > 0.85 || (L[3] === "o" ? L[1] < 1 || L[1] >= C : L[2] < 1 || L[2] >= F)) return "";
    return L[1] + "," + L[2] + "," + L[3];
  }
  function poner(M, k, v) {
    var r = Object.assign({}, M);
    if (TIPO[v]) r[k] = v; else delete r[k];
    return r;
  }
  function abrir(M, k) { var v = M && M[k]; return v === "p" ? poner(M, k, "a") : v === "a" ? poner(M, k, "p") : M; }

  /* Un paso entre casillas contiguas, para una figura de s × s. En diagonal no se corta la esquina de un muro. */
  function pasa(m, x0, y0, x1, y1, s) {
    if (!hay(m)) return true;
    var M = m.mur, dx = x1 - x0, dy = y1 - y0, i, j, cx, cy;
    s = s || 1;
    for (i = 0; i < s; i++) for (j = 0; j < s; j++) {
      if (i && firme(M, x1 + i, y1 + j, "o") || j && firme(M, x1 + i, y1 + j, "n")) return false; // no cabe con un muro por medio
      cx = Math.max(x0, x1) + i; cy = Math.max(y0, y1) + j;
      if (dx && dy) { if (firme(M, cx, cy, "o") || firme(M, cx, cy - 1, "o") || firme(M, cx, cy, "n") || firme(M, cx - 1, cy, "n")) return false; }
      else if (dx ? firme(M, cx, y1 + j, "o") : dy && firme(M, x1 + i, cy, "n")) return false;
    }
    return true;
  }

  /* De centro a centro: ¿cruza algún muro o puerta cerrada? Si pasa justo por un vértice hacen falta dos para tapar, o uno que acabe en una casilla de roca. */
  function ve(m, x0, y0, x1, y1) {
    if (!hay(m)) return true;
    var M = m.mur, dx = x1 - x0, dy = y1 - y0, i, p, c, r;
    function roca(X, Y) { return [[X, Y], [X - 1, Y], [X, Y - 1], [X - 1, Y - 1]].some(function (q) { return (m.ter || {})[q[0] + "," + q[1]] === "w"; }); }
    function vertice(X, Y) { var n = [firme(M, X, Y, "o"), firme(M, X, Y - 1, "o"), firme(M, X, Y, "n"), firme(M, X - 1, Y, "n")].filter(Boolean).length; return n > 1 || n === 1 && roca(X, Y); }
    /* junto al marco de una puerta tampoco se cuela la mirada rozando la roca; la de los extremos sí se ve */
    function marco(x, y, n) {
      if (!(n ? firme(M, x - 1, y, "n") || firme(M, x + 1, y, "n") : firme(M, x, y - 1, "o") || firme(M, x, y + 1, "o"))) return false;
      return [[x, y], n ? [x, y - 1] : [x - 1, y]].some(function (q) { return (m.ter || {})[q[0] + "," + q[1]] === "w" && !(q[0] === x0 && q[1] === y0) && !(q[0] === x1 && q[1] === y1); });
    }
    for (i = Math.min(x0, x1) + 1; i <= Math.max(x0, x1); i++) {
      p = y0 + 0.5 + dy * (i - x0 - 0.5) / dx; r = Math.round(p);
      if (Math.abs(p - r) < 1e-9) { if (vertice(i, r)) return false; } else if (firme(M, i, Math.floor(p), "o") || marco(i, Math.floor(p), false)) return false;
    }
    for (i = Math.min(y0, y1) + 1; i <= Math.max(y0, y1); i++) {
      c = x0 + 0.5 + dx * (i - y0 - 0.5) / dy; r = Math.round(c);
      if (Math.abs(c - r) >= 1e-9 && (firme(M, Math.floor(c), i, "n") || marco(Math.floor(c), i, true))) return false; // los vértices ya se han mirado
    }
    return true;
  }

  /* Lo mismo con las casillas de roca (ter = w): la de los extremos se ve, y entre dos que se tocan por la esquina no se cuela la mirada. */
  function libre(m, x0, y0, x1, y1) {
    var T = m.ter || {}, n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2, i, cx, cy, ax = x0, ay = y0;
    function w(x, y) { return T[x + "," + y] === "w"; }
    for (i = 1; i <= n; i++) {
      cx = Math.floor(x0 + 0.5 + (x1 - x0) * i / n); cy = Math.floor(y0 + 0.5 + (y1 - y0) * i / n);
      if ((cx !== x0 || cy !== y0) && (cx !== x1 || cy !== y1) && w(cx, cy) || cx !== ax && cy !== ay && w(cx, ay) && w(ax, cy)) return false;
      ax = cx; ay = cy;
    }
    return true;
  }

  /* ¿Queda alguna casilla de una junto a una casilla de la otra sin nada en medio? */
  function toca(m, a, b) {
    if (!hay(m)) return true;
    return CQ.bloque(a.x, a.y, a.size || 1).some(function (p) {
      return CQ.bloque(b.x, b.y, b.size || 1).some(function (q) { return Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1 && ve(m, p[0], p[1], q[0], q[1]); });
    });
  }

  /* Lo que viaja con el tablero: [x, y, 0 izquierda | 1 arriba, tipo]. Con niebla, solo lo que da a una casilla vista. */
  function lista(M, fog) {
    function vista(x, y) { return "12".indexOf((fog[y] || "").charAt(x) || "0") >= 0; }
    return Object.keys(M || {}).filter(function (k) { return CLAVE.test(k) && TIPO[M[k]]; }).map(function (k) {
      var q = k.split(",");
      return [+q[0], +q[1], q[2] === "n" ? 1 : 0, TIPO[M[k]]];
    }).filter(function (e) { return !fog || vista(e[0], e[1]) || (e[2] ? vista(e[0], e[1] - 1) : vista(e[0] - 1, e[1])); }).slice(0, MAX);
  }
  function deLista(L) {
    var n = function (v) { return Number.isInteger(v) && v >= 0 && v < 2000; };
    return (Array.isArray(L) ? L : []).slice(0, MAX).filter(function (e) { return Array.isArray(e) && n(e[0]) && n(e[1]) && (e[2] === 0 || e[2] === 1) && (e[3] === 1 || e[3] === 2 || e[3] === 3); })
      .map(function (e) { return e.slice(0, 4); });
  }
  function limpia(M) {
    if (!M || typeof M !== "object" || Array.isArray(M)) return null;
    var K = Object.keys(M).filter(function (k) { return CLAVE.test(k) && TIPO[M[k]]; }).slice(0, MAX), r = {};
    K.forEach(function (k) { r[k] = M[k]; });
    return K.length ? r : null;
  }

  /* El dibujo en el plano. La hoja abierta gira sobre su bisagra. «todo» incluye los muros; los jugadores ven solo las puertas. */
  function svg(m, L, todo, clave) {
    var c = m.cell || m.c;
    return L.filter(function (e) { return todo || e[3] > 1; }).map(function (e) {
      var x = m.ox + e[0] * c, y = m.oy + e[1] * c, t = e[3], x2 = x + (e[2] ? c : 0), y2 = y + (e[2] ? 0 : c), k = clave ? ' data-mur="' + e[0] + "," + e[1] + "," + (e[2] ? "n" : "o") + '"' : "";
      var linea = function (cl, a, b, d, f) { return '<line class="' + cl + '" x1="' + a + '" y1="' + b + '" x2="' + d + '" y2="' + f + '" stroke-width="' + c * (t === 1 ? 0.1 : 0.13) + '"/>'; };
      if (t === 1) return linea("mur", x, y, x2, y2);
      var hoja = t === 2 ? linea("mur-p", x, y, x2, y2) : e[2] ? linea("mur-p ab", x, y, x, y + c * 0.85) : linea("mur-p ab", x, y, x + c * 0.85, y);
      return "<g" + k + ' class="mur-g"><title>' + (t === 2 ? "Puerta cerrada" : "Puerta abierta") + "</title>" + (clave ? '<line class="mur-t" x1="' + x + '" y1="' + y + '" x2="' + x2 + '" y2="' + y2 + '" stroke-width="' + c * 0.4 + '"/>' : "") + hoja + "</g>";
    }).join("");
  }

  g.MUROS = { borde: borde, poner: poner, abrir: abrir, pasa: pasa, ve: ve, libre: libre, toca: toca, lista: lista, deLista: deLista, limpia: limpia, svg: svg };
})(typeof window !== "undefined" ? window : globalThis);
