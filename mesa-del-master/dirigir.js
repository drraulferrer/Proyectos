/* Dirigir: la pantalla del máster durante la partida. Datos para el panel «En la mesa» y las rutas de juego.
   La página pinta escapado lo que devuelve. */
(function (g) {
  "use strict";
  var JUEGO = ["mesa", "mapa", "combate", "ia"];
  function limpia(h) { return String(h || "").replace(/^#/, ""); }

  function esJuego(h) { return JUEGO.indexOf(limpia(h)) >= 0; }

  /* «mapas» es el taller de mapas de Crear: la misma pestaña del mapa, con la edición a la vista. */
  function ruta(h) {
    var x = limpia(h);
    return x === "mapas" ? { tab: "mapa", taller: true } : { tab: x, taller: false };
  }

  function num(v) { var n = Number(v); return isFinite(n) ? Math.max(0, Math.round(n)) : 0; }

  function grupo(party, combate) {
    var conds = {};
    (Array.isArray(combate) ? combate : []).forEach(function (c) {
      if (c && c.pcId && Array.isArray(c.conds)) conds[c.pcId] = c.conds.filter(function (k) { return typeof k === "string" && k; }).map(function (k) { return k.slice(0, 40); });
    });
    return (Array.isArray(party) ? party : []).filter(Boolean).map(function (p) {
      return { id: p.id, n: String(p.name || "").slice(0, 60) || "Sin nombre", hp: num(p.hp), max: num(p.max), estados: conds[p.id] || [] };
    });
  }

  function pct(x) { return x && x.max > 0 ? Math.max(0, Math.min(100, Math.round((x.hp / x.max) * 100))) : 0; }

  function misiones(q) {
    return (Array.isArray(q) ? q : [])
      .filter(function (x) { return x && x.st === "abierta" && String(x.title || "").trim(); })
      .map(function (x) { return { t: String(x.title).slice(0, 120), de: String(x.giver || "").slice(0, 60) }; });
  }

  g.DIRIGIR = { esJuego: esJuego, ruta: ruta, grupo: grupo, pct: pct, misiones: misiones };
})(typeof window !== "undefined" ? window : globalThis);
