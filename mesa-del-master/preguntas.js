/* Preguntas para después de la partida: una lista corta que el máster prepara, si quiere, para hablar con la mesa al cerrar
   la sesión. Son del máster: no se publican, no llegan a la IA y no se guarda lo que conteste nadie.
   Las de partida hablan de lo que pasó en el juego y no señalan a personas. En la historia: s.preg = ["¿…?"]. */
(function (g) {
  "use strict";
  var LIM = { n: 8, t: 200 };
  var INICIALES = [
    "¿Qué pasó en el momento más difícil, antes de buscarle un porqué?",
    "¿Qué información faltaba y cómo llegó al resto del grupo?",
    "¿Cómo se tomó la decisión más importante y qué la hizo cambiar?",
    "¿Qué hicisteis distinto después de una pausa o al volver a un lugar conocido?",
    "¿Qué os gustaría probar en la próxima sesión?"
  ];
  function iniciales() { return INICIALES.slice(); }
  function limpia(v) {
    var visto = {};
    return (Array.isArray(v) ? v : []).map(function (x) { return typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, LIM.t) : ""; })
      .filter(function (x) { var k = "·" + x.toLowerCase(); if (!x || visto[k]) return false; visto[k] = true; return true; }).slice(0, LIM.n);
  }
  /* Una por línea. Se quitan las viñetas que vengan de copiar una lista. */
  function leer(t) { return limpia(String(t == null ? "" : t).split(/\n/).map(function (x) { return x.replace(/^\s*(?:[-*•–]|\d{1,2}[.)])\s+/, ""); })); }
  g.PREGUNTAS = { LIM: LIM, iniciales: iniciales, limpia: limpia, leer: leer };
})(typeof window !== "undefined" ? window : globalThis);
