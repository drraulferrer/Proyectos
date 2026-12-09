/* Crónicas D&D: el asesor de personajes con IA.
   Arma el catálogo de subclases con sus rasgos resumidos para el prompt, fija los pasos de la conversación
   y lee lo que devuelve la IA (preguntas con opciones descritas, propuestas con ideas para personalizar). */
(function (g) {
  "use strict";
  function tx(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max); }
  function opcion(x) {
    if (x && typeof x === "object") { var t = tx(x.t || x.titulo || x.n, 80); return t ? { t: t, d: tx(x.d || x.descripcion, 160) } : null; }
    var s = tx(x, 120); return s ? { t: s, d: "" } : null;
  }
  function opciones(L, max) { return (Array.isArray(L) ? L : []).map(opcion).filter(Boolean).slice(0, max); }

  /* C = [{ n: clase, subs: [{ n, libro, rasgos: [[nivel, nombre, resumen]] }] }]; max = tope de caracteres */
  function catalogo(C, max) {
    var lineas = [];
    (C || []).forEach(function (c) {
      var subs = (c.subs || []).map(function (s) {
        var r = (s.rasgos || []).map(function (x) { return (x[0] ? "nivel " + x[0] + " " : "") + tx(x[1], 60) + (x[2] ? ": " + tx(x[2], 140).replace(/\.$/, "") : ""); });
        return "- " + tx(s.n, 60) + " (" + (s.libro ? tx(s.libro, 40) : "SRD") + ")" + (r.length ? ": " + r.join("; ") : "");
      });
      if (subs.length) lineas.push(tx(c.n, 30) + ":\n" + subs.join("\n"));
    });
    var t = lineas.join("\n");
    if (!(max > 0) || t.length <= max) return t;
    /* si no cabe, cada subclase se queda con su primer rasgo y, si aún no cabe, se corta */
    t = t.split("\n").map(function (l) { var i = l.indexOf("; "); return i > 0 && l.indexOf("- ") === 0 ? l.slice(0, i) : l; }).join("\n");
    return t.length <= max ? t : t.slice(0, max - 1) + "…";
  }

  function pasos(nivel) {
    var P = ["Concepto", "Clase", "Subclase", "Especie", "Trasfondo", "Personalidad", "Aspecto y nombre"];
    return nivel >= 3 ? P : P.filter(function (p) { return p !== "Subclase"; });
  }

  function lee(j) {
    if (!j || typeof j !== "object") return { tipo: null };
    if (j.personaje && typeof j.personaje === "object") return { tipo: "personaje", personaje: j.personaje, personalizar: opciones(j.personalizar, 4) };
    if (j.pregunta) return { tipo: "pregunta", paso: tx(j.paso, 40), pregunta: tx(j.pregunta, 300), opciones: opciones(j.opciones, 6) };
    return { tipo: null };
  }

  function bioDe(p) {
    p = p || {};
    var L = [tx(p.historia, 800)], E = [["Personalidad", p.personalidad], ["Ideal", p.ideal], ["Vínculo", p.vinculo], ["Defecto", p.defecto], ["Aspecto", p.aspecto]];
    E.forEach(function (e) { var v = tx(e[1], 200).replace(/\.$/, ""); if (v) L.push(e[0] + ": " + v + "."); });
    return L.filter(Boolean).join("\n").slice(0, 1200);
  }

  g.ASESOR = { catalogo: catalogo, pasos: pasos, lee: lee, bioDe: bioDe };
})(typeof window !== "undefined" ? window : globalThis);
