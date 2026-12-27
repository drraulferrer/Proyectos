/* Menú de una historia: qué entradas tiene, qué páginas cuelgan de cada una y qué bloques lleva cada página. */
(function (g) {
  "use strict";
  var MENU = [["res", "Resumen"], ["esc", "Capítulos"], ["lug", "Lugares"], ["npc", "PNJ"], ["mon", "Criaturas"], ["obj", "Objetos"], ["mis", "Misiones"], ["dia", "Diario"]];
  var LISTAS = { esc: "chapters", lug: "places", npc: "npcs", mon: "mons", obj: "items", mis: "quests" };
  var PADRE = { res: "res", s0: "res", edit: "res", rev: "res", laz: "res", imp: "res", esc: "esc", lug: "lug", npc: "npc", mon: "mon", obj: "obj", mis: "mis", dia: "dia" };
  var TITULO = { s0: "Sesión 0", edit: "Datos de la historia", rev: "Revisión", laz: "Presentaciones y lazos", imp: "Aventura para imprimir" };
  var BLOQUES = {
    res: ["sd-prep", "sd-falta", "sd-res", "sd-trama", "sd-sum"],
    s0: ["sd-zero"],
    edit: ["sd-edit", "sd-imp"],
    rev: ["sd-coh"],
    laz: ["sd-union", "lz-box"],
    imp: ["arte-card", "lb-card"],
    esc: ["sd-chaps", "sd-ori"],
    lug: ["sd-places"],
    npc: ["sd-npcs"],
    mon: ["sd-mons"],
    obj: ["sd-items", "cat", "sd-loot"],
    mis: ["sd-quests", "sd-metas"],
    dia: ["sd-ses", "sd-preg", "sd-narr", "sd-reg", "sd-notes"],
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
  /* Cuántas cosas hay en cada lista, para enseñarlo en el menú. */
  function cuentas(s) {
    var r = {};
    Object.keys(LISTAS).forEach(function (k) { var L = s && s[LISTAS[k]]; r[k] = Array.isArray(L) ? L.length : 0; });
    return r;
  }
  function cuantos(n, uno, varios) { return n + " " + (n === 1 ? uno : varios); }
  /* Los pasos para tener la historia lista. «sigue» es el primero sin hacer; los mapas se cuentan, pero sin ellos también se juega. */
  function preparacion(d) {
    var P = Array.isArray(d.personajes) ? d.personajes : [], cap = d.capitulos || 0, lug = d.lugares || 0, sin = Math.max(0, lug - (d.conMapa || 0));
    var desc = String(d.desc || "").trim();
    var pasos = [
      { k: "desc", t: "De qué va", ok: !!desc, x: desc ? desc.slice(0, 160) + (desc.length > 160 ? "…" : "") : "Sin escribir", ir: "edit", b: desc ? "Cambiar" : "Escribir" },
      { k: "grupo", t: "Personajes", ok: P.length > 0, x: P.length ? P.join(", ") : "Ninguno todavía", ir: "", b: P.length ? "Ver" : "Añadir" },
      { k: "cap", t: "Capítulos", ok: cap > 0, x: cap ? cuantos(cap, "capítulo", "capítulos") : "Ninguno todavía", ir: "esc", b: cap ? "Ver" : "Añadir" },
      { k: "lug", t: "Lugares", ok: lug > 0, x: lug ? cuantos(lug, "lugar", "lugares") + (sin ? ", " + sin + " sin mapa" : "") : "Ninguno todavía", ir: "lug", b: lug ? "Ver" : "Añadir" },
      { k: "s0", t: "Sesión 0", ok: !!(d.intro && d.limites), x: (d.intro ? "Introducción escrita" : "Introducción sin escribir") + (d.limites ? ", límites definidos" : ", límites sin definir"), ir: "s0", b: "Abrir" },
    ];
    var falta = pasos.filter(function (x) { return !x.ok; });
    return { pasos: pasos, hechos: pasos.length - falta.length, sigue: falta.length ? falta[0].k : "" };
  }
  function faltan(avisos, tope) {
    var orden = { err: 0, warn: 1, info: 2 }, L = Array.isArray(avisos) ? avisos : [];
    var lista = L.slice().sort(function (a, b) { return orden[a.l] - orden[b.l]; }).slice(0, tope);
    return { lista: lista, total: L.length };
  }

  g.HISTNAV = { MENU: MENU, TITULO: TITULO, BLOQUES: BLOQUES, pagina: pagina, menu: menu, cuentas: cuentas, preparacion: preparacion, faltan: faltan };
})(typeof window !== "undefined" ? window : globalThis);
