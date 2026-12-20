/* Crónicas D&D: el combate que se ve en la mesa. Cuándo toca la escena y cuándo el mapa, si lo narrado abre una pelea sin
   que el máster IA lo haya ordenado, el encargo de la ilustración, en qué escena del libro va cada una y las marcas de
   los ataques sobre el plano. Sin dependencias y sin tocar la página: script normal (window.PELEA), probado con node --test. */
(function (g) {
  "use strict";

  var TOPE = 60, MAX = 2900, ID = /^[A-Za-z0-9_-]{1,60}$/;
  var ESTILO = "Dynamic fantasy battle illustration, wide cinematic action shot, hand-painted digital art, dark fantasy mood, dramatic rim light, sense of motion and impact, clear silhouettes. No gore, no blood, no dismemberment. No words, letters, numbers, frames or interface. Landscape 16:9.";

  function arr(v) { return Array.isArray(v) ? v : []; }
  function txt(v, n) { return typeof v === "string" ? v.slice(0, n || 400) : ""; }
  function esId(v) { return typeof v === "string" && ID.test(v); }
  function num(v) { v = typeof v === "number" ? v : parseFloat(v); return isFinite(v) ? v : 0; }
  function plano(s) { return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }

  /* "" sin combate, "escena" o "mapa". La elección viaja con el combate, y así la siguen todas las pantallas. */
  function vista(C) {
    if (!C || !arr(C.list).length || !(C.round > 0)) return "";
    if (C.vista !== "mapa") return "escena";
    return C.over ? "" : "mapa"; /* terminado y visto el desenlace, ya no hay nada que alternar */
  }

  /* ---------- combates que la IA narra sin dar la orden ---------- */
  var ABRE = /\b(tirad|tiren|tira|tiramos) (por )?(la |vuestra )?iniciativa\b|\b(comienza|empieza|estalla|arranca) (el combate|la pelea|la batalla|la lucha)\b|\bse (abalanzan?|lanzan?|arrojan?) (sobre|contra) (vosotros|el grupo)\b|\bos atacan?\b/;
  var DUDA = /\b(si|no|aun|todavia|antes de que|podria|podrian|cuando|casi)\b|\?/;
  var CIFRA = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8 };

  function cuantos(t, i) {
    var m = /([a-z]+|\d+) $/.exec(t.slice(0, i));
    if (!m) return 1;
    return Math.max(1, Math.min(12, CIFRA[m[1]] || parseInt(m[1], 10) || 1));
  }
  /* null si no parece una pelea; si lo parece, las criaturas de la lista que se nombran: [{ n, q }]. */
  function sospecha(texto, nombres) {
    if (typeof texto !== "string" || /\[COMBATE/i.test(texto)) return null;
    var frases = plano(texto).split(/(?<=[.!?\n])/);
    if (!frases.some(function (f) { return ABRE.test(f) && !DUDA.test(f); })) return null;
    var t = plano(texto), L = [];
    function busca(n, clave) {
      var m = new RegExp("\\b" + clave.replace(/[^a-z0-9 ]/g, "").split(" ").join("(?:s|es)? ") + "(?:s|es)?\\b").exec(t);
      if (!m) return;
      L = L.concat([{ n: n, q: cuantos(t, m.index), i: m.index }]);
      t = t.slice(0, m.index) + m[0].replace(/./g, "#") + t.slice(m.index + m[0].length);
    }
    var N = arr(nombres).filter(function (n) { return plano(n).length > 2; }).sort(function (a, b) { return b.length - a.length; });
    N.forEach(function (n) { busca(n, plano(n)); });
    N.forEach(function (n) { var p = plano(n).split(" "); if (p.length > 1 && p[0].length > 3) busca(n, p[0]); });
    return L.sort(function (a, b) { return a.i - b.i; }).slice(0, 4).map(function (x) { return { n: x.n, q: x.q }; });
  }

  /* ---------- la ilustración ---------- */
  function momento(e, a, b) {
    if (!e || !a || !b) return "";
    if (e.k === "heal") return a + " heals " + b + " in the middle of the fight";
    if (e.sp) return a + " casts " + e.sp + " at " + b;
    return a + (e.k === "crit" ? " lands a devastating blow on " : e.k === "miss" ? " attacks and narrowly misses " : " strikes ") + b;
  }
  /* o: { rivales: [{n, q, d}], grupo: [texto], lugar, momento, ref, limites } */
  function encargo(o) {
    var R = arr(o.rivales).slice(0, 5).map(function (r) { return r.q + " x " + txt(r.n, 60) + (r.d ? " (" + txt(r.d, 220) + ")" : ""); });
    return [ESTILO, "Enemies, prominent in the foreground: " + R.join("; ") + ".",
      o.ref ? "The main enemy must look like the creature in the reference image: same body, colors and gear." : "",
      arr(o.grupo).length ? "Facing them, the adventurers: " + arr(o.grupo).slice(0, 6).map(function (x) { return txt(x, 120); }).join("; ") + "." : "",
      o.momento ? "Moment: " + txt(o.momento, 240) + "." : "Moment: both sides clash.",
      o.lugar ? "Setting: " + txt(o.lugar, 500) + "." : "", o.limites ? "Do not show: " + txt(o.limites, 200) + "." : ""].filter(Boolean).join(" ").slice(0, MAX);
  }
  function limpia(L) {
    return arr(L).filter(function (x) { return x && esId(x.id); }).map(function (x) {
      return { id: x.id, t: num(x.t), cid: esId(x.cid) ? x.cid : "", titulo: txt(x.titulo, 120), lugar: txt(x.lugar, 120), n: num(x.n),
        foes: arr(x.foes).filter(function (f) { return typeof f === "string"; }).slice(0, 8).map(function (f) { return f.slice(0, 60); }) };
    }).slice(-TOPE);
  }

  /* Cada ilustración, a la escena del libro donde está su combate: la que nombra a sus rivales y cae más cerca del turno
     en que se jugó (n). secs: [{ x, cmb, hasta }], donde hasta es el último turno que cubre. */
  function reparte(arte, secs) {
    var S = arr(secs), out = S.map(function () { return []; }), resto = [], fin = S.length ? num(S[S.length - 1].hasta) : 0;
    function lejos(i, n) {
      var ini = i ? num(S[i - 1].hasta) : 0, h = num(S[i].hasta);
      return n > ini && n <= h ? 0 : n <= ini ? ini - n + 1 : n - h;
    }
    arr(arte).forEach(function (a) {
      var F = arr(a.foes).map(plano), I = S.map(function (s, i) { return i; }).filter(function (i) {
        var t = plano(arr(S[i].cmb).join(" ") + " " + (S[i].x || ""));
        return F.some(function (f) { return t.indexOf(f) >= 0; });
      });
      if (!I.length && a.n > 0 && a.n <= fin) I = S.map(function (s, i) { return i; });
      if (!I.length) { resto.push(a); return; }
      out[I.reduce(function (m, i) { return lejos(i, num(a.n)) < lejos(m, num(a.n)) ? i : m; })].push(a);
    });
    return { secs: out, resto: resto };
  }

  /* ---------- marcas sobre el plano ---------- */
  var CLASE = { hit: 1, crit: 1, miss: 1, heal: 1, dmg: 1 };
  function metros(d) { return String(Math.round(d * 10) / 10).replace(".", ",") + " m"; }
  /* e: golpe { k, n, d: metros, sp }. o: { a, b: centros, c: lado de la casilla, fs: letra, pasado: ms desde que empezó }.
     Sin pasado, el dibujo sale quieto. */
  function efecto(e, o) {
    if (!e || !o || !o.a || !o.b) return "";
    var k = CLASE[e.k] ? e.k : "dmg", a = o.a, b = o.b, c = num(o.c), fs = num(o.fs) || 12, dx = num(b.x) - num(a.x), dy = num(b.y) - num(a.y), L = Math.sqrt(dx * dx + dy * dy);
    var viva = typeof o.pasado === "number", n = Math.abs(num(e.n)), d = num(e.d);
    var r = k === "miss" ? "Falla" : k === "heal" ? "+" + n : n ? (k === "crit" ? "¡Crítico! " : "") + "−" + n : k === "crit" ? "¡Crítico!" : "";
    var h = '<g class="pe k-' + k + (e.sp ? " sp" : "") + (viva ? " nueva" : "") + '"' + (viva ? ' style="--pe-t:-' + Math.round(Math.max(0, o.pasado)) + "ms;--pe-x:" + dx + "px;--pe-y:" + dy + 'px"' : "") + ">";
    if (L > 1) h += '<line class="pe-l" x1="' + num(a.x) + '" y1="' + num(a.y) + '" x2="' + num(b.x) + '" y2="' + num(b.y) + '"/><circle class="pe-p" cx="' + num(a.x) + '" cy="' + num(a.y) + '" r="' + c * 0.14 + '"/>';
    h += '<circle class="pe-o" cx="' + num(b.x) + '" cy="' + num(b.y) + '" r="' + c * 0.5 + '"/>';
    if (d > 0 && L > 1) h += '<text class="pe-d" font-size="' + fs + '" x="' + (num(a.x) + dx / 2) + '" y="' + (num(a.y) + dy / 2 - fs * 0.5) + '">' + esc(metros(d)) + "</text>";
    if (r) h += '<text class="pe-r" font-size="' + fs * 1.5 + '" x="' + num(b.x) + '" y="' + (num(b.y) - c * 0.6) + '">' + esc(r) + "</text>";
    return h + "</g>";
  }

  g.PELEA = { vista: vista, sospecha: sospecha, momento: momento, encargo: encargo, limpia: limpia, reparte: reparte, efecto: efecto, metros: metros };
})(typeof window !== "undefined" ? window : globalThis);
