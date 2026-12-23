/* Crónicas D&D: tiradas que pide el máster y qué se oculta de ellas. La mesa pacta un nivel en la sesión cero:
     0 todo abierto; 1 se puede ocultar la dificultad (el jugador ve su número, no la barrera).
   El motivo de la tirada se enseña siempre y el panel nunca oculta más de lo pactado, aunque el máster lo pida.
   Marca: [TIRADA: quién | habilidad | CD | para qué | oculta]; los dos últimos campos son opcionales.
   Funciones puras, sin tocar la página: script normal (window.TIRADAS), probado con node --test. */
(function (g) {
  "use strict";

  var NIVELES = ["Todo abierto", "Dificultad oculta cuando aporte tensión"];
  var PACTO = [
    "Las tiradas son abiertas: antes de tirar sabéis para qué es y qué dificultad hay que superar.",
    "Algunas tiradas llevan la dificultad oculta: sabéis para qué es y veis vuestro número, pero no la barrera. Lo sabréis por lo que ocurra. Al acabar la escena se puede descubrir."
  ];
  var RE = /\[TIRADA:\s*([^\]|]+)\|([^\]|]+)\|[^\]\d|]*(\d+)([^\]]*)\]/gi;

  function nivel(n) { n = parseInt(n, 10); return n >= 0 && n < NIVELES.length ? n : 0; }

  function leer(texto, n) {
    var out = [], m, s = String(texto == null ? "" : texto), niv = nivel(n);
    RE.lastIndex = 0;
    while ((m = RE.exec(s))) {
      var cola = m[4].split("|").map(function (x) { return x.trim(); }).filter(Boolean), oculta = false, motivo = "";
      cola.forEach(function (x) {
        if (/^ocult/i.test(x)) oculta = true;
        else if (!motivo) motivo = x.replace(/^para\s*:\s*/i, "").slice(0, 90);
      });
      out.push({ quien: m[1].trim(), que: m[2].trim().slice(0, 50), cd: parseInt(m[3], 10), motivo: motivo, oculta: oculta && niv >= 1 });
    }
    return out;
  }

  function natural(d) { return d === 20 ? ", con un 20 natural" : d === 1 ? ", con un 1 natural" : ""; }

  /* Lo que se escribe en la historia tras tirar. Con la dificultad oculta no salen ni la CD ni el desenlace. */
  function linea(x) {
    var base = x.quien + " saca " + x.tot + " en " + x.que + " (d20: " + x.d20 + " " + x.mod + ")";
    if (x.oculta) return base + natural(x.d20) + ".";
    return base + " contra CD " + x.cd + ": " + (x.tot >= x.cd ? "éxito" : "fallo") + natural(x.d20) + ".";
  }

  function revelada(x) {
    return x.quien + " sacó " + x.tot + " en " + x.que + (x.motivo ? " para " + x.motivo : "") + ": la CD era " + x.cd + ", " + (x.tot >= x.cd ? "éxito" : "fallo") + ".";
  }

  /* Se añade al mensaje de resultados cuando alguno lleva la dificultad oculta. */
  function aviso(n) {
    return n > 0 ? "La dificultad de " + (n === 1 ? "esa tirada" : "esas tiradas") + " sigue oculta para la mesa: compara cada total con la CD que fijaste, narra la consecuencia y no digas la cifra ni las palabras éxito o fallo." : "";
  }

  function encargo(n) {
    var t = "Antes de cada marca de tirada di en la narración para qué es, y añade ese motivo como cuarto campo: [TIRADA: nombre | habilidad | CD | para qué]. Nunca pidas una tirada que no resuelva nada, ni para llamar la atención de la mesa.";
    if (nivel(n) >= 1) t += " La mesa ha pactado que la dificultad se puede ocultar. Hazlo solo cuando no saber si se ha logrado forme parte de la escena (colarse sin ser visto, buscar trampas, notar una mentira, recordar algo dudoso) y el personaje no pueda valorar por sí mismo el resultado: entonces añade un quinto campo, así: [TIRADA: nombre | habilidad | CD | para qué | oculta]. Oculta lo mínimo: si la duda no aporta tensión, coherencia o sorpresa, la tirada es abierta. Con la dificultad oculta el jugador decide igual: dile antes los riesgos que su personaje pueda prever, y al narrar da señales dentro de la ficción en vez de la cifra.";
    return t;
  }

  function pacto(n) { return PACTO[nivel(n)]; }

  /* Lo que una ventana ya ha enseñado rodar vuelve después por el chat de la mesa. Se reconoce por sus dados, durante
     medio minuto y una sola vez, para que dos tiradas iguales seguidas se vean las dos. */
  var ECO = 30000;
  function firma(L) { return Array.isArray(L) ? L.map(function (x) { return x.s + ":" + x.v; }).join(",") : ""; }
  function vivas(R, t) { return (Array.isArray(R) ? R : []).filter(function (x) { return t - x.t < ECO; }); }
  function apunta(R, L, t) { var f = firma(L), V = vivas(R, t); return f ? V.concat([{ f: f, t: t }]) : V; }
  function repetida(R, L, t) {
    var f = firma(L), V = vivas(R, t), i = f ? V.map(function (x) { return x.f; }).indexOf(f) : -1;
    return { si: i >= 0, lista: V.filter(function (x, k) { return k !== i; }) };
  }

  /* Colores de los dados de cada jugador. Todos claros, porque los números van en tinta oscura. El servidor guarda el número (0 a 7). */
  var COLORES = [["Ámbar", "#d9862f"], ["Turquesa", "#4fb3b0"], ["Violeta", "#a98be0"], ["Coral", "#e8806f"], ["Azul", "#6f9de0"], ["Oliva", "#a9b84e"], ["Rosa", "#e08bb8"], ["Hueso", "#e9dcc0"]];
  function esColor(c) { return typeof c === "number" && c >= 0 && c < COLORES.length && c === Math.floor(c); }
  /* El que ha elegido o, si no, el que le toca por orden de llegada. -1: no es un jugador. */
  function colorDe(J, id) {
    for (var i = 0; Array.isArray(J) && i < J.length; i++) if (J[i] && J[i].id === id) return esColor(J[i].dado) ? J[i].dado : i % COLORES.length;
    return -1;
  }
  function tono(c) { return esColor(c) ? COLORES[c][1] : ""; }

  g.TIRADAS = { COLORES: COLORES, colorDe: colorDe, tono: tono, apunta: apunta, repetida: repetida, NIVELES: NIVELES, nivel: nivel, leer: leer, linea: linea, revelada: revelada, aviso: aviso, encargo: encargo, pacto: pacto };
})(typeof window !== "undefined" ? window : globalThis);
