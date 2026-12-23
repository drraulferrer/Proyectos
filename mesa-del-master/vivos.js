/* Crónicas D&D: ambientes en movimiento.
   Cuando la pantalla de mesa no tiene mapa ni escena delante, enseña una portadilla con el título. Si el ambiente que
   suena tiene vídeo aquí, la portadilla lo pone de fondo, en bucle y sin sonido (el sonido ya lo da la mesa de sonido).
   Las claves son las de los ambientes de sonido (sonido.js), así el vídeo sigue al mismo ambiente que elige el narrador.
   Cada vídeo es un bucle corto generado una vez y guardado en img/vivos/, con su primera imagen como respaldo. */
(function (g) {
  "use strict";

  var CLIPS = {
    misterio: { v: "img/vivos/misterio.mp4", p: "img/vivos/misterio.jpg" }
  };

  function clip(k) {
    return typeof k === "string" && Object.prototype.hasOwnProperty.call(CLIPS, k) ? CLIPS[k] : null;
  }

  /* o: { tv: es la pantalla de mesa, hay: mapa o escena en pantalla, ambiente: el que suena, quieto: «reducir movimiento» }
     Devuelve qué poner de fondo en la portadilla, o null si no toca nada. */
  function ve(o) {
    o = o || {};
    if (!o.tv || o.hay) return null;
    var c = clip(o.ambiente);
    return c ? { v: c.v, p: c.p, mueve: !o.quieto } : null;
  }

  g.VIVOS = { CLIPS: CLIPS, clip: clip, ve: ve };
})(typeof window !== "undefined" ? window : globalThis);
