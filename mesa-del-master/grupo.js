/* Crónicas D&D: quién juega en la historia en curso.
   Un personaje juega si está activo y es de esa historia. Al abrir una historia, se queda con los personajes que nunca
   tuvieron historia o cuya historia se borró, pero no con los que el máster sacó a mano (marcados «libre»). */
(function (g) {
  "use strict";
  function arr(v) { return Array.isArray(v) ? v : []; }
  function enGrupo(p, sid) { return !!p && p.status !== "pausa" && (!sid || p.story === sid); }
  function adoptar(party, sid, existe) {
    if (!sid) return [];
    return arr(party).filter(function (p) { return p && !p.libre && (!p.story || !existe(p.story)); }).map(function (p) { return p.id; });
  }
  function asignar(p, sid) {
    if (!p) return p;
    p.story = sid || "";
    if (sid) delete p.libre; else p.libre = true;
    return p;
  }
  function fuera(party, sid) { return arr(party).filter(function (p) { return p && !enGrupo(p, sid); }).map(function (p) { return p.id; }); }
  g.GRUPO = { enGrupo: enGrupo, adoptar: adoptar, asignar: asignar, fuera: fuera };
})(typeof window !== "undefined" ? window : globalThis);
