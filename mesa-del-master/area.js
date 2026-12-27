/* Crónicas D&D: a quién alcanza un conjuro de varios objetivos.
   Propone a los que caen en la zona según el mapa y deja que el máster marque quién entra y cómo le va la salvación.
   Las posiciones llegan en metros. Sin dependencias y sin tocar la página: script normal (window.AREA), probado con node --test. */
(function (g) {
  "use strict";

  /* Forma y medida en metros, de la SRD. Los cubos lanzados a distancia se miden desde su centro. */
  var ZONA = {
    "Bola de fuego": { f: "circulo", m: 6 }, "Hacer añicos": { f: "circulo", m: 3 }, "Fuego feérico": { f: "circulo", m: 3 },
    "Dormir": { f: "circulo", m: 1.5 }, "Telaraña": { f: "circulo", m: 3 }, "Relámpago": { f: "linea", m: 30 },
    "Manos ardientes": { f: "cono", m: 4.5 }, "Terror": { f: "cono", m: 9 }, "Ola atronadora": { f: "cubo", m: 4.5 }
  };
  var ANCHO = 0.75, HOLGURA = 0.01; // media línea de 1,5 m, y el redondeo de las cuentas
  var ABRE = { cono: 0.5, cubo: 1 }; // cuánto se separa del eje por cada metro que avanza

  function zona(sp) { return sp && Object.prototype.hasOwnProperty.call(ZONA, sp[0]) ? ZONA[sp[0]] : null; }
  function varios(sp) { return !!sp && (!!zona(sp) || sp[6] > 1); }
  function tope(sp) { return zona(sp) ? Infinity : sp[6]; }

  /* p: la figura; centro: el objetivo principal; desde: quien lanza. */
  function alcanza(sp, p, centro, desde) {
    var z = zona(sp);
    if (!z || !p || !centro) return false;
    if (z.f === "circulo") return Math.max(Math.abs(p.x - centro.x), Math.abs(p.y - centro.y)) <= z.m + HOLGURA;
    if (!desde) return false;
    var ex = centro.x - desde.x, ey = centro.y - desde.y, largo = Math.hypot(ex, ey);
    if (!largo) return false;
    var dx = p.x - desde.x, dy = p.y - desde.y, avance = (dx * ex + dy * ey) / largo, lado = Math.abs(dx * ey - dy * ex) / largo;
    if (avance <= 0 || avance > z.m + HOLGURA) return false;
    return lado <= (z.f === "linea" ? ANCHO : avance * ABRE[z.f]) + HOLGURA;
  }

  /* L: [{ id, p }]. Con mapa, los que caen en la zona; sin él, los primeros de la lista hasta el número del conjuro. */
  function propone(sp, principal, L, desde) {
    var uno = L.filter(function (x) { return x.id === principal; })[0];
    if (!uno) return [];
    var otros = L.filter(function (x) { return x !== uno; });
    var dentro = zona(sp) && uno.p && desde
      ? otros.filter(function (x) { return alcanza(sp, x.p, uno.p, desde); })
      : otros.slice(0, Math.max(0, sp[6] - 1));
    return [uno].concat(dentro).map(function (x) { return x.id; });
  }

  function alterna(sel, id, max) {
    var o = Object.assign({}, sel);
    if (o[id]) delete o[id];
    else if (Object.keys(o).length < max) o[id] = "tira";
    return o;
  }

  function supera(modo, total, cd) { return modo === "supera" || (modo !== "falla" && total >= cd); }
  function danio(base, salva, mitad) { return salva ? (mitad ? Math.floor(base / 2) : 0) : base; }

  g.AREA = { varios: varios, tope: tope, alcanza: alcanza, propone: propone, alterna: alterna, supera: supera, danio: danio };
})(typeof window !== "undefined" ? window : globalThis);
