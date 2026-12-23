/* Crónicas D&D: dibujos del equilibrio del grupo. Reciben lo que devuelve EQUILIBRIO.analiza y dan HTML y SVG, sin tocar la página.
   sel es el nombre del personaje resaltado, o nada. */
(function (g) {
  "use strict";
  var ANCHO = 380, ALTO = 300, CX = 190, CY = 150, R = 100, NIVELES = 2, TOPE_BONO = 10;
  var CORTO = { social: "Trato", dano: "Daño", util: "Magia útil" };

  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function red(n) { return Math.round(n * 10) / 10; }
  function signo(n) { return (n < 0 ? "−" : "+") + Math.abs(n); }
  function nivelDe(p, nombre) { var q = p.quien.filter(function (x) { return x.nombre === nombre; })[0]; return q ? q.nivel : 0; }
  function nivelGrupo(p) { return p.quien.reduce(function (m, q) { return Math.max(m, q.nivel); }, 0); }

  function punto(a, r) { return [red(CX + r * Math.cos(a)), red(CY + r * Math.sin(a))]; }
  /* El sector i de n, empezando arriba, con el radio que da su nivel. */
  function sector(i, n, nivel) {
    var paso = 2 * Math.PI / n, a = i * paso - Math.PI / 2, r = R * nivel / NIVELES, p = punto(a - paso / 2, r), q = punto(a + paso / 2, r);
    return "M" + CX + "," + CY + "L" + p.join(",") + "A" + red(r) + "," + red(r) + " 0 0 1 " + q.join(",") + "Z";
  }
  function sectores(V, clase) { return V.map(function (v, i) { return v ? '<path class="' + clase + '" d="' + sector(i, V.length, v) + '"/>' : ""; }).join(""); }
  function quien(p) {
    return p.quien.length ? p.quien.map(function (q) { return q.nombre + (q.nivel > 1 ? "" : " (en parte)"); }).join(", ") : "nadie";
  }
  function rotulo(p, pos) {
    var dx = pos[0] - CX, ancla = Math.abs(dx) < 12 ? "middle" : dx > 0 ? "start" : "end", falta = p.base && !p.quien.length;
    return '<text x="' + pos[0] + '" y="' + (pos[1] + 4) + '" text-anchor="' + ancla + '"' + (falta ? ' class="no"' : "") + "><title>" + esc(p.n + ": " + quien(p)) + "</title>" + esc(CORTO[p.k] || p.n) +
      (falta ? '<tspan x="' + pos[0] + '" dy="13">falta</tspan>' : "") + "</text>";
  }
  /* Una rueda con un sector por papel: medio radio si se cubre en parte, entero si se cubre bien. */
  function rueda(A, sel) {
    var L = A.papeles, n = L.length, lleno = L.map(function () { return NIVELES; }), medio = L.map(function () { return 1; });
    return '<svg class="vg-rueda" viewBox="0 0 ' + ANCHO + " " + ALTO + '" role="img" aria-label="' + esc("Papeles del grupo. " + L.map(function (p) { return p.n + ": " + quien(p); }).join(". ")) + '">' +
      sectores(lleno, "vg-f") + sectores(medio, "vg-r") + sectores(L.map(nivelGrupo), "vg-g") + (sel ? sectores(L.map(function (p) { return nivelDe(p, sel); }), "vg-s") : "") +
      L.map(function (p, i) { return rotulo(p, punto(2 * Math.PI * i / n - Math.PI / 2, R + 14)); }).join("") + "</svg>" +
      '<p class="vg-ley"><span class="g">Grupo</span>' + (sel ? '<span class="s">' + esc(sel) + "</span>" : "") + "</p>";
  }

  function medidor(n, de) { return '<span class="vg-med" aria-hidden="true"><i style="width:' + (de ? Math.round(100 * n / de) : 0) + '%"></i></span>'; }

  function cara(m) { return m.pic ? '<img src="' + esc(m.pic) + '" alt="">' : '<b aria-hidden="true">' + esc(Array.from(m.nombre)[0] || "?") + "</b>"; }
  function celda(n, sel) { return "<td" + (sel ? ' class="s"' : "") + ">" + (n ? '<i class="vg-n' + n + '"></i><span class="vg-sr">' + (n > 1 ? "Sí" : "En parte") + "</span>" : "") + "</td>"; }
  /* Papeles por personaje. La cabecera de cada personaje es el botón que lo resalta. */
  function matriz(M, A, sel) {
    return '<div class="vg-caja" tabindex="0" role="region" aria-label="Papeles de cada personaje"><table class="vg-m"><thead><tr><th scope="col"><span class="vg-sr">Papel</span></th>' + M.map(function (m) {
      return '<th scope="col"><button type="button" data-eq-sel="' + esc(m.nombre) + '" aria-pressed="' + (m.nombre === sel) + '" title="' + esc(m.nombre + (m.clase ? ", " + m.clase : "")) + '">' + cara(m) + "<span>" + esc(m.nombre) + "</span></button></th>";
    }).join("") + "</tr></thead><tbody>" + A.papeles.map(function (p) {
      return '<tr><th scope="row">' + esc(p.n) + "<small>" + esc(p.t) + "</small></th>" + (p.quien.length ? M.map(function (m) { return celda(nivelDe(p, m.nombre), m.nombre === sel); }).join("") :
        '<td class="vg-nadie' + (p.base ? " no" : "") + '" colspan="' + M.length + '">Nadie</td>') + "</tr>";
    }).join("") + '</tbody></table></div><p class="vg-ley"><span><i class="vg-n2"></i>Lo cubre</span><span><i class="vg-n1"></i>En parte</span></p>';
  }

  function largo(m) { return Math.max(4, Math.min(100, Math.round(100 * m / TOPE_BONO))); }
  /* Una barra por habilidad, hasta el mejor bono del grupo; el punto es el del personaje resaltado. */
  function habilidades(A, sel) {
    return '<ul class="vg-h">' + A.hab.map(function (h) {
      var q = h.quien.filter(function (x) { return x.nombre === sel; })[0];
      return "<li><span>" + esc(h.n) + "</span>" + (h.quien.length ? '<span class="vg-b" aria-hidden="true"><i style="width:' + largo(h.quien[0].m) + '%"></i>' + (q ? '<b style="left:' + largo(q.m) + '%"></b>' : "") + "</span>" +
        "<small>" + h.quien.map(function (x) { return esc(x.nombre) + " " + signo(x.m); }).join(", ") + "</small>" : '<span class="vg-b" aria-hidden="true"></span><small class="no">Nadie</small>') + "</li>";
    }).join("") + "</ul>";
  }
  g.VISORGRUPO = { rueda: rueda, sector: sector, medidor: medidor, matriz: matriz, habilidades: habilidades };
})(typeof window !== "undefined" ? window : globalThis);
