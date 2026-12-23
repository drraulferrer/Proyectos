/* Crónicas D&D: lo que un jugador ve de otro personaje de la mesa.
   Todo sale de lo que publica el máster (psSnap): ficha «f», retrato «cu» y experiencia «px». No pide nada más al servidor. */
(function (g) {
  "use strict";
  var KRET = /^[A-Za-z0-9_-]{1,40}$/;
  function esObj(o) { return !!o && typeof o === "object" && !Array.isArray(o); }
  function txt(v, n) { return typeof v === "string" ? v.slice(0, n) : ""; }
  function ent(v, a, b, d) { v = Math.round(Number(v)); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }

  function busca(party, nombre) {
    var k = txt(nombre, 60).toLowerCase();
    return k && (Array.isArray(party) ? party : []).filter(function (p) { return esObj(p) && txt(p.name, 60).toLowerCase() === k; })[0] || null;
  }
  /* car: null si el máster no ha rellenado las características. px: null si no se ha publicado. sig: 0 en el último nivel. */
  function datos(p, H, LVX) {
    var f = esObj(p.f) ? p.f : null, niv = f ? ent(f.niv, 1, 20, 1) : null, car = null;
    if (f && !f.bas && esObj(f.ab)) {
      var ab = H.ABK.reduce(function (a, k) { a[k] = ent(f.ab[k], 1, 30, 10); return a; }, {});
      car = H.tiradas({ niv: niv, ab: ab }, []).car.map(function (x) { return { k: x.k, n: x.n, v: ab[x.k], m: x.m }; });
    }
    return { n: txt(p.name, 60), info: txt(p.info, 90), cu: KRET.test(p.cu || "") ? p.cu : "", niv: niv, car: car,
      px: p.px == null ? null : ent(p.px, 0, 1e7, 0), sig: niv && LVX[niv] || 0 };
  }

  /* Alguien de la lista cuyo personaje no está entre los que publica el máster: solo se sabe su nombre y quién lo lleva. */
  function falta(nombre, jugadores, yo) {
    var n = txt(nombre, 60).trim(), k = n.toLowerCase();
    if (!n) return null;
    var j = (Array.isArray(jugadores) ? jugadores : []).filter(function (x) { return esObj(x) && txt(x.pj, 60).trim().toLowerCase() === k; })[0];
    return { n: n, lleva: j ? txt(j.nombre, 60) : "", mio: !!(j && yo && j.id === yo) };
  }

  g.COMPANERO = { busca: busca, datos: datos, falta: falta };
})(typeof window !== "undefined" ? window : globalThis);
