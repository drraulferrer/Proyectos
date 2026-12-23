/* Crónicas D&D: la votación de fechas. El máster propone varias y cada jugador marca cuáles puede.
   Una fecha es su propia clave: "2027-01-09T18:00", o "2027-01-09" si no se sabe la hora. Sin zona horaria, como en calendario.js.
   La comparten la página y el servidor. Cuentas puras, probadas con node --test. */
(function (g) {
  "use strict";

  var MAX = 12, RESP = [["si", "Puedo"], ["quiza", "Quizá"], ["no", "No puedo"]];
  var CLAVE = /^(\d{4}-\d\d-\d\d)(?:T((?:[01]\d|2[0-3]):[0-5]\d))?$/;

  function parte(k) {
    var m = CLAVE.exec(typeof k === "string" ? k : "");
    if (!m) return null;
    var d = new Date(m[1] + "T00:00:00Z");
    return isNaN(d) || d.toISOString().slice(0, 10) !== m[1] ? null : { f: m[1], h: m[2] || "" };
  }
  function clave(f, h) { var k = String(f || "") + (h ? "T" + h : ""); return parte(k) ? k : ""; }

  /* hoy ("AAAA-MM-DD") quita las que ya han pasado. */
  function limpia(L, hoy) {
    return (Array.isArray(L) ? L : []).filter(function (k, i, T) { return parte(k) && T.indexOf(k) === i && (!hoy || k.slice(0, 10) >= hoy); }).sort().slice(0, MAX);
  }
  function hoy(d) {
    d = d || new Date();
    var dos = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate());
  }
  function vale(r) { return RESP.some(function (x) { return x[0] === r; }); }
  function votos(v, L) {
    var o = {};
    if (!v || typeof v !== "object" || Array.isArray(v)) return o;
    limpia(L).forEach(function (k) { if (Object.prototype.hasOwnProperty.call(v, k) && vale(v[k])) o[k] = v[k]; });
    return o;
  }

  /* ¿Ha contestado ya? Sí, si las ha marcado todas o si dio por buenas (hechas) las que hay.
     Una fecha nueva vuelve a preguntar; quitar una, no. Sin votos nunca: al fijar se vacían y la siguiente votación empieza de cero. */
  function contestada(L, v, hechas) {
    var F = limpia(L), w = votos(v, F), H = Array.isArray(hechas) ? hechas : [];
    return Object.keys(w).length > 0 && F.every(function (k) { return w[k] || H.indexOf(k) >= 0; });
  }

  function texto(k) {
    var p = parte(k);
    if (!p) return "";
    var t = new Date(p.f + "T00:00:00Z").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
    return t.charAt(0).toUpperCase() + t.slice(1) + (p.h ? ", a las " + p.h : "");
  }

  /* Va mejor la fecha con más «Puedo» y, si empatan, con más «Quizá». Puede haber varias. */
  function recuento(J, L) {
    var filas = limpia(L).map(function (k) { return { k: k, si: [], quiza: [], no: [] }; }), faltan = [];
    (Array.isArray(J) ? J : []).forEach(function (j) {
      var v = votos(j && j.fe, L), n = String(j && j.nombre || "");
      if (!Object.keys(v).length) { faltan.push(n); return; }
      filas.forEach(function (x) { if (v[x.k]) x[v[x.k]].push(n); });
    });
    var nota = function (x) { return x.si.length * 100 + x.quiza.length; };
    var top = filas.reduce(function (m, x) { return x.si.length ? Math.max(m, nota(x)) : m; }, 0);
    return { filas: filas, faltan: faltan, mejores: filas.filter(function (x) { return top && nota(x) === top; }).map(function (x) { return x.k; }) };
  }

  function enlace(base) { return base + "#fechas=1"; }
  function leer(hash) { return /^#?fechas=1$/.test(typeof hash === "string" ? hash : ""); }
  function mensaje(o) {
    return "¿Cuándo jugamos a «" + o.titulo + "»? Marca los días que puedes:\n\n" + limpia(o.claves).map(function (k) { return "- " + texto(k); }).join("\n") + "\n\n" + o.enlace;
  }
  function aviso(o) {
    return "Ya hay fecha para «" + o.titulo + "»: " + texto(o.clave) + "." + (o.lugar ? "\nDónde: " + o.lugar + "." : "") + (o.reunion ? "\nVideollamada: " + o.reunion : "") + "\n\nLa invitación: " + o.enlace;
  }
  function whatsapp(t) { return "https://wa.me/?text=" + encodeURIComponent(t); }

  g.FECHAS = { MAX: MAX, RESP: RESP, parte: parte, clave: clave, limpia: limpia, hoy: hoy, votos: votos, contestada: contestada, texto: texto, recuento: recuento, enlace: enlace, leer: leer, mensaje: mensaje, aviso: aviso, whatsapp: whatsapp };
})(typeof window !== "undefined" ? window : globalThis);
