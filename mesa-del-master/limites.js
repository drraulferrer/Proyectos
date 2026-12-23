/* Crónicas D&D: los límites de cada jugador y la pausa. Cada uno marca en su móvil qué temas no quiere o prefiere sin
   detalle; el máster recibe la suma, sin nombres ni recuento por tema. Lo usan la página y el servidor: script normal
   (window.LIMITES), probado con node --test. */
(function (g) {
  "use strict";

  var TEMAS = [["sangre", "Violencia sangrienta"], ["tortura", "Tortura"], ["infancia", "Daño a niños"], ["animales", "Daño a animales"],
    ["vsexual", "Violencia sexual"], ["sexo", "Escenas de sexo"], ["suicidio", "Suicidio y autolesión"], ["drogas", "Drogas y adicciones"],
    ["enfermedad", "Enfermedad y contagio"], ["duelo", "Muerte de familiares"], ["embarazo", "Embarazo y pérdidas"], ["odio", "Racismo y discriminación"],
    ["mente", "Control mental"], ["bichos", "Arañas e insectos"], ["encierro", "Encierro y asfixia"]];
  /* 1: puede salir sin detalle; 2: que no salga */
  var NIVELES = ["Sin problema", "Sin detalle", "Que no salga"];
  var MAX = { otro: 200, texto: 1500 }, MARCA = "De los jugadores: ";

  function esObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function linea(v, n) { return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/ +/g, " ").trim().slice(0, n).trim() : ""; }

  /* Lo que manda un jugador: { t: { tema: 1|2 }, x: con sus palabras }. */
  function limpia(o) {
    var t = esObj(o) && esObj(o.t) ? o.t : {}, r = {};
    TEMAS.forEach(function (T) { var v = Object.prototype.hasOwnProperty.call(t, T[0]) ? t[T[0]] : 0; if (v === 1 || v === 2) r[T[0]] = v; });
    return { t: r, x: linea(esObj(o) ? o.x : "", MAX.otro) };
  }

  /* La suma: en cada tema vale lo más estricto. Los textos van por orden alfabético, para que el orden no diga de quién son. */
  function suma(L) {
    var M = (Array.isArray(L) ? L : []).map(limpia), t = {};
    TEMAS.forEach(function (T) { var v = Math.max.apply(null, [0].concat(M.map(function (m) { return m.t[T[0]] || 0; }))); if (v) t[T[0]] = v; });
    var x = M.map(function (m) { return m.x; }).filter(Boolean).filter(function (s, i, A) { return A.indexOf(s) === i; }).sort(function (a, b) { return a.localeCompare(b, "es"); });
    return { t: t, x: x, n: M.length };
  }

  function frase(s) {
    var de = function (n) { return TEMAS.filter(function (T) { return s.t[T[0]] === n; }).map(function (T) { return T[1].toLowerCase(); }).join(", "); }, no = de(2), velo = de(1), P = [];
    if (no) P.push("que no salga: " + no);
    if (velo) P.push("sin detalle: " + velo);
    if (s.x.length) P.push("con sus palabras: " + s.x.join(" / "));
    return P.length ? MARCA + P.join("; ") + "." : "";
  }

  /* Pone la frase de los jugadores en los límites de la mesa, en lugar de la anterior y sin tocar lo que escribió el máster.
     null si no cabe entera: antes que recortar un límite, se avisa. */
  function pon(texto, s) {
    var mio = String(texto == null ? "" : texto).split("\n").filter(function (l) { return l.indexOf(MARCA) !== 0; }).join("\n").trim();
    var r = [frase(s), mio].filter(Boolean).join("\n");
    return r.length <= MAX.texto ? r : null;
  }
  function puesta(texto, s) { return String(texto == null ? "" : texto).split("\n").filter(function (l) { return l.indexOf(MARCA) === 0; }).join("\n") === frase(s); }

  g.LIMITES = { TEMAS: TEMAS, NIVELES: NIVELES, MAX: MAX, limpia: limpia, suma: suma, frase: frase, pon: pon, puesta: puesta };
})(typeof window !== "undefined" ? window : globalThis);
