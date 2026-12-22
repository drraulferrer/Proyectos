/* Generador de historias: cuánto piensa la IA y por dónde va lo que escribe.
   Módulo puro: no toca la página. Pruebas en servidor/avance.test.mjs. */
(function (g) {
  "use strict";

  /* Modelos de Claude que admiten output_config.effort (documentación de Anthropic, dic. de 2026). */
  var CON_ESFUERZO = /^claude-(?:(?:fable|mythos|opus|sonnet)-5|haiku-5-5|opus-4-[5-8]|sonnet-4-6)(?:-|$)/;
  /* En el orden en que el encargo pide las partes del JSON. */
  var PARTES = [
    ["capitulos", ""],
    ["pnj", "los personajes"],
    ["misiones", "las misiones"],
    ["lugares", "los lugares y las criaturas"]
  ];

  function admite(modelo) { return CON_ESFUERZO.test(String(modelo || "")); }

  /* «Cuidada» no manda nada y deja el nivel propio del modelo. */
  function esfuerzo(modelo, velocidad) { return velocidad === "rapida" && admite(modelo) ? "low" : ""; }

  function fase(texto, total, esquema) {
    var t = String(texto || ""), parte = null, desde = 0;
    if (!t.trim()) return "Pensando la historia…";
    PARTES.forEach(function (p) {
      var i = t.slice(desde).search(new RegExp('"' + p[0] + '"\\s*:'));
      if (i >= 0) { parte = p; desde += i; }
    });
    if (!parte) return "Escribiendo el planteamiento…";
    if (parte[1]) return "Escribiendo " + parte[1] + "…";
    if (esquema) return "Escribiendo el esquema de los capítulos…";
    var n = (t.slice(desde).match(/"titulo"\s*:/g) || []).length;
    return "Escribiendo el capítulo " + Math.max(1, Math.min(total, n)) + " de " + total + "…";
  }

  function varios(hechos, total) {
    return "Escribiendo los " + total + " capítulos a la vez" + (hechos ? ", " + hechos + (hechos === 1 ? " terminado" : " terminados") : "") + "…";
  }

  function reloj(segundos) {
    var s = Math.max(0, Math.floor(segundos || 0)), m = Math.floor(s / 60), r = s % 60;
    return m ? m + " min " + (r < 10 ? "0" : "") + r + " s" : r + " s";
  }

  g.AVANCE = { admite: admite, esfuerzo: esfuerzo, fase: fase, varios: varios, reloj: reloj };
})(window);
