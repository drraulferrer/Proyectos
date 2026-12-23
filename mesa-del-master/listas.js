/* Fichas plegadas de Lugares, PNJ, Criaturas y Objetos: lo que se lee con la ficha cerrada y cuál está abierta.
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

  /* Una criatura es una lista [nombre, CA, PG, iniciativa, VD…] sin identificador: valen el nombre y cuántas iguales hay antes. */
  function criatura(m, i, todas) {
    var n = txt(m[0]), antes = (todas || []).slice(0, i).filter(function (x) { return txt(x[0]) === n; }).length;
    return { id: n + "|" + antes, t: n || "Sin nombre", x: m[1] && m[2] ? "CA " + m[1] + ", " + m[2] + " PG" : "", e: "" };
  }
  function objeto(o, linea) { return { id: o.id, t: txt(o.n) || "Sin nombre", x: txt(linea), e: "" }; }

  /* Qué ficha queda abierta después de abrir o cerrar una. */
  function abierta(antes, id, abre) { return abre ? id : antes === id ? "" : antes; }

  g.LISTAS = { pnj: pnj, lugar: lugar, criatura: criatura, objeto: objeto, abierta: abierta };
})(typeof window !== "undefined" ? window : globalThis);
