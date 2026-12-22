/* El códice ilustrado en la app de los jugadores (solo historias +18): lista con láminas, filtros y lo que lleva su personaje.
   Módulo puro: devuelve HTML ya escapado. Pruebas en servidor/picante.test.mjs. */
(function (g) {
  "use strict";
  var MAX = 40, MAX_TXT = 300;
  function arr(v) { return Array.isArray(v) ? v : []; }

  /* Lo que no está en el códice y también se juega (lo de siempre y lo que ha creado la mesa), recortado para publicarlo. */
  function propias(C, p) {
    var o = {};
    ["pox", "pos"].forEach(function (k) {
      var L = arr(p && p[k]).filter(function (x, i, T) {
        return Array.isArray(x) && x[0] && !C[k].some(function (y) { return y.n === x[0]; }) && T.findIndex(function (y) { return Array.isArray(y) && y[0] === x[0]; }) === i;
      }).slice(0, MAX).map(function (x) { return [String(x[0]).slice(0, 60), String(x[1] || "").slice(0, MAX_TXT)]; });
      if (L.length) o[k] = L;
    });
    return o.pox || o.pos ? o : null;
  }
  function plano(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function lista(C, st, mio, casa, esc) {
    var pox = st.v !== "pos", k = pox ? "pox" : "pos", M = arr(mio && mio[pox ? "e" : "p"]), q = plano(st.q).trim();
    var propio = arr(casa && casa[k]).filter(function (x) { return Array.isArray(x) && !st.g && (!q || plano(x.join(" ")).indexOf(q) >= 0); })
      .map(function (x) { return { n: String(x[0]), x: String(x[1] || ""), casa: true }; });
    var L = C.busca(k, st.q, st.g).concat(propio).filter(function (o) { return !st.mio || M.indexOf(o.n) >= 0; });
    if (!L.length) return '<li class="cj-no">' + (st.mio && !st.q ? (pox ? "Tu personaje no tiene ninguna." : "Tu personaje todavía no ha aprendido ninguna.") : "Nada con esa búsqueda.") + "</li>";
    return L.map(function (o) {
      return '<li>' + (o.img ? '<button type="button" class="cj-im" data-cj-im="' + esc(o.img) + '" data-n="' + esc(o.n) + '" aria-label="Ampliar la lámina de ' + esc(o.n) + '"><img src="' + esc(o.img) + '" alt="" width="120" height="120" loading="lazy"></button>' : "") +
        '<div><h3>' + esc(o.n) + '</h3><p class="sub">' + esc(o.casa ? "De la casa" : pox ? o.pueblo : o.t) + (M.indexOf(o.n) >= 0 ? ' <span class="badge ' + (pox ? "pause" : "ok") + '">' + (pox ? "Lo tienes" : "La sabes") + "</span>" : "") + "</p><p>" + esc(mayus(o.x) + (/[.!?…]$/.test(o.x) ? "" : ".")) + "</p>" +
        (pox && !o.casa ? "<p><b>En combate:</b> " + esc(C.EFECTO[o.ef]) + ".</p><p><b>Remedio:</b> " + esc(o.cura) + "</p>" : "") + (o.como ? "<p><b>Cómo se hace:</b> " + esc(o.como) + "</p>" : "") + (!pox && o.b ? "<p><b>En un lance:</b> " + (o.b > 0 ? "+" + o.b : "−" + -o.b) + " a la tirada.</p>" : "") + "</div></li>";
    }).join("");
  }
  function mayus(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  /* Lo que cambian en la hoja las enfermedades que lleva. Dos del mismo tipo no se suman, igual que en el combate. */
  function estado(C, N) {
    var L = arr(N).map(function (n) { return C.pox.filter(function (o) { return o.n === n; })[0] || { n: String(n), x: "", ef: "", cura: "" }; });
    var hay = function (ef) { return L.some(function (o) { return o.ef === ef; }); };
    return { ac: hay("ac") ? -2 : 0, save: hay("save") ? -2 : 0, dis: hay("dis"), adv: hay("adv"), L: L };
  }

  g.CODICEJUG = { estado: estado, propias: propias, lista: lista };
})(window);
