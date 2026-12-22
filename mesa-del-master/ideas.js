/* «Dame ideas»: varias premisas cortas para elegir una antes de generar la historia entera.
   Módulo puro; pruebas en servidor/ideas.test.mjs. */
(function (g) {
  "use strict";

  var CUANTAS = 5, MAX_TITULO = 80, MAX_IDEA = 600, MAX_VISTAS = 30;

  function limpio(v, n) { return typeof v === "string" ? v.replace(/<{2,}|>{2,}/g, " ").trim().slice(0, n) : ""; }

  function encargo(o) {
    var vistas = (o.vistas || []).slice(-MAX_VISTAS).map(function (t) { return "«" + limpio(t, MAX_TITULO) + "»"; });
    return o.base + "\n\nPropón " + CUANTAS + " ideas para una aventura original de " + o.capitulos + " capítulos, de tono " + o.tono + ", para " +
      o.jugadores + (o.jugadores === 1 ? " personaje" : " personajes") + " de nivel " + o.nivel + ". Son premisas para que el máster elija una, no la aventura desarrollada. " +
      "Cada una cuenta en dos o tres frases qué ha pasado, quién lo empuja con su nombre u oficio y qué decisión difícil espera al grupo. " +
      "Que se distingan de verdad entre ellas: cambia el lugar, el tipo de conflicto y quién se opone. No uses nombres, lugares ni tramas de aventuras publicadas.\n" +
      (o.mundo ? o.mundo + "\n" : "") + (o.datos ? o.datos + "\n" : "") +
      "Si hay una idea de partida del máster, las cinco la desarrollan por caminos distintos.\n" +
      (vistas.length ? "Ya has propuesto estas, así que no las repitas ni hagas variaciones suyas: " + vistas.join(", ") + ".\n" : "") +
      'Responde solo con JSON, sin más texto, con esta forma: {"ideas":[{"titulo":"","idea":""}]}.';
  }

  function leer(j) {
    var L = Array.isArray(j) ? j : j && Array.isArray(j.ideas) ? j.ideas : [];
    return L.map(function (x) { return { t: limpio(x && x.titulo, MAX_TITULO), x: limpio(x && x.idea, MAX_IDEA) }; })
      .filter(function (x, i, T) {
        return x.t && x.x && T.findIndex(function (y) { return y.t.toLowerCase() === x.t.toLowerCase(); }) === i;
      }).slice(0, CUANTAS);
  }

  function texto(i) { return i.t + ": " + i.x; }

  /* La idea elegida va detrás de lo que haya escrito el máster. Solo se quita la elegida antes, y solo si sigue intacta al final. */
  function pon(actual, anterior, idea) {
    var a = String(actual || "").trim(), propio = a;
    if (anterior && a === anterior) propio = "";
    else if (anterior && a.endsWith("\n\n" + anterior)) propio = a.slice(0, -anterior.length).trim();
    return (propio ? propio + "\n\n" : "") + texto(idea);
  }

  g.IDEAS = { encargo: encargo, leer: leer, texto: texto, pon: pon };
})(window);
