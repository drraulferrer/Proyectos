/* Crónicas D&D: lo que el máster manda al momento a los móviles de la mesa. Aquí se limpia lo que se enseña
   (una carta, un retrato, una imagen). Lo usan la página y el servidor: script normal (window.VIVO), probado con node --test. */
(function (g) {
  "use strict";

  var MAX = { linea: 120, texto: 4000, img: 700000 };
  var PROPIA = /^img\/[A-Za-z0-9_\/-]+\.(jpe?g|png|webp)$/, DATO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/]+=*$/;

  function esObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function linea(v) { return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/ +/g, " ").trim().slice(0, MAX.linea) : ""; }
  function parrafos(v) {
    return typeof v === "string" ? v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX.texto) : "";
  }
  function imagen(v) { return typeof v === "string" && v.length <= MAX.img && (PROPIA.test(v) || DATO.test(v)) ? v : ""; }

  /* { id, t: título, s: quién es, x: texto, img }, o null si no hay nada que enseñar. */
  function vista(o) {
    if (!esObj(o) || typeof o.id !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(o.id)) return null;
    var v = { id: o.id, t: linea(o.t), s: linea(o.s), x: parrafos(o.x), img: imagen(o.img) };
    if (o.k === "rec") v.k = "rec"; // apertura de sesión: se pinta a pantalla completa
    return v.t || v.x || v.img ? v : null;
  }

  /* Las primeras n frases de un resumen, enteras. Corta en . ! ? … o en salto de línea, salvo tras una abreviatura. */
  function frases(texto, n) {
    var L = [], cur = "";
    parrafos(texto).split("\n").forEach(function (p) {
      cur = "";
      p.replace(/^\s*(?:[-*•]|#+)\s+/, "").trim().split(/\s+/).forEach(function (w) {
        cur = cur ? cur + " " + w : w;
        if (/[.!?…]["»”)]*$/.test(w) && !/^(?:Dr|Dra|Sr|Sra|St|Sta|D|Dña|etc|[A-ZÁÉÍÓÚ])\.$/.test(w)) { L.push(cur); cur = ""; }
      });
      if (cur) L.push(cur);
    });
    return L.filter(Boolean).slice(0, n).map(function (f) { return f.slice(0, 320); });
  }

  /* Una tirada que el máster pide al móvil de un jugador (j = su id). El modificador lo pone el máster, no el móvil.
     cd null: sin dificultad fijada. ver: si el jugador puede saber la CD, según lo que pactó la mesa. */
  function prueba(o) {
    if (!esObj(o) || typeof o.id !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(o.id) || typeof o.j !== "string" || !o.j) return null;
    var que = letras(o.que);
    if (!que) return null;
    var cd = o.cd == null || o.cd === "" || !isFinite(+o.cd) ? null : Math.max(1, Math.min(99, Math.round(+o.cd)));
    return { id: o.id, j: o.j.slice(0, 20), que: que, why: linea(o.why).slice(0, 90), m: isFinite(+o.m) ? Math.max(-20, Math.min(60, Math.round(+o.m))) : 0, cd: cd, ver: o.ver === true && cd != null, modo: o.modo === "adv" || o.modo === "dis" ? o.modo : "n" };
  }
  function letras(v) { return typeof v === "string" ? v.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]/g, "").replace(/ +/g, " ").trim().slice(0, 30).trim() : ""; }
  function logra(tot, cd) { return cd == null || tot == null ? null : tot >= cd; }
  /* Cuántos lo consiguen en una tirada de grupo. */
  function grupo(L) {
    var F = L.filter(function (x) { return x.cd != null; }), si = F.filter(function (x) { return logra(x.tot, x.cd); }).length, q = F.filter(function (x) { return x.tot == null; }).length;
    return F.length > 1 && q < F.length ? si + " de " + F.length + (si === 1 ? " lo consigue." : " lo consiguen.") + (q ? (q === 1 ? " Falta 1" : " Faltan " + q) + " por tirar." : "") : "";
  }

  /* Reacciones que cruzan todas las pantallas: clave, dibujo y nombre para quien no lo ve. */
  var REAC = [["aplauso", "👏", "Aplaudir"], ["risa", "😂", "Reírse"], ["susto", "😱", "Asustarse"], ["amor", "❤️", "Me encanta"], ["fuego", "🔥", "Fuego"], ["muerte", "💀", "Estamos muertos"]];
  function reac(k) { return REAC.filter(function (r) { return r[0] === k; })[0] || null; }
  /* Las que aún no se han enseñado. vistas: lo que devolvió la llamada anterior. */
  function nuevas(vistas, L) {
    var M = (Array.isArray(L) ? L : []).filter(function (r) { return r && reac(r.k); }), id = function (r) { return r.j + ":" + r.t; };
    return { L: M.filter(function (r) { return vistas.indexOf(id(r)) < 0; }), vistas: M.map(id) };
  }

  g.VIVO = { REAC: REAC, reac: reac, nuevas: nuevas, MAX: MAX, vista: vista, frases: frases, prueba: prueba, logra: logra, grupo: grupo };
})(typeof window !== "undefined" ? window : globalThis);
