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

  /* Barra del mapa mientras se juega: «Mover» y «Regla» siempre a la vista; el resto, en grupos que se abren de uno en uno. */
  var MAPA = [
    ["niebla", "Niebla", { fogr: "destapar", fogh: "tapar" }],
    ["efectos", "Efectos", { circulo: "círculo", cono: "cono", linea: "línea", cubo: "cubo" }],
    ["terreno", "Terreno", { terd: "difícil", terc: "cobertura", terw: "muro", term: "muro fino", terp: "puerta", terx: "borrar" }],
    ["figuras", "Figuras", { rumbo: "rumbo" }],
    ["mapa", "Mapa", {}]
  ];
  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, String(k)); }
  function grupoDe(tool) { var x = MAPA.filter(function (m) { return tiene(m[2], tool); })[0]; return x ? x[0] : ""; }

  function barraMapa(e) {
    var x = e || {}, abierto = x.colocando ? "figuras" : x.abierto;
    return MAPA.map(function (m) {
      var si = m[0] === abierto, activo = tiene(m[2], x.tool);
      var cola = si ? "" : activo ? m[2][x.tool] : m[0] === "niebla" && x.niebla ? "puesta" : "";
      return { k: m[0], t: m[1] + (cola ? ": " + cola : ""), abierto: si, activo: activo };
    });
  }

  /* Qué enseña el panel de al lado del mapa. Con «auto»: el combate en marcha; si narra una persona, el grupo; si no, el máster IA. */
  var PANELES = ["ia", "combate", "lado", "son"];
  function panel(elegido, e) {
    var x = e || {};
    if (PANELES.indexOf(elegido) >= 0) return elegido;
    return x.combate ? "combate" : x.narroYo ? "lado" : "ia";
  }

  /* En el móvil solo se ve una cosa: el mapa o el panel. En ancho se ven los dos y se marca el panel. */
  function vista(mov, lado, movil) { return movil && mov === "mapa" ? "mapa" : lado; }

  /* Mapa en un hueco estrecho: casillas que se puedan tocar, centradas en las figuras, sin enseñar hueco fuera del mapa.
     m: { w, h, cell, ox, oy } en píxeles del mapa; F: figuras en casillas. Devuelve la escala y el desplazamiento. */
  var CASILLA = 34;
  function encuadre(m, ancho, alto, F) {
    if (!(ancho > 0) || !(alto > 0) || !m || !(m.w > 0) || !(m.h > 0) || !(m.cell > 0)) return null;
    var z = Math.max(Math.min(ancho / m.w, alto / m.h), CASILLA / m.cell), L = Array.isArray(F) ? F : [];
    function eje(k, largo, hueco, desde) {
      var n = largo * z, c = L.length ? L.reduce(function (t, f) { return t + f[k] + (f.size || 1) / 2; }, 0) / L.length * m.cell + (desde || 0) : largo / 2;
      return n <= hueco ? (hueco - n) / 2 : Math.max(hueco - n, Math.min(0, hueco / 2 - c * z));
    }
    return { z: z, x: eje("x", m.w, ancho, m.ox), y: eje("y", m.h, alto, m.oy) };
  }

  g.DIRIGIR = { CASILLA: CASILLA, vista: vista, encuadre: encuadre, grupoDe: grupoDe, barraMapa: barraMapa, panel: panel, esJuego: esJuego, ruta: ruta, grupo: grupo, pct: pct, misiones: misiones };
})(typeof window !== "undefined" ? window : globalThis);
