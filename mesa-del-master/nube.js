/* Crónicas D&D: las imágenes que el máster guarda en su cuenta.
   Cada imagen se guarda en el servidor con la misma clave que tiene en el IndexedDB del navegador
   («monf-ab12cd34», «obj-…», «amb-…», el id de un mapa), así el panel que ya viaja con la cuenta
   sigue apuntando a ellas desde cualquier dispositivo. Lo usan la página y el servidor
   (functions/api), así que no toca el documento: script normal (NUBE), probado con node --test. */
(function (g) {
  "use strict";

  var MAX = 1900000; // bytes por imagen: una fila de D1 admite 2 MB
  var CLAVE = /^[A-Za-z0-9_-]{1,100}$/;
  var FIGURA = /^m3s?:[A-Za-z0-9_-]{1,90}$/; // figura 3D (m3:) y su textura (m3s:)
  var BASE64 = /^[A-Za-z0-9+/]{16,}={0,2}$/;

  function clave(k) {
    return typeof k === "string" && (CLAVE.test(k) || FIGURA.test(k)) ? k : "";
  }
  /* La malla de una figura: texto base64 (figura3d.js, empaquetar). Su textura es una imagen. */
  function esFigura(k) {
    return typeof k === "string" && /^m3:/.test(k) && FIGURA.test(k);
  }

  function empieza(b, firma, desde) {
    for (var i = 0; i < firma.length; i++) if (b[(desde || 0) + i] !== firma[i]) return false;
    return true;
  }
  function soloBase64(b) {
    if (b.length < 16) return false;
    var s = "";
    for (var i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, Array.prototype.slice.call(b, i, i + 8192));
    return BASE64.test(s);
  }
  /* El tipo sale del contenido: lo que declare quien sube no cuenta. SVG no entra porque puede llevar código.
     Con la clave de una figura solo vale texto base64; con cualquier otra, solo una imagen. */
  function tipo(b, k) {
    if (!b || typeof b.length !== "number") return "";
    if (esFigura(k)) return soloBase64(b) ? "text/x-figura" : "";
    if (b.length < 12) return "";
    if (empieza(b, [0xff, 0xd8, 0xff])) return "image/jpeg";
    if (empieza(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
    if (empieza(b, [0x47, 0x49, 0x46, 0x38])) return "image/gif";
    if (empieza(b, [0x52, 0x49, 0x46, 0x46]) && empieza(b, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
    return "";
  }

  function esImagen(v) {
    return !!v && !Array.isArray(v) && typeof v.size === "number" && v.size > 0 && /^image\//.test(String(v.type || ""));
  }

  /* Lo que se sube a la cuenta: imágenes con cualquier clave válida salvo la de una malla, y el texto de las mallas. */
  function guardable(k, v) {
    if (!clave(k)) return false;
    if (esFigura(k)) return typeof v === "string" && BASE64.test(v);
    return esImagen(v);
  }

  /* Las claves válidas de este navegador que el servidor todavía no tiene. */
  function faltan(locales, remotas) {
    var hay = {};
    (Array.isArray(remotas) ? remotas : []).forEach(function (x) {
      if (x && typeof x.k === "string") hay[x.k] = true;
    });
    var out = [];
    (locales || []).forEach(function (k) {
      if (clave(k) && !hay[k]) {
        hay[k] = true;
        out.push(k);
      }
    });
    return out;
  }

  g.NUBE = { MAX: MAX, clave: clave, esFigura: esFigura, tipo: tipo, esImagen: esImagen, guardable: guardable, faltan: faltan };
})(typeof window !== "undefined" ? window : globalThis);
