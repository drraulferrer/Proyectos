/* Menú de una historia: qué entradas tiene, qué páginas cuelgan de cada una y qué bloques lleva cada página. */
(function (g) {
  "use strict";
  var MENU = [["res", "Resumen"], ["esc", "Escenas"], ["fic", "Fichas"], ["dia", "Diario"]];
  var FICHAS = [["npc", "PNJ"], ["mon", "Criaturas"], ["obj", "Objetos"], ["mis", "Misiones"]];
  var ESCENAS = [["esc", "Capítulos"], ["lug", "Lugares y mapas"]];
  var PADRE = { res: "res", s0: "res", edit: "res", rev: "res", esc: "esc", lug: "esc", npc: "fic", mon: "fic", obj: "fic", mis: "fic", dia: "dia" };
  var TITULO = { s0: "Sesión 0", edit: "Datos de la historia", rev: "Revisión" };
  var BLOQUES = {
    res: ["sd-res", "sd-ori", "sd-trama", "sd-falta", "sd-sum"],
    s0: ["sd-zero"],
    edit: ["sd-edit", "sd-imp"],
    rev: ["sd-coh"],
    esc: ["sd-chaps"],
    lug: ["sd-places"],
    npc: ["sd-npcs"],
    mon: ["sd-mons"],
    obj: ["sd-items", "cat", "sd-loot"],
    mis: ["sd-quests"],
    dia: ["sd-ses", "sd-narr", "sd-reg", "sd-notes"],
  };
  /* Nombres de pestañas de versiones anteriores, que pueden estar guardados en el navegador. */
  var ANTES = { que: "res", all: "res", rep: "npc", cap: "esc", pnj: "npc", cri: "mon", not: "dia", coh: "rev" };
  var tiene = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

  function pagina(id) {
    var k = String(id || "");
    if (tiene(ANTES, k)) return ANTES[k];
    return tiene(PADRE, k) ? k : "res";
  }
  function menu(id) { return PADRE[pagina(id)]; }
  function sub(entrada) { return entrada === "fic" ? FICHAS : entrada === "esc" ? ESCENAS : []; }
  function alPulsar(entrada, ultimaFicha) {
    if (entrada !== "fic") return pagina(entrada);
    return menu(ultimaFicha) === "fic" ? pagina(ultimaFicha) : "npc";
  }
  function faltan(avisos, tope) {
    var orden = { err: 0, warn: 1, info: 2 }, L = Array.isArray(avisos) ? avisos : [];
    var lista = L.slice().sort(function (a, b) { return orden[a.l] - orden[b.l]; }).slice(0, tope);
    return { lista: lista, total: L.length };
  }

  g.HISTNAV = { MENU: MENU, FICHAS: FICHAS, TITULO: TITULO, BLOQUES: BLOQUES, pagina: pagina, menu: menu, sub: sub, alPulsar: alPulsar, faltan: faltan };
})(typeof window !== "undefined" ? window : globalThis);
