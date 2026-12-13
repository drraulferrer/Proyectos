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

  g.MESATV = { turnos: turnos, rotulo: rotulo, esMesa: esMesa, enPantalla: enPantalla };
})(typeof window !== "undefined" ? window : globalThis);
