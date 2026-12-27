/* Crónicas D&D: pinta en un lienzo la mazmorra de mazmorra.js, entera o un trozo, a cualquier tamaño de casilla.
     pinta(ctx, M, lado, { x, y, w, h, tinta }): el trozo en casillas; con «tinta», fondo claro para imprimir.   puertas(ctx, M, lado)
   La variedad de las losas sale de la posición, así que dos hojas contiguas casan. Script normal (window.MAZDIBUJO). */
(function (g) {
  "use strict";

  var COLOR = {
    s: { roca: "#1d1a18", raya: "#312c28", muro: "#0d0b0a", suelo: [92, 86, 78], junta: "rgba(20,17,14,.45)", agua: "rgba(48,40,32,.55)", cosa: "#8b8377" },
    c: { roca: "#17150f", raya: "#2b271d", muro: "#0b0a07", suelo: [104, 90, 70], junta: "rgba(30,24,14,.35)", agua: "rgba(46,92,112,.75)", cosa: "#6d6250" }
  };
  var CLARO = { roca: "#e4e1dc", raya: "#a9a49c", muro: "#1a1816", suelo: [250, 249, 246], junta: "rgba(60,55,50,.28)", agua: "rgba(120,140,150,.45)", cosa: "#cfcac2" };

  function ruido(x, y, n) { var h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(n + 13, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
  function tono(c, d) { return "rgb(" + c.map(function (v) { return Math.max(0, Math.min(255, Math.round(v + d))); }).join(",") + ")"; }
  function linea(k, x0, y0, x1, y1) { k.beginPath(); k.moveTo(x0, y0); k.lineTo(x1, y1); k.stroke(); }

  function roca(k, C, x, y, l) {
    k.strokeStyle = C.raya; k.lineWidth = l * 0.035;
    for (var i = 0; i < 3; i++) { var a = l * (0.15 + 0.7 * ruido(x, y, i)), b = l * (0.15 + 0.6 * ruido(x, y, i + 7)); linea(k, x * l + a - l * 0.12, y * l + b + l * 0.12, x * l + a + l * 0.12, y * l + b - l * 0.12); }
  }
  function losa(k, C, e, x, y, l, claro) {
    k.fillStyle = tono(C.suelo, (ruido(x, y, 1) - 0.5) * (claro ? 6 : 22)); k.fillRect(x * l, y * l, l + 0.5, l + 0.5);
    k.strokeStyle = C.junta; k.lineWidth = l * 0.03;
    if (e === "s") {
      k.strokeRect(x * l, y * l, l, l);
      if (ruido(x, y, 2) < 0.3) linea(k, (x + 0.5) * l, y * l, (x + 0.5) * l, (y + 1) * l); else if (ruido(x, y, 3) < 0.35) linea(k, x * l, (y + 0.5) * l, (x + 1) * l, (y + 0.5) * l);
    } else for (var i = 0; i < 3; i++) { k.beginPath(); k.arc((x + ruido(x, y, i + 20)) * l, (y + ruido(x, y, i + 30)) * l, l * (0.03 + 0.05 * ruido(x, y, i + 40)), 0, 7); k.stroke(); }
  }
  function mojada(k, C, e, x, y, l) {
    if (e === "c") { k.fillStyle = C.agua; k.fillRect(x * l, y * l, l + 0.5, l + 0.5); k.strokeStyle = "rgba(255,255,255,.28)"; k.lineWidth = l * 0.03; for (var i = 0; i < 2; i++) { var a = (x + 0.15 + 0.3 * ruido(x, y, i)) * l, b = (y + 0.3 + 0.4 * i) * l; linea(k, a, b, a + l * 0.4, b); } return; }
    k.lineWidth = l * 0.03;
    for (var j = 0; j < 5; j++) { var r = l * (0.08 + 0.09 * ruido(x, y, j + 50)), u = (x + 0.18 + 0.64 * ruido(x, y, j + 60)) * l, v = (y + 0.18 + 0.64 * ruido(x, y, j + 70)) * l; k.fillStyle = C.cosa; k.strokeStyle = C.muro; k.beginPath(); for (var q = 0; q < 5; q++) k.lineTo(u + r * Math.cos(q * 1.257 + j), v + r * Math.sin(q * 1.257 + j)); k.closePath(); k.fill(); k.stroke(); }
  }
  function columna(k, C, x, y, l) {
    k.fillStyle = "rgba(0,0,0,.25)"; k.beginPath(); k.arc((x + 0.55) * l, (y + 0.57) * l, l * 0.36, 0, 7); k.fill();
    k.fillStyle = C.cosa; k.strokeStyle = C.muro; k.lineWidth = l * 0.05; k.beginPath(); k.arc((x + 0.5) * l, (y + 0.5) * l, l * 0.34, 0, 7); k.fill(); k.stroke();
    k.beginPath(); k.arc((x + 0.5) * l, (y + 0.5) * l, l * 0.2, 0, 7); k.stroke();
  }
  function escalera(k, C, p, l) {
    for (var i = 0; i < 5; i++) { k.fillStyle = "rgba(0,0,0," + (0.12 + i * 0.15) + ")"; k.fillRect((p.x + 0.12) * l, (p.y + 0.1 + i * 0.16) * l, l * 0.76, l * 0.16); }
    k.strokeStyle = C.muro; k.lineWidth = l * 0.04; k.strokeRect((p.x + 0.12) * l, (p.y + 0.1) * l, l * 0.76, l * 0.8);
  }
  /* La sombra de la roca sobre el suelo y, encima, el canto del muro. */
  function canto(k, C, hay, x, y, l) {
    var L = [[0, -1, x, y, x + 1, y], [-1, 0, x, y, x, y + 1], [0, 1, x, y + 1, x + 1, y + 1], [1, 0, x + 1, y, x + 1, y + 1]].filter(function (d) { return !hay(x + d[0], y + d[1]); });
    k.fillStyle = "rgba(0,0,0,.2)";
    L.forEach(function (d) { if (d[1] < 0) k.fillRect(x * l, y * l, l, l * 0.2); else if (d[0] < 0) k.fillRect(x * l, y * l, l * 0.16, l); });
    k.strokeStyle = C.muro; k.lineWidth = l * 0.11; k.lineCap = "square";
    L.forEach(function (d) { linea(k, d[2] * l, d[3] * l, d[4] * l, d[5] * l); });
  }

  function pinta(k, M, l, o) {
    var P = M.plano, C = o && o.tinta ? CLARO : COLOR[M.e] || COLOR.s, T = { x: o && o.x || 0, y: o && o.y || 0, w: o && o.w || P[0].length, h: o && o.h || P.length }, L = [], x, y;
    function en(a, b) { return P[b] ? P[b][a] : undefined; }
    function hay(a, b) { var c = en(a, b); return c !== undefined && c !== "#"; }
    for (y = T.y - 1; y <= T.y + T.h; y++) for (x = T.x - 1; x <= T.x + T.w; x++) if (en(x, y) !== undefined) L.push([x, y, en(x, y)]); // una casilla de más por lado, para que los cantos casen
    k.save(); k.beginPath(); k.rect(0, 0, T.w * l, T.h * l); k.clip();
    k.fillStyle = C.roca; k.fillRect(0, 0, T.w * l, T.h * l); k.translate(-T.x * l, -T.y * l);
    L.forEach(function (c) { if (c[2] === "#") roca(k, C, c[0], c[1], l); });
    L.forEach(function (c) { if (c[2] !== "#") losa(k, C, M.e, c[0], c[1], l, C === CLARO); if (c[2] === "~") mojada(k, C, M.e, c[0], c[1], l); });
    escalera(k, C, M.ent, l);
    L.forEach(function (c) { if (c[2] !== "#") canto(k, C, hay, c[0], c[1], l); });
    L.forEach(function (c) { if (c[2] === "o") columna(k, C, c[0], c[1], l); });
    k.restore();
  }

  /* Las puertas van aparte: en el mapa son de muros.js, que las abre y las cierra. Aquí, solo para la vista previa. */
  function puertas(k, M, l) {
    k.lineCap = "butt"; k.lineWidth = l * 0.2; k.strokeStyle = "#c98a4b";
    Object.keys(M.mur).forEach(function (c) { var q = c.split(","), x = +q[0], y = +q[1]; if (q[2] === "n") linea(k, (x + 0.08) * l, y * l, (x + 0.92) * l, y * l); else linea(k, x * l, (y + 0.08) * l, x * l, (y + 0.92) * l); });
  }

  g.MAZDIBUJO = { pinta: pinta, puertas: puertas };
})(typeof window !== "undefined" ? window : globalThis);
