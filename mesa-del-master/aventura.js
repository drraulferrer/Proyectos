/* Crónicas D&D: el mapa de la aventura. Los capítulos de la historia son paradas unidas por un camino que serpentea de
   izquierda a derecha sobre una ilustración; lo recorrido se ve distinto de lo que falta.
   Las posiciones van en porcentaje del mapa (x de 0 a 100, y de 0 a 100) y salen del id de cada capítulo, así que el
   trazado no cambia al volver a pintarlo ni al cambiar el estado de un capítulo.
   Sin dependencias y sin tocar la página: script normal (window.AVENTURA), probado con node --test. */
(function (g) {
  "use strict";

  var IZQ = 12, DER = 88, ARRIBA = 30, ABAJO = 66, JUEGO = 8, CABEN = 7;

  /* un número de 0 a 1 que depende solo del texto */
  function azar(t) {
    var h = 2166136261, s = String(t || "");
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ((h >>> 0) % 1000) / 1000;
  }

  /* ancho del mapa en porcentaje de la caja: con más de siete paradas se alarga y se desplaza de lado */
  function ancho(n) { return n > CABEN ? Math.round(n * 100 / CABEN) : 100; }

  function trazado(ids) {
    ids = Array.isArray(ids) ? ids : [];
    var n = ids.length;
    if (!n) return [];
    if (n === 1) return [{ x: 50, y: 48 }];
    return ids.map(function (id, i) {
      var base = i % 2 ? ABAJO : ARRIBA, y = base + (azar(id) * 2 - 1) * JUEGO;
      return { x: Math.round((IZQ + (DER - IZQ) * i / (n - 1)) * 10) / 10, y: Math.round(y * 10) / 10 };
    });
  }

  function tramo(P) {
    if (!P || P.length < 2) return "";
    var d = "M" + P[0].x + " " + P[0].y;
    for (var i = 1; i < P.length; i++) {
      var a = P[i - 1], b = P[i], m = Math.round((a.x + b.x) / 2 * 10) / 10;
      d += " C" + m + " " + a.y + " " + m + " " + b.y + " " + b.x + " " + b.y;
    }
    return d;
  }

  /* k: índice de la parada actual. Lo recorrido va hasta ella; lo que falta, desde ella hasta el final */
  function camino(P, k) {
    P = Array.isArray(P) ? P : [];
    var i = Math.max(0, Math.min(P.length - 1, k));
    return { hecho: k < 1 ? "" : tramo(P.slice(0, i + 1)), falta: tramo(P.slice(i)) };
  }

  /* la parada en curso; si no hay, la primera sin hacer; si todo está hecho, la última */
  function actual(C) {
    C = Array.isArray(C) ? C : [];
    var i;
    for (i = 0; i < C.length; i++) if (C[i] && C[i].st === "curso") return i;
    for (i = 0; i < C.length; i++) if (!C[i] || C[i].st !== "hecho") return i;
    return C.length - 1;
  }

  /* sig marca la próxima parada: la primera pendiente tras la que está en curso, o la actual si aún no ha empezado */
  function paradas(C) {
    C = Array.isArray(C) ? C : [];
    var k = actual(C), st = function (c) { return c && (c.st === "hecho" || c.st === "curso") ? c.st : "pend"; }, sig = -1;
    if (k >= 0 && st(C[k]) === "pend") sig = k;
    else if (k >= 0 && st(C[k]) === "curso") for (var i = k + 1; i < C.length && sig < 0; i++) if (st(C[i]) === "pend") sig = i;
    return C.map(function (c, i) { return { st: st(c), sig: i === sig }; });
  }

  g.AVENTURA = { trazado: trazado, camino: camino, actual: actual, paradas: paradas, ancho: ancho };
})(typeof window !== "undefined" ? window : globalThis);
