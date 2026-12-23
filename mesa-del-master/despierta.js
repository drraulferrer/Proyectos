/* Crónicas D&D: la pantalla no se apaga durante la partida (Screen Wake Lock). El sistema retira el permiso al cambiar de
   aplicación, así que se vuelve a pedir al regresar. Script normal (window.DESPIERTA), probado con node --test. */
(function (g) {
  "use strict";

  var RATO = 30 * 60000; // sin tocar la pantalla ni recibir nada de la mesa, se deja dormir

  /* e: { nav, doc, ahora, quiere() , siempre() }. quiere: si toca mantenerla encendida; siempre: sin límite de tiempo. */
  function crea(e) {
    var pase = null, pide = false, ult = e.ahora();
    function puede() { return !!(e.nav && e.nav.wakeLock && typeof e.nav.wakeLock.request === "function"); }
    function toca() { return puede() && e.doc.visibilityState === "visible" && !!e.quiere() && (!!(e.siempre && e.siempre()) || e.ahora() - ult < RATO); }
    function suelta() { var p = pase; pase = null; if (p) try { Promise.resolve(p.release()).then(null, function () {}); } catch (x) { /* ya estaba suelto */ } }
    /* Se puede llamar cuantas veces haga falta: pide, conserva o suelta según convenga. */
    function mira() {
      if (!toca()) { suelta(); return Promise.resolve(false); }
      if (pase || pide) return Promise.resolve(!!pase);
      pide = true;
      return e.nav.wakeLock.request("screen").then(function (p) {
        pide = false; pase = p;
        p.addEventListener("release", function () { if (pase === p) pase = null; });
        if (!toca()) suelta();
        return !!pase;
      }, function () { pide = false; return false; }); // batería baja o sin permiso: la pantalla sigue como siempre
    }
    function vive() { ult = e.ahora(); return mira(); }
    return { mira: mira, vive: vive, puede: puede, activa: function () { return !!pase; } };
  }

  g.DESPIERTA = { crea: crea, RATO: RATO };
})(typeof window !== "undefined" ? window : globalThis);
