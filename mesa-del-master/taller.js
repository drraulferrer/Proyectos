/* Taller de mapas (#mapas): los pasos para preparar un mapa y las herramientas de cada uno.
   Lo que solo sirve durante la partida (medir, áreas de efecto, niebla, rumbo) se queda en «Jugar». */
(function (g) {
  "use strict";
  var PASOS = [["base", "Imagen y cuadrícula"], ["terreno", "Muros y terreno"], ["figuras", "Figuras"]];
  var TERRENO = ["mover", "terd", "terc", "terw", "term", "terp", "terx"];

  function paso(x) { return PASOS.some(function (p) { return p[0] === x; }) ? x : "base"; }
  function herramientas(p) { return paso(p) === "terreno" ? TERRENO.slice() : []; }
  /* Al cambiar de paso, una herramienta que deja de verse no puede seguir activa. */
  function herramienta(p, actual) { return herramientas(p).indexOf(actual) >= 0 ? actual : "mover"; }

  g.TALLER = { PASOS: PASOS, paso: paso, herramientas: herramientas, herramienta: herramienta };
})(typeof window !== "undefined" ? window : globalThis);
