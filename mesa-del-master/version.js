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

  /* Una ventana abierta con showModal() tapa lo que cuelga de la página y no deja pulsarlo, así que el aviso se cuelga de ella.
     Se llama cada poco mientras el aviso está puesto, porque las ventanas se abren, se cierran y se redibujan.
     Mientras la cámara del modo activo cuenta (#ac-v) se queda detrás, para no tapar la cuenta. */
  function cuelga(b, doc) {
    var L = [];
    if (!doc.getElementById("ac-v")) {
      try { L = doc.querySelectorAll("dialog:modal"); } catch (e) { L = doc.querySelectorAll("dialog[open]"); } // Safari anterior a 15.6
    }
    L = Array.prototype.slice.call(L);
    var usa = L.filter(function (d) { return d.contains(doc.activeElement); }), sitio = usa[usa.length - 1] || L[L.length - 1] || doc.body;
    if (b.parentNode !== sitio) sitio.appendChild(b);
  }

  g.VERSION = { MIN: MIN, CADA: CADA, vigila: vigila, cuelga: cuelga };
})(typeof window !== "undefined" ? window : globalThis);
