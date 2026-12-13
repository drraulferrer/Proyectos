/* Escenas: lo que pertenece a cada capítulo, sacado de lo que ya hay. Un PNJ entra si está asignado al capítulo
   o si su texto lo nombra; una criatura o un objeto, si su nombre aparece en el texto del capítulo, y un objeto
   también si el sitio donde está nombra el capítulo. No guarda nada: la historia no cambia. */
(function (g) {
  "use strict";
  var CAMPOS = ["title", "note", "foes", "leer", "checks", "ends", "rest", "mapHint"];
  function arr(v) { return Array.isArray(v) ? v : []; }
  function txt(v) { return typeof v === "string" ? v : v == null ? "" : String(v); }
  function clave(t) { return txt(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); }
  function esc(w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function patron(k) { return new RegExp("(^|[^a-z0-9])" + k.split(" ").map(function (w) { return esc(w) + "(?:e?s)?"; }).join(" ") + "(?![a-z0-9])", "g"); }

  /* Índices de los nombres que aparecen en el texto. Los largos van primero y tapan lo que encuentran,
     para que "Lobo huargo" no cuente también como "Lobo". */
  function nombrados(texto, nombres) {
    var t = clave(texto), hit = {};
    if (!t) return hit;
    nombres.map(function (n, i) { return { k: clave(n), i: i }; })
      .filter(function (x) { return x.k.length >= 2; })
      .sort(function (a, b) { return b.k.length - a.k.length; })
      .forEach(function (x) {
        t = t.replace(patron(x.k), function (m, pre) { hit[x.i] = 1; return pre + "·".repeat(m.length - pre.length); });
      });
    return hit;
  }

  function deCapitulo(c, s) {
    var r = { pnj: [], criaturas: [], objetos: [], lugares: [], misiones: [] };
    if (!c || !s) return r;
    var texto = CAMPOS.map(function (k) { return txt(c[k]); }).join("\n");
    var N = arr(s.npcs).filter(function (n) { return n && n.st !== "muerto"; });
    var hN = nombrados(texto, N.map(function (n) { return n.name; }));
    N.forEach(function (n, i) { if ((c.id && n.chap === c.id) || hN[i]) r.pnj.push(n.id); });
    var M = arr(s.mons).map(function (m) { return Array.isArray(m) ? txt(m[0]) : ""; });
    var hM = nombrados(texto, M);
    M.forEach(function (n, i) { if (hM[i] && r.criaturas.indexOf(n) < 0) r.criaturas.push(n); });
    var O = arr(s.items).filter(Boolean), hO = nombrados(texto, O.map(function (o) { return o.n; })), tit = clave(c.title);
    O.forEach(function (o, i) { if (hO[i] || (tit.length >= 4 && clave(o.d).indexOf(tit) >= 0)) r.objetos.push(o.id); });
    var P = arr(s.places).filter(Boolean), hP = nombrados(texto, P.map(function (p) { return p.title; }));
    P.forEach(function (p, i) { if (hP[i] || (c.map && p.map === c.map)) r.lugares.push(p.id); });
    var gente = N.filter(function (n) { return r.pnj.indexOf(n.id) >= 0; }).map(function (n) { return clave(n.name); });
    var Q = arr(s.quests).filter(function (q) { return q && q.st === "abierta"; }), hQ = nombrados(texto, Q.map(function (q) { return q.title; }));
    Q.forEach(function (q, i) { if (hQ[i] || (q.giver && gente.indexOf(clave(q.giver)) >= 0)) r.misiones.push(q.id); });
    return r;
  }

  g.ESCENAS = { deCapitulo: deCapitulo };
})(typeof window !== "undefined" ? window : globalThis);
