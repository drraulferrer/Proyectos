/* Lo que el personaje puede gastar o perder durante la partida (experiencia, cansancio, dados de golpe,
   espacios de conjuro, usos de rasgos y la mochila), con la misma forma en la app del máster, en el
   servidor y en el móvil del jugador. */
(function (g) {
  "use strict";
  var LIM = { nombre: 60, uso: 300, moch: 40, ras: 16, pas: 12, pjs: 12 };

  function txt(v, n) { return typeof v === "string" ? v.replace(/[<>&"`]/g, "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").trim().slice(0, n).trim() : ""; }
  function ent(v, a, b, d) { v = Math.round(Number(v)); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }
  function esObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function metros(n) { return String(n).replace(".", ","); }

  /* SRD 5.2.1: las pruebas con d20 bajan 2 por nivel y la velocidad 1,5 m por nivel; con 6 niveles, la muerte. */
  function cansancio(n) {
    n = ent(n, 0, 6, 0);
    if (!n) return "";
    if (n >= 6) return "Nivel 6: el personaje muere.";
    return "Nivel " + n + ": −" + 2 * n + " a las pruebas con d20 y " + metros(1.5 * n) + " m menos de velocidad. Un descanso largo quita un nivel.";
  }

  /* En qué momento del turno se usa algo, por su tiempo de lanzamiento o por el texto que lo explica. */
  function cuando(t) {
    t = String(t || "").toLowerCase();
    if (/reacci[oó]n/.test(t)) return "reaccion";
    if (/acci[oó]n adicional/.test(t)) return "adicional";
    if (/\bacci[oó]n\b/.test(t)) return "accion";
    if (/minuto|hora|ritual/.test(t)) return "fuera";
    return "siempre";
  }

  function objeto(x) {
    x = esObj(x) ? x : {};
    return { n: txt(x.n, LIM.nombre), c: x.c == null || x.c === "" ? null : ent(x.c, 0, 9999, 0), u: txt(x.u, LIM.uso) };
  }

  function limpia(r) {
    if (!esObj(r)) return null;
    var o = {};
    if (esObj(r.px)) o.px = { niv: ent(r.px.niv, 1, 20, 1), px: ent(r.px.px, 0, 1e7, 0), sig: ent(r.px.sig, 0, 1e7, 0) };
    o.cans = ent(r.cans, 0, 6, 0);
    if (Array.isArray(r.pg)) o.pg = [ent(r.pg[0], -999, 9999, 0), ent(r.pg[1], 0, 9999, 0)];
    if (Array.isArray(r.dg)) o.dg = [ent(r.dg[0], 0, 20, 0), ent(r.dg[1], 0, 20, 0), ent(r.dg[2], 4, 12, 8)];
    if (Array.isArray(r.esp)) o.esp = r.esp.slice(0, 9).map(function (x) {
      x = Array.isArray(x) ? x : [];
      var m = ent(x[1], 0, 9, 0);
      return [Math.min(m, ent(x[0], 0, 9, 0)), m];
    });
    o.ras = (Array.isArray(r.ras) ? r.ras : []).slice(0, LIM.ras).map(function (x) {
      x = esObj(x) ? x : {};
      var m = ent(x.max, 0, 99, 0);
      return { n: txt(x.n, LIM.nombre), q: Math.min(m, ent(x.q, 0, 99, 0)), max: m, d: x.d === "c" ? "c" : "l", t: txt(x.t, LIM.uso) };
    }).filter(function (x) { return x.n; });
    o.pas = (Array.isArray(r.pas) ? r.pas : []).map(function (x) { return txt(x, LIM.uso); }).filter(Boolean).slice(0, LIM.pas);
    o.moch = (Array.isArray(r.moch) ? r.moch : []).slice(0, LIM.moch).map(objeto).filter(function (x) { return x.n; });
    return o;
  }

  /* Los de toda la mesa, por nombre del personaje en minúsculas, que es como lo apunta el jugador. */
  function todos(m) {
    var o = {};
    if (!esObj(m)) return o;
    Object.keys(m).slice(0, LIM.pjs).forEach(function (k) {
      var n = txt(k, LIM.nombre).toLowerCase(), r = limpia(m[k]);
      if (n && r) o[n] = r;
    });
    return o;
  }

  /* Gastar uno de un objeto de la mochila: devuelve una copia con uno menos, o null si no se puede. */
  function gasta(rec, nombre) {
    if (!esObj(rec) || !Array.isArray(rec.moch)) return null;
    var k = txt(nombre, LIM.nombre).toLowerCase(), i = -1;
    rec.moch.forEach(function (x, j) { if (i < 0 && x && String(x.n).toLowerCase() === k) i = j; });
    if (i < 0 || rec.moch[i].c == null || rec.moch[i].c < 1) return null;
    var obj = { n: rec.moch[i].n, c: rec.moch[i].c - 1, u: rec.moch[i].u || "" };
    var moch = rec.moch.map(function (x, j) { return j === i ? obj : x; });
    var copia = {};
    Object.keys(rec).forEach(function (key) { copia[key] = rec[key]; });
    copia.moch = moch;
    return { rec: copia, obj: obj };
  }

  g.RECURSOS = { LIM: LIM, cansancio: cansancio, cuando: cuando, limpia: limpia, todos: todos, gasta: gasta, objeto: objeto };
})(typeof window !== "undefined" ? window : globalThis);
