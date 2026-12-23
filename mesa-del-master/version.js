/* Crónicas D&D: saber si hay una versión nueva con la app ya abierta.
   Una app añadida a la pantalla de inicio del iPhone no se recarga al volver a ella: sigue como se dejó, a veces durante días,
   y ahí no hay botón de recargar. Por eso la página pregunta qué versión está publicada al volver y cada cierto tiempo.
   Cuentas puras, probadas con node --test: quién pregunta y cómo se avisa lo pone la página. */
(function (g) {
  "use strict";
  var MIN = 60000, CADA = 10 * 60000;

  /* o.pide(): promesa con la marca de lo publicado ("" si no se sabe); o.avisa(): enseña el aviso; o.ahora(): milisegundos.
     La primera marca que llega es la de la página abierta. */
  function vigila(o) {
    var base = "", vista = "", dejada = "", ultima = -Infinity, va = false;
    function ensena() {
      if (!base || !vista || vista === base || vista === dejada) return false;
      o.avisa();
      return true;
    }
    /* vuelve: quien juega acaba de volver a la app, así que se le recuerda aunque antes dijera «Luego». */
    function mira(vuelve) {
      if (vuelve) dejada = "";
      var t = o.ahora();
      if (va || t - ultima < MIN) return Promise.resolve(ensena());
      va = true;
      ultima = t;
      return o.pide().then(function (v) { return v || ""; }, function () { return ""; }).then(function (v) {
        va = false;
        if (!v) { ultima = -Infinity; return false; }
        if (!base) base = v;
        vista = v;
        return ensena();
      });
    }
    return { mira: mira, luego: function () { dejada = vista; } };
  }

  g.VERSION = { MIN: MIN, CADA: CADA, vigila: vigila };
})(typeof window !== "undefined" ? window : globalThis);
