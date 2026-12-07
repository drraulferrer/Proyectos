/* Crónicas D&D: los mapas de Oreval. Las imágenes no llevan texto: los nombres se pintan encima, en HTML, con su
   posición en porcentaje del ancho y del alto. Cambiar un nombre o moverlo es tocar esta lista, nunca la imagen.
   Cada mapa: t (título), src (imagen) y L (nombres). Cada nombre: t, x, y y k:
     "region" abre el mapa de esa región (a = id del mapa), "lugar" es un lugar del mundo, "nota" es un rótulo suelto.
   Los ids de los mapas de región son los de las regiones de mundo.js (r1 a r10).
   Sin dependencias y sin tocar la página: script normal (window.MUNDO_MAPAS), probado con node --test. */
(function (g) {
  "use strict";

  var DIR = "img/mundo/";
  var R = function (t, a, x, y) { return { t: t, x: x, y: y, k: "region", a: a }; };
  var P = function (t, x, y) { return { t: t, x: x, y: y, k: "lugar" }; };
  var N = function (t, x, y) { return { t: t, x: x, y: y, k: "nota" }; };

  var MAPAS = {
    "mundo-ilustrado": { t: "Oreval", src: DIR + "oreval-ilustrado.jpg", L: [
      R("La Corona", "r1", 29, 47), P("Almenara", 50, 60), P("Vado del Rey", 38.5, 73),
      R("Costa de Sal", "r2", 13, 53), P("Puerto Brasa", 16, 32), P("Salmedina", 26.5, 82),
      R("Las Marcas", "r3", 89, 45), P("Fuerte Cárdeno", 86, 38.5), P("Tresaguas", 67, 54.5),
      R("Bosque Hondo", "r4", 57, 66), P("Claro de Tejo", 49.5, 82.5),
      R("Los Dientes", "r5", 40, 24), P("Hondafragua", 50.5, 38), P("Paso del Cuervo", 35.5, 40.5),
      R("Yermo de Ceniza", "r6", 71, 60), P("Oasis de Tarsim", 68, 88),
      R("Ciénaga de Vela", "r7", 87, 71), P("Malvela", 87.5, 92.5),
      R("Norte Blanco", "r8", 69, 12.5), P("Hielo Quieto", 74, 24.5),
      R("La Hondura", "r9", 59.5, 43),
      R("Islas Errantes", "r10", 13, 16), P("Farallón", 15, 27)
    ] },
    "mundo-plano": { t: "Oreval", src: DIR + "oreval-plano.jpg", L: [
      R("La Corona", "r1", 30, 46), P("Almenara", 46, 56.5), P("Vado del Rey", 52, 62.5),
      R("Costa de Sal", "r2", 13, 52), P("Puerto Brasa", 24, 7), P("Salmedina", 19, 86),
      R("Las Marcas", "r3", 88, 50), P("Fuerte Cárdeno", 82, 44.5), P("Tresaguas", 72, 57.5),
      R("Bosque Hondo", "r4", 46, 68), P("Claro de Tejo", 52, 78.5),
      R("Los Dientes", "r5", 38, 5), P("Hondafragua", 33, 41), P("Paso del Cuervo", 52, 29.5),
      R("Yermo de Ceniza", "r6", 67, 84), P("Oasis de Tarsim", 73, 68),
      R("Ciénaga de Vela", "r7", 86, 76), P("Malvela", 87, 93),
      R("Norte Blanco", "r8", 62, 14), P("Hielo Quieto", 64, 34),
      R("La Hondura", "r9", 44, 23),
      R("Islas Errantes", "r10", 11, 16.5), P("Farallón", 7.5, 5)
    ] },
    r1: { t: "La Corona", src: DIR + "region-corona.jpg", L: [P("Almenara", 50, 65), P("Vado del Rey", 21, 56), N("Puente de Tarsim", 13, 84)] },
    r2: { t: "Costa de Sal", src: DIR + "region-costa.jpg", L: [P("Puerto Brasa", 10, 11), P("Salmedina", 88, 39), N("Faro viejo", 36, 12)] },
    r3: { t: "Las Marcas", src: DIR + "region-marcas.jpg", L: [P("Fuerte Cárdeno", 20, 36), P("Tresaguas", 44, 43.5)] },
    r4: { t: "Bosque Hondo", src: DIR + "region-bosque.jpg", L: [P("Claro de Tejo", 22, 93), N("El tejo", 25, 58)] },
    r5: { t: "Los Dientes", src: DIR + "region-dientes.jpg", L: [P("Hondafragua", 31, 49), P("Paso del Cuervo", 56, 59), R("La Hondura", "r9", 20, 68), R("Norte Blanco", "r8", 91, 40)] },
    r6: { t: "Yermo de Ceniza", src: DIR + "region-yermo.jpg", L: [P("Oasis de Tarsim", 50, 69), R("Ciénaga de Vela", "r7", 89, 82), R("Bosque Hondo", "r4", 89, 42)] },
    r7: { t: "Ciénaga de Vela", src: DIR + "region-cienaga.jpg", L: [P("Malvela", 66, 20), N("Cementerio", 83, 52), P("Vado de Junquera", 19, 59), P("Torre del Farol Verde", 53, 28.5), N("Calzada de los Juncos", 17, 26.5), R("Yermo de Ceniza", "r6", 90, 78)] },
    r8: { t: "Norte Blanco", src: DIR + "region-norte.jpg", L: [P("Hielo Quieto", 47, 60), R("Los Dientes", "r5", 70, 93)] },
    r9: { t: "La Hondura", src: DIR + "region-hondura.jpg", L: [P("Mercado Ciego", 37, 61), R("Los Dientes", "r5", 62, 8)] },
    r10: { t: "Islas Errantes", src: DIR + "region-islas.jpg", L: [P("Farallón", 66, 64), N("Umbral", 19, 28)] },
  };
  var MUNDOS = ["mundo-ilustrado", "mundo-plano"];

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function mapa(id) { return typeof id === "string" && tiene(MAPAS, id) ? MAPAS[id] : null; }
  function lista() { return Object.keys(MAPAS).map(function (id) { return { id: id, t: MAPAS[id].t, mundo: MUNDOS.indexOf(id) >= 0 }; }); }
  function acotar(v) { return Math.max(2, Math.min(98, Math.round(v * 10) / 10)); }

  /* Los nombres de un mapa con las posiciones que el máster haya cambiado (pins) por encima de las de fábrica. */
  function etiquetas(id, pins) {
    var m = mapa(id); pins = pins && typeof pins === "object" ? pins : {};
    if (!m) return [];
    return m.L.map(function (l) {
      var p = tiene(pins, id + "|" + l.t) ? pins[id + "|" + l.t] : null;
      return { t: l.t, k: l.k, a: l.a || "", x: p ? p[0] : l.x, y: p ? p[1] : l.y };
    });
  }

  /* Devuelve unos pins nuevos con ese nombre movido; si el nombre no está en el mapa, los mismos que entraron. */
  function mover(pins, id, t, x, y) {
    var m = mapa(id), r = {};
    if (!m || !isFinite(x) || !isFinite(y) || !m.L.some(function (l) { return l.t === t; })) return pins;
    Object.keys(pins || {}).forEach(function (k) { r[k] = pins[k]; });
    r[id + "|" + t] = [acotar(x), acotar(y)];
    return r;
  }

  /* Quita los cambios de un mapa: sus nombres vuelven a la posición de fábrica. */
  function recolocar(pins, id) {
    var r = {};
    Object.keys(pins || {}).forEach(function (k) { if (k.indexOf(id + "|") !== 0) r[k] = pins[k]; });
    return r;
  }

  /* Dónde se pinta la historia abierta en un mapa del mundo: debajo del nombre de su región (sin acercarse a los bordes, porque un título es largo), y al pulsarla se abre
     ese mapa. null si la historia no tiene región, si la región no tiene mapa o si el mapa no es del mundo. */
  function historia(id, s, regiones, pins) {
    if (MUNDOS.indexOf(id) < 0 || !s || typeof s.region !== "string" || !s.region || !Array.isArray(regiones)) return null;
    var r = regiones.filter(function (x) { return x && x.name === s.region; })[0];
    var l = r ? etiquetas(id, pins).filter(function (x) { return x.k === "region" && x.a === r.id; })[0] : null;
    return l ? { t: String(s.title || "Historia").slice(0, 60), a: r.id, x: Math.max(22, Math.min(78, l.x)), y: acotar(l.y + 5.5) } : null;
  }

  g.MUNDO_MAPAS = { MUNDOS: MUNDOS, lista: lista, mapa: mapa, etiquetas: etiquetas, mover: mover, recolocar: recolocar, historia: historia };
})(typeof window !== "undefined" ? window : globalThis);
