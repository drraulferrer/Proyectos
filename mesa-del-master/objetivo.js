/* Crónicas D&D: el objetivo que los jugadores tienen siempre a la vista en el móvil.
   Solo se ve lo que pone el máster, y caduca al cerrarse su misión. El panel propone el título de la principal, pero no lo enseña solo: puede destripar la trama.
   Sin dependencias y sin tocar la página: script normal (window.OBJETIVO), probado con node --test. */
(function (g) {
  "use strict";
  var MAX = 140;
  function txt(v) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, MAX); }
  /* ocultas: { id: true } con lo que el máster ha escondido en el diario. */
  function abiertas(quests, ocultas) {
    var no = ocultas || {};
    return (Array.isArray(quests) ? quests : []).filter(function (q) { return q && q.st === "abierta" && !no[q.id]; });
  }

  function propuesta(quests, ocultas) {
    var L = abiertas(quests, ocultas).filter(function (q) { return txt(q.title); }), q = L.filter(function (x) { return x.main; })[0] || L[0];
    return q ? { q: q.id, x: txt(q.title) } : null;
  }
  /* puesto: { q, x }; con q vacío no depende de ninguna misión. */
  function visible(quests, ocultas, puesto) {
    if (!puesto || (puesto.q && !abiertas(quests, ocultas).some(function (q) { return q.id === puesto.q; }))) return "";
    return txt(puesto.x);
  }

  g.OBJETIVO = { MAX: MAX, propuesta: propuesta, visible: visible };
})(typeof window !== "undefined" ? window : globalThis);
