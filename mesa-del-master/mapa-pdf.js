/* Crónicas D&D: un mapa de casillas en PDF a escala real, una pulgada (2,54 cm) por casilla, repartido en hojas.
     hojas(cols, filas, papel, vacia): cómo se reparte.   crea(d): los bytes.   La primera página es la de montaje.
   Caben 7 × 10 casillas tanto en A4 como en carta. Las hojas que serían solo roca no se imprimen.
   Usa pdfbase.js. Script normal (window.MAPAPDF), probado con node --test. */
(function (g) {
  "use strict";

  var PULGADA = 72, CORTO = 7, LARGO = 10, MAX = 80;
  var PAPEL = { a4: { t: "A4", w: 595.28, h: 841.89 }, carta: { t: "Carta", w: 612, h: 792 } };

  function letra(i) { return i < 26 ? String.fromCharCode(65 + i) : letra(Math.floor(i / 26) - 1) + letra(i % 26); }

  function reparte(cols, filas, nx, ny, vacia) {
    var L = [], x, y;
    for (y = 0; y < filas; y += ny) for (x = 0; x < cols; x += nx) {
      var h = { x: x, y: y, w: Math.min(nx, cols - x), h: Math.min(ny, filas - y), n: letra(y / ny) + (x / nx + 1) };
      if (!vacia || !vacia(h)) L.push(h);
    }
    return L;
  }
  /* En vertical o apaisado, lo que gaste menos papel. */
  function hojas(cols, filas, papel, vacia) {
    var P = PAPEL[papel] ? papel : "a4", V = reparte(cols, filas, CORTO, LARGO, vacia), H = reparte(cols, filas, LARGO, CORTO, vacia), ap = H.length < V.length, T = PAPEL[P];
    return { papel: P, apaisado: ap, ancho: ap ? T.h : T.w, alto: ap ? T.w : T.h, nx: ap ? LARGO : CORTO, ny: ap ? CORTO : LARGO, L: ap ? H : V };
  }

  /* Las puertas de una hoja: [x, y, 0 izquierda | 1 arriba, tipo], como en MUROS.lista. Una puerta en el corte sale en las dos hojas. */
  function puerta(D, X, Y, e) {
    var largo = PULGADA * 0.8, grueso = 9, a = e[3] === 3, x = X + e[0] * PULGADA, y = Y + e[1] * PULGADA;
    var c = e[2] ? [x + PULGADA * 0.1, y - grueso / 2, largo, grueso] : [x - grueso / 2, y + PULGADA * 0.1, grueso, largo];
    D.relleno(c[0], c[1], c[2], c[3], a ? 1 : 0.55);
    D.forma([[c[0], c[1]], [c[0] + c[2], c[1]], [c[0] + c[2], c[1] + c[3]], [c[0], c[1] + c[3]]], 1.2, 0);
  }
  function cuadricula(D, X, Y, w, h, gris) {
    for (var i = 0; i <= w; i++) D.linea(X + i * PULGADA, Y, X + i * PULGADA, Y + h * PULGADA, 0.5, gris);
    for (i = 0; i <= h; i++) D.linea(X, Y + i * PULGADA, X + w * PULGADA, Y + i * PULGADA, 0.5, gris);
  }
  function corte(D, X, Y, w, h) {
    [[X, -1], [X + w, 1]].forEach(function (a) { [[Y, -1], [Y + h, 1]].forEach(function (b) {
      D.linea(a[0] + a[1] * 3, b[0], a[0] + a[1] * 14, b[0], 0.6, 0); D.linea(a[0], b[0] + b[1] * 3, a[0], b[0] + b[1] * 14, 0.6, 0);
    }); });
  }

  function paginaMapa(d, R, h) {
    var D = g.PDFBASE.hoja(R.ancho, R.alto), X = (R.ancho - R.nx * PULGADA) / 2, Y = (R.alto - R.ny * PULGADA) / 2, W = h.w * PULGADA, H = h.h * PULGADA, f = d.foto && d.foto(h);
    if (f) D.imagen("Mapa", X, Y, W, H);
    if (d.rejilla) cuadricula(D, X, Y, h.w, h.h, 0.6);
    (d.muros || []).forEach(function (e) {
      if (e[0] < h.x || e[1] < h.y || e[0] > h.x + h.w - (e[2] ? 1 : 0) || e[1] > h.y + h.h - (e[2] ? 0 : 1)) return;
      var x = X + (e[0] - h.x) * PULGADA, y = Y + (e[1] - h.y) * PULGADA;
      if (e[3] === 1) { if (!f) D.linea(x, y, e[2] ? x + PULGADA : x, e[2] ? y : y + PULGADA, 5, 0); }
      else puerta(D, X, Y, [e[0] - h.x, e[1] - h.y, e[2], e[3]]);
    });
    corte(D, X, Y, W, H);
    D.texto(h.n, X, Y + H + 25, 11, { b: 1 });
    D.texto(d.nombre, X + 30, Y + H + 25, 8, { g: 0.3, w: 260 });
    return { dib: D.sale(), campos: [], fotos: f ? [{ n: "Mapa", w: f.w, h: f.h, b: f.b }] : [] };
  }

  function paginaMontaje(d, R) {
    var D = g.PDFBASE.hoja(R.ancho, R.alto), M = 40, y = M + 16, w = R.ancho - 2 * M, f = d.foto && d.foto({ x: 0, y: 0, w: d.cols, h: d.filas, todo: 1 });
    D.texto(d.nombre, M, y, 16, { b: 1, w: w });
    var T = [R.L.length + (R.L.length === 1 ? " hoja" : " hojas") + " de mapa. Imprime al 100 %, sin ajustar a la página: cada casilla mide 2,54 cm.", "Recorta por las marcas de las esquinas y une las hojas según este plano."];
    if (d.salas && d.salas.length) T.push("Esta página lleva los números de sala: es para quien dirige.");
    T.forEach(function (t) { y += 15; D.texto(t, M, y, 10, { w: w }); });
    y += 18; D.linea(M, y, M + PULGADA, y, 1, 0); D.linea(M, y - 4, M, y + 4, 1, 0); D.linea(M + PULGADA, y - 4, M + PULGADA, y + 4, 1, 0);
    D.texto("Compruébalo con una regla: esta línea mide 2,54 cm.", M + PULGADA + 10, y + 3.5, 9);
    y += 18;
    var c = Math.min(w / d.cols, (R.alto - M - y) / d.filas), X = (R.ancho - c * d.cols) / 2;
    if (f) D.imagen("Mapa", X, y, c * d.cols, c * d.filas);
    D.forma([[X, y], [X + c * d.cols, y], [X + c * d.cols, y + c * d.filas], [X, y + c * d.filas]], 0.8, 0.4);
    (d.muros || []).filter(function (e) { return e[3] > 1; }).forEach(function (e) {
      var x = X + e[0] * c, v = y + e[1] * c;
      D.linea(e[2] ? x + c * 0.1 : x, e[2] ? v : v + c * 0.1, e[2] ? x + c * 0.9 : x, e[2] ? v : v + c * 0.9, 3.5, 0.45);
    });
    (d.salas || []).forEach(function (r) {
      var x = X + (r.x + r.w / 2) * c, v = y + (r.y + r.h / 2) * c;
      D.ovalo(x, v, 9, 9, 1, 0); D.texto(String(r.n), x, v + 3.8, 11, { b: 1, c: 1 });
    });
    R.L.forEach(function (h) {
      var x = X + h.x * c, v = y + h.y * c, a = h.w * c, b = h.h * c;
      D.forma([[x, v], [x + a, v], [x + a, v + b], [x, v + b]], 1.4, 0);
      D.relleno(x + 1, v + 1, 20, 12, 1); D.texto(h.n, x + 11, v + 10.5, 9, { b: 1, c: 1 });
    });
    return { dib: D.sale(), campos: [], fotos: f ? [{ n: "Mapa", w: f.w, h: f.h, b: f.b }] : [] };
  }

  /* d: { nombre, cols, filas, papel, vacia, foto(h), rejilla, muros, salas }. foto devuelve { w, h, b } o null; con h.todo pide el mapa entero. */
  function crea(d) {
    var R = hojas(d.cols, d.filas, d.papel, d.vacia);
    if (R.L.length > MAX) throw new Error("Saldrían " + R.L.length + " hojas");
    return g.PDFBASE.crea({ ancho: R.ancho, alto: R.alto, paginas: [paginaMontaje(d, R)].concat(R.L.map(function (h) { return paginaMapa(d, R, h); })) });
  }

  function nombre(t) { return (String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "Mapa") + "-a-escala.pdf"; }

  g.MAPAPDF = { PAPEL: PAPEL, MAX: MAX, PULGADA: PULGADA, hojas: hojas, crea: crea, nombre: nombre };
})(typeof window !== "undefined" ? window : globalThis);
