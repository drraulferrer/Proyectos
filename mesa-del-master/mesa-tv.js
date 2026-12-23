/* Pantalla de mesa: lo que ve el grupo en la tele o en la ventana compartida.
   Solo prepara los datos; la página los pinta escapados. Nunca da los PG de los monstruos. */
(function (g) {
  "use strict";
  function banda(hp, max) {
    if (!(hp > 0)) return "Caído";
    var r = max > 0 ? hp / max : 1;
    return r <= 0.5 ? "Malherido" : r < 1 ? "Herido" : "Ileso";
  }

  /* lista: combatientes ya resueltos { id, name, pc, ally, hp, max, init, fled }. null si no hay combate en marcha. */
  function turnos(lista, turnId, ronda) {
    if (!Array.isArray(lista) || !lista.length || !(ronda > 0)) return null;
    var ini = function (c) { return typeof c.init === "number" && isFinite(c.init) ? c.init : -99; };
    return lista
      .filter(function (c) { return c && !c.fled; })
      .slice()
      .sort(function (a, b) { return ini(b) - ini(a); })
      .map(function (c) {
        return {
          n: String(c.name || "Sin nombre").slice(0, 60),
          tipo: c.pc ? "PJ" : c.ally ? "Aliado" : "Monstruo",
          ahora: c.id === turnId,
          estado: c.pc ? (c.hp > 0 ? "" : "Caído") : banda(c.hp, c.max),
        };
      });
  }

  /* Historia y capítulo en curso (o el primero sin terminar). */
  function rotulo(s) {
    if (!s) return { titulo: "", capitulo: "" };
    var c = Array.isArray(s.chapters) ? s.chapters : [], i = -1, k;
    for (k = 0; k < c.length && i < 0; k++) if (c[k] && c[k].st === "curso") i = k;
    for (k = 0; k < c.length && i < 0; k++) if (c[k] && c[k].st !== "hecho") i = k;
    return { titulo: String(s.title || "").slice(0, 120), capitulo: i >= 0 ? "Capítulo " + (i + 1) + ": " + String(c[i].title || "").slice(0, 120) : "" };
  }

  /* La ventana que abre «Abrir la pantalla de mesa» lleva una marca en sessionStorage. */
  function esMesa(o) { return !!(o && o.marca === "1" && !o.artefacto); }

  /* ¿Sigue en pantalla lo último enseñado? No, si se retiró (retirado = su id) o si es de otra historia. */
  function enPantalla(h, retirado, historia) {
    if (!h || h.id === retirado) return false;
    return !h.st || h.st === historia;
  }

  /* Pantalla en negro. negro = cuándo se puso. 2: lo cubre todo. 1: detrás de lo que se enseñó después. 0: no hay negro. */
  function tapa(negro, show) {
    var n = Number(negro);
    if (!(n > 0)) return 0;
    return show && Number(show.t) > n ? 1 : 2;
  }

  function queSeVe(x) {
    if (x.escena) return "la escena del combate";
    if (!x.hayMapa) return "el título de la historia";
    return "el mapa «" + (String(x.mapa || "").trim() || "sin nombre").slice(0, 60) + "»" + (x.niebla ? ", con niebla" : " entero, sin niebla");
  }

  /* Franja del máster: qué ve ahora el grupo en la pantalla de mesa.
     abierta: true, false o null si el navegador no deja saberlo. sale: si hace falta enseñar la franja. */
  function viendo(o) {
    var x = o || {}, e = x["enseña"] || null, n = tapa(x.negro, e), carta = e ? "«" + String(e.n || "").slice(0, 60) + "»" : "";
    return {
      t: n === 2 ? "la pantalla en negro" : e ? carta + (n ? " sobre negro" : "") : queSeVe(x),
      negro: n > 0,
      retira: !!(e || x.solo),
      solo: x.solo ? "Solo " + String(x.solo.a || "un jugador").slice(0, 60) + " ve «" + String(x.solo.n || "").slice(0, 60) + "»" : "",
      sale: x.abierta !== false || !!e || !!x.solo || n > 0,
    };
  }

  g.MESATV = { turnos: turnos, rotulo: rotulo, esMesa: esMesa, enPantalla: enPantalla, tapa: tapa, viendo: viendo };
})(typeof window !== "undefined" ? window : globalThis);
