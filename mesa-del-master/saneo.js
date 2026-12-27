/* Crónicas D&D: saneo del estado del panel antes de usarlo. El estado llega de sitios que no son de fiar del todo
   (una copia de seguridad que alguien te pasa, la cuenta, otro dispositivo) y muchos identificadores y medidas se
   escriben tal cual dentro de atributos HTML. Aquí se garantiza que un identificador es un identificador y que una
   medida es un número; el texto libre no se toca, porque ese se escapa al pintarlo.
   Sin dependencias y sin tocar la página: script normal (window.SANEO), probado con node --test. Nunca modifica lo
   que recibe: devuelve copias. */
(function (g) {
  "use strict";

  var ID = /^[\w:.|-]{1,80}$/, REFS = ["mapId", "storyId", "turnId", "pcId"], FONDO = 40;

  function idOk(v) { return typeof v === "number" ? isFinite(v) : typeof v === "string" && ID.test(v); }
  function vacio(v) { return v == null || v === ""; }
  function esObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function num(v, d) { var n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN; return isFinite(n) ? n : d; }

  /* Copia profunda sin identificadores imposibles: el elemento de una lista que trae uno se descarta entero, y una
     referencia suelta (mapId, storyId…) se vacía. Los identificadores vacíos se respetan: no hacen daño. */
  function ids(v, n) {
    n = n || 0;
    if (n > FONDO) return null;
    if (Array.isArray(v)) return v.filter(function (x) { return !(esObj(x) && !vacio(x.id) && !idOk(x.id)); }).map(function (x) { return ids(x, n + 1); });
    if (!esObj(v)) return v;
    var r = {};
    Object.keys(v).forEach(function (k) {
      if (k === "__proto__") return;
      var x = v[k];
      if (k === "id" && !vacio(x) && !idOk(x)) x = "";
      else if (REFS.indexOf(k) >= 0 && !vacio(x) && !idOk(x)) x = null;
      r[k] = ids(x, n + 1);
    });
    return r;
  }

  function copia(o, cambios) { var r = {}; Object.keys(o).forEach(function (k) { if (k !== "__proto__") r[k] = o[k]; }); Object.keys(cambios).forEach(function (k) { r[k] = cambios[k]; }); return r; }

  function ficha(t) { var c = { x: num(t.x, 0), y: num(t.y, 0) }; if ("size" in t) c.size = num(t.size, 1); if ("via" in t) c.via = (Array.isArray(t.via) ? t.via : []).filter(Array.isArray).slice(0, 400).map(function (q) { return [num(q[0], 0), num(q[1], 0)]; }); return copia(t, c); }

  /* Un mapa con sus medidas en número, o null si no sirve. Las medidas van sin comillas dentro del SVG del tablero. */
  function mapa(m) {
    if (!esObj(m) || !idOk(m.id)) return null;
    var cell = num(m.cell, 0), w = num(m.w, 0), h = num(m.h, 0);
    if (!(cell > 0 && w > 0 && h > 0)) return null;
    var rej = {}; if ("gw" in m) rej.gw = Math.max(0, Math.min(8, num(m.gw, 3))); if ("hex" in m) rej.hex = m.hex === true;
    if ("rum" in m) rej.rum = esObj(m.rum) ? { x: num(m.rum.x, 0), y: num(m.rum.y, 0), f: m.rum.f ? 1 : 0 } : null;
    if ("mur" in m) rej.mur = g.MUROS ? g.MUROS.limpia(m.mur) : null;
    if ("maz" in m) rej.maz = g.MAZMORRA ? g.MAZMORRA.limpia(m.maz) : null;
    return copia(copia(m, rej), { cell: cell, w: w, h: h, ox: num(m.ox, 0), oy: num(m.oy, 0),
      tokens: (Array.isArray(m.tokens) ? m.tokens : []).filter(function (t) { return esObj(t) && idOk(t.id); }).map(ficha),
      fx: (Array.isArray(m.fx) ? m.fx : []).filter(esObj) });
  }

  /* El pronóstico del combate: solo números y su etiqueta. null si no trae un porcentaje de victorias. */
  function sim(o) {
    if (!esObj(o) || !isFinite(num(o.w, NaN))) return null;
    return { w: num(o.w, 0), dp: num(o.dp, 0), r: num(o.r, 0), dn: num(o.dn, 0), n: num(o.n, 0),
      k: Math.max(0, Math.min(3, Math.round(num(o.k, 0)))), lab: typeof o.lab === "string" ? o.lab.slice(0, 40) : "" };
  }

  /* Personajes, capítulos y combatientes: las medidas se pintan sin comillas o dentro de atributos, así que se
     fuerzan a número; solo se tocan los campos que ya vienen, para no inventar datos. */
  var NUM_PJ = ["level", "ac", "hp", "max", "pp", "init", "tmp", "xp", "speed"], NUM_LUCHA = ["hp", "max", "ac", "init", "tmp"];
  function numeros(o, campos) { var c = {}; campos.forEach(function (k) { if (k in o && o[k] != null) c[k] = num(o[k], k === "speed" ? 9 : 0); }); return c; }
  function pj(p) {
    if (!esObj(p)) return null;
    var c = numeros(p, NUM_PJ);
    if ("slots" in p) c.slots = Array.isArray(p.slots) ? p.slots.slice(0, 9).map(function (v) { return num(v, 0); }) : undefined;
    return copia(p, c);
  }
  var ESTADOS = ["hecho", "curso", "pend"];
  function capitulo(c) {
    if (!esObj(c)) return null;
    return copia(c, { st: ESTADOS.indexOf(c.st) >= 0 ? c.st : "pend" });
  }
  function luchador(x) {
    if (!esObj(x)) return null;
    var c = numeros(x, NUM_LUCHA);
    if ("conds" in x) c.conds = Array.isArray(x.conds) ? x.conds.filter(function (v) { return typeof v === "string"; }).map(function (v) { return v.slice(0, 60); }) : undefined;
    if ("dur" in x) c.dur = g.RONDAS ? g.RONDAS.limpia(x.dur, c.conds) : {};
    return copia(x, c);
  }

  g.SANEO = { idOk: idOk, num: num, ids: ids, mapa: mapa, sim: sim, pj: pj, capitulo: capitulo, luchador: luchador };
})(typeof window !== "undefined" ? window : globalThis);
