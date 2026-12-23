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
    return v.t || v.x || v.img ? v : null;
  }

  g.VIVO = { MAX: MAX, vista: vista };
})(typeof window !== "undefined" ? window : globalThis);
