/* Fichas plegadas de Lugares y PNJ: lo que se lee con la ficha cerrada y cuál está abierta.
   La página pinta escapado lo que devuelve. */
(function (g) {
  "use strict";
  function txt(v) { return String(v || "").trim(); }

  function pnj(n, capitulos) {
    var C = Array.isArray(capitulos) ? capitulos : [], i = n.chap ? C.findIndex(function (c) { return c.id === n.chap; }) : -1;
    return {
      id: n.id, t: txt(n.name) || "Sin nombre", x: txt(n.role) || txt(n.cl) || txt(n.where),
      e: n.follow ? "Acompaña al grupo" : i >= 0 ? "Capítulo " + (i + 1) : "",
    };
  }
  function lugar(p) { return { id: p.id, t: txt(p.title) || "Sin nombre", x: txt(p.mapHint), e: "" }; }

  /* Qué ficha queda abierta después de abrir o cerrar una. */
  function abierta(antes, id, abre) { return abre ? id : antes === id ? "" : antes; }

  g.LISTAS = { pnj: pnj, lugar: lugar, abierta: abierta };
})(typeof window !== "undefined" ? window : globalThis);
