/* Crónicas D&D: los cálculos de la ficha que se abre al pulsar una miniatura del mapa. Qué le queda a un personaje antes
   de descansar, cuánto le falta para subir de nivel y qué objetos lleva.
   Sin dependencias y sin tocar la página: script normal (window.PERFIL), probado con node --test. */
(function (g) {
  "use strict";

  function arr(v) { return Array.isArray(v) ? v : []; }
  function num(v) { v = typeof v === "number" ? v : parseFloat(v); return isFinite(v) ? v : 0; }
  function txt(v) { return typeof v === "string" ? v : ""; }
  function entre(v, max) { return Math.max(0, Math.min(max, v)); }

  /* o: { hp, max, slots, used, pacto, rasgos: [{n, left, max, rest}], dados, dadosUsados }. Cada fila es algo que se gasta
     y vuelve al descansar; «corto» dice si basta un descanso corto. El total es la media de las filas. null sin PG. */
  function energia(o) {
    o = o || {};
    if (!(num(o.max) > 0)) return null;
    var F = [];
    function pon(n, left, max, corto, det) {
      max = Math.round(num(max)); if (max <= 0) return;
      left = entre(Math.round(num(left)), max);
      F.push({ n: n, left: left, max: max, pct: Math.round(left * 100 / max), corto: !!corto, det: det || "" });
    }
    pon("Puntos de golpe", o.hp, o.max, false);
    var S = arr(o.slots).map(function (m, i) { m = Math.max(0, num(m)); return { l: i + 1, m: m, q: entre(m - num(arr(o.used)[i]), m) }; }).filter(function (x) { return x.m > 0; });
    pon("Espacios de conjuro", S.reduce(function (a, x) { return a + x.q; }, 0), S.reduce(function (a, x) { return a + x.m; }, 0), o.pacto,
      S.map(function (x) { return "nivel " + x.l + ": " + x.q + " de " + x.m; }).join("; "));
    arr(o.rasgos).forEach(function (r) { pon(r.n, r.left, r.max, r.rest === "s"); });
    pon("Dados de golpe", num(o.dados) - num(o.dadosUsados), o.dados, false);
    return { pct: Math.round(F.reduce(function (a, f) { return a + f.left * 100 / f.max; }, 0) / F.length), filas: F };
  }

  /* tabla: la experiencia con la que empieza cada nivel. sig es null en el último. */
  function experiencia(nivel, px, tabla) {
    var l = entre(Math.round(num(nivel)) || 1, tabla.length) || 1, x = Math.max(0, Math.round(num(px))), a = tabla[l - 1], b = l < tabla.length ? tabla[l] : null;
    if (b === null) return { px: x, sig: null, falta: 0, pct: 100, sube: false };
    return { px: x, sig: b, falta: Math.max(0, b - x), pct: Math.round(entre((x - a) / (b - a), 1) * 100), sube: x >= b };
  }

  /* ---------- qué lleva ---------- */

  function plano(t) { return txt(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function nombra(t, nombre) {
    var n = plano(nombre).trim(), p = n.split(/\s+/)[0];
    if (p.length < 3) return false;
    return new RegExp("(^|[^a-z0-9ñ])" + p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^a-z0-9ñ])").test(plano(t));
  }
  /* Del registro de objetos, los que dicen que los tiene; del botín, las líneas que lo nombran. */
  function suyo(nombre, items, loot) {
    return arr(items).filter(function (o) { return o && nombra(o.d, nombre); }).map(function (o) { return { n: txt(o.n), q: txt(o.q) }; })
      .concat(arr(loot).filter(function (o) { return o && nombra(o.x, nombre); }).map(function (o) { return { n: txt(o.x), q: "" }; }));
  }
  function delGrupo(nombres, loot, max) {
    return arr(loot).filter(function (o) { return o && txt(o.x) && !arr(nombres).some(function (n) { return nombra(o.x, n); }); }).map(function (o) { return o.x; }).reverse().slice(0, max);
  }

  g.PERFIL = { energia: energia, experiencia: experiencia, suyo: suyo, delGrupo: delGrupo };
})(typeof window !== "undefined" ? window : globalThis);
