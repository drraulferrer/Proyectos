/* Crónicas D&D: la bitácora de la historia. El registro vivo (lo que lee el máster IA) es corto; lo que sale de él no se
   borra, pasa a un archivo que se puede consultar. En pantalla solo queda la escena en curso.
   Entradas: { r: "u" (la mesa) | "a" (el máster), t: texto, d?: fecha de la sesión que empieza en esa entrada }.
   Funciones puras, sin tocar la página: script normal (window.BITACORA), probado con node --test. */
(function (g) {
  "use strict";

  var LIM = { vivo: 80, archivo: 400 };

  function arr(x) { return Array.isArray(x) ? x : []; }

  /* Índice del registro donde empieza la escena en curso: la última narración con las acciones que la provocaron.
     Si la mesa ya ha dicho algo después, empieza en esa narración, que es a lo que se está respondiendo. */
  function escena(log) {
    var L = arr(log), j = -1, i;
    for (i = L.length - 1; i >= 0; i--) if (L[i] && L[i].r === "a") { j = i; break; }
    if (j < 0) return 0;
    if (j < L.length - 1) return j;
    while (j > 0 && L[j - 1] && L[j - 1].r === "u") j--;
    return j;
  }

  function tope(old) { return old.length > LIM.archivo ? old.slice(old.length - LIM.archivo) : old; }

  /* Añade una entrada. Lo que ya no cabe en el registro vivo pasa al archivo. Devuelve arrays nuevos. */
  function anotar(old, log, e, max) {
    var L = arr(log).concat([e]), n = L.length - (max > 0 ? max : LIM.vivo);
    if (n <= 0) return { old: arr(old).slice(), log: L };
    return { old: tope(arr(old).concat(L.slice(0, n))), log: L.slice(n) };
  }

  /* Deja vivos los últimos `deja` turnos y archiva el resto. */
  function archivar(old, log, deja) {
    var L = arr(log), n = L.length - Math.max(0, deja | 0);
    if (n <= 0) return { old: arr(old).slice(), log: L.slice() };
    return { old: tope(arr(old).concat(L.slice(0, n))), log: L.slice(n) };
  }

  /* Los últimos k turnos, que son los de la sesión en curso, estén vivos o archivados. */
  function sesion(old, log, k) {
    var T = arr(old).concat(arr(log));
    k = Math.max(0, k | 0);
    return k ? T.slice(Math.max(0, T.length - k)) : [];
  }

  /* Lo que queda fuera de la escena: el archivo y los turnos vivos anteriores a ella. */
  function anteriores(old, log) { return arr(old).concat(arr(log).slice(0, escena(log))); }

  function texto(L, limpia) {
    return arr(L).map(function (x) { return (x.r === "a" ? "Máster: " : "Jugadores: ") + (limpia ? limpia(x.t) : x.t); }).join("\n");
  }

  /* Parte un texto por líneas en trozos de n caracteres como mucho. Con más de max trozos se queda con los últimos. */
  function trozos(txt, n, max) {
    var T = [], cur = "";
    String(txt || "").split("\n").forEach(function (l) {
      while (l.length > n) { if (cur) { T.push(cur); cur = ""; } T.push(l.slice(0, n)); l = l.slice(n); }
      if (!cur) cur = l;
      else if (cur.length + 1 + l.length <= n) cur += "\n" + l;
      else { T.push(cur); cur = l; }
    });
    if (cur) T.push(cur);
    return max > 0 && T.length > max ? T.slice(T.length - max) : T;
  }

  /* Lo anterior en texto, para copiarlo: una línea por sesión (fecha da su rótulo) y un turno por párrafo. */
  function copia(L, limpia, fecha) {
    var out = "";
    arr(L).forEach(function (x, i) {
      if (x.d && fecha) out += (i ? "\n\n" : "") + fecha(x.d) + "\n";
      else if (i) out += "\n\n";
      out += texto([x], limpia);
    });
    return out;
  }

  function limpiar(a) {
    return arr(a).filter(function (x) { return x && typeof x.t === "string" && x.t; }).map(function (x) {
      var e = { r: x.r === "a" ? "a" : "u", t: x.t };
      if (typeof x.d === "string" && x.d) e.d = x.d.slice(0, 10);
      return e;
    });
  }

  g.BITACORA = { LIM: LIM, escena: escena, anotar: anotar, archivar: archivar, sesion: sesion, anteriores: anteriores, texto: texto, copia: copia, trozos: trozos, limpiar: limpiar };
})(typeof window !== "undefined" ? window : globalThis);
