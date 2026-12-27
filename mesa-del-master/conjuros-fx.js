/* Crónicas D&D: qué conjuros del combate se ven en la vista 3D. Funciones puras: del registro del combate a una lista
   corta que viaja con el tablero, y qué hay de nuevo desde la última vez. Lo dibuja conjuros3d.js.
   Script normal (window.CONJUROSFX), probado con node --test. */
(function (g) {
  "use strict";

  var FORMAS = ["bola", "rayo", "area", "cura"], MAX = 6;
  var COLORES = [["vida", /cura|sana|restaur|aliento de vida/], ["fuego", /fuego|llama|ardiente|abrasador|ignea|incendi/], ["frio", /escarcha|hielo|frio|(?<!toque )helad|nieve|granizo/], ["trueno", /relampago|trueno|atronador|electric|tormenta|estallar|hacer anicos/],
    ["acido", /acid/], ["veneno", /veneno|toxic|pestilen/], ["luz", /sagrad|guia|radiante|luz|solar|espiritual|divin/], ["sombra", /gelido|toque helado|sombr|necro|sobrenatural|marchit|muerte|oscur/], ["mente", /burla|mente|psiq|susurro|miedo|terror/]];
  var AREA = /bola de fuego|onda|ola atronadora|manos ardientes|estallar|hacer anicos|tormenta|nube|en masa|cono|muro/, RAYO = /rayo|saeta|relampago|haz/;

  function esObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function plano(t) { return String(t == null ? "" : t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function color(k) { return COLORES.some(function (c) { return c[0] === k; }) ? k : "magia"; }
  function id(v) { return typeof v === "string" ? v.slice(0, 40) : ""; }

  function clase(nombre, k) {
    var n = plano(nombre), c = k === "heal" ? "vida" : (COLORES.filter(function (x) { return x[1].test(n); })[0] || ["magia"])[0];
    return { f: k === "heal" ? "cura" : AREA.test(n) ? "area" : RAYO.test(n) ? "rayo" : "bola", c: c };
  }
  /* ficha(id) da la figura de ese combatiente, o "" si no se ve. */
  function deCombate(C, ficha) {
    if (!esObj(C) || !Array.isArray(C.fx)) return null;
    var L = C.fx.filter(function (e) { return e && e.sp; }).map(function (e) {
      var d = ficha(e.a), a = ficha(e.t), q = clase(e.sp, e.k);
      if (!d || !a) return null;
      var r = { i: e.s, d: d, a: a, f: q.f, c: q.c };
      if (e.k === "miss") r.no = true;
      return r;
    }).filter(Boolean).slice(-MAX);
    return L.length ? { c: String(C.id || ""), L: L } : null;
  }
  function limpia(x) {
    if (!esObj(x) || !Array.isArray(x.L)) return null;
    var L = x.L.filter(function (e) { return esObj(e) && typeof e.i === "number" && isFinite(e.i) && id(e.d) && id(e.a); }).slice(-MAX).map(function (e) {
      var r = { i: Math.floor(e.i), d: id(e.d), a: id(e.a), f: FORMAS.indexOf(e.f) >= 0 ? e.f : "bola", c: color(e.c) };
      if (e.no === true) r.no = true;
      return r;
    });
    return L.length ? { c: id(x.c), L: L } : null;
  }
  /* v es lo último visto: { c: combate, i: número }, o null al abrir la vista. */
  function nuevos(x, v) {
    x = limpia(x);
    if (!x) return { v: v || { c: "", i: 0 }, L: [] };
    var u = x.L.reduce(function (n, e) { return Math.max(n, e.i); }, 0), desde = v && v.c === x.c ? v.i : 0;
    return { v: { c: x.c, i: Math.max(u, desde) }, L: v ? x.L.filter(function (e) { return e.i > desde; }) : [] };
  }

  g.CONJUROSFX = { FORMAS: FORMAS, clase: clase, deCombate: deCombate, limpia: limpia, nuevos: nuevos };
})(typeof window !== "undefined" ? window : globalThis);
