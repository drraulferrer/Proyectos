/* Crónicas D&D: contar repeticiones y segundos a partir de los 33 puntos del cuerpo que da el detector de posturas.
   No toca la cámara ni la pantalla: recibe puntos en metros (y hacia abajo) con su hora y devuelve un estado nuevo. Probado con poses inventadas. */
(function (g) {
  "use strict";

  /* recorrido de partida, en grados: [en reposo, en el esfuerzo] */
  var RANGO = {
    sentadillas: { pie: [170, 100], apoyo: [170, 115], silla: [95, 150] },
    flexiones: { pie: [160, 95], apoyo: [160, 100], silla: [80, 150] },
    marcha: { pie: [170, 120], apoyo: [170, 130], silla: [100, 78] }
  };
  var RITMO = { sentadillas: 700, flexiones: 700, marcha: 250 };
  var GESTOS = { izq: "Levanta la mano izquierda", der: "Levanta la mano derecha", dos: "Levanta las dos manos" };
  var LENTO = 160, DESPACIO = "Este móvil va justo: sube las rodillas más despacio."; // ms entre imágenes a partir de los que se pierden pasos
  var VE = 0.5, SUBE = 0.7, BAJA = 0.3, GESTO_MS = 300;
  var CUERPO = "Que se vea tu cuerpo entero.", PIES = "No te veo los pies: aleja el móvil o inclínalo.";
  var VP = 0.3; // para piernas y pies basta con menos: el detector los sitúa bien aunque dude

  function dif(a, b) { return [a.x - b.x, a.y - b.y, a.z - b.z]; }
  function largo(v) { return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); }
  function angulo(a, o, b) {
    var u = dif(a, o), v = dif(b, o), d = largo(u) * largo(v);
    if (!d) return 180;
    return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / d))) * 180 / Math.PI;
  }
  function seVe(L, I) { return I.every(function (i) { return L[i] && L[i].visibility >= VE; }); }
  /* de los dos lados, el que mejor se ve; null si no se ve ninguno */
  function lado(L, I) {
    var D = I.map(function (i) { return i + 1; }), s = function (X) { return X.reduce(function (n, i) { return n + (L[i] ? L[i].visibility : 0); }, 0); };
    var X = s(I) >= s(D) ? I : D;
    return seVe(L, X) ? X : null;
  }
  /* inclinación del cuerpo, del hombro al tobillo: 0 de pie, 90 tumbado */
  function inclina(L, h, t) { var v = dif(L[t], L[h]); return Math.atan2(Math.sqrt(v[0] * v[0] + v[2] * v[2]), Math.abs(v[1])) * 180 / Math.PI; }

  /* De frente, la cámara apenas aprecia cuánto se dobla una rodilla, pero sí cuánto baja la cadera o sube la rodilla. Por eso, de pie, se mide
     la altura comparada con la que se tiene estirado (R) y se pasa a los grados que le corresponden. */
  function ve(L, i) { return !!L[i] && L[i].visibility >= VP; }
  function alturas(L) {
    var D = [0, 1].filter(function (i) { return ve(L, 23 + i) && ve(L, 25 + i); }), T = D.filter(function (i) { return ve(L, 27 + i); });
    return { cadera: D.length > 0, muslos: D.length === 2 ? D.map(function (i) { return L[25 + i].y - L[23 + i].y; }) : null,
      alto: T.length ? Math.max.apply(null, T.map(function (i) { return L[27 + i].y - L[23 + i].y; })) : null }; // la pierna más estirada: bajan las dos o no cuenta
  }
  /* Lo que se mide estirado, { v: medida, a: la de la imagen anterior }. Sube enseguida si se quedó corta y baja poco a poco, solo cerca de estar
     de pie y si no está bajando: si no, se iría con quien empieza una sentadilla. k: con el brazo levantado del gesto se mide algo más alto, y hasta la
     primera repetición se corrige más deprisa. */
  function ajusta(r, x, k) {
    if (!(x > 0)) return r;
    var v = r.v, baja = x < r.a * 0.998;
    return { a: x, v: !v ? x : x > v || k === 1 ? v + (x - v) * 0.3 : x > v * 0.9 && !baja ? v + (x - v) * k : v };
  }
  function referencia(R, H, k) { return { alto: ajusta(R.alto, H.alto, k), muslo: H.muslos ? H.muslos.map(function (m, i) { return ajusta(R.muslo[i], m, k); }) : R.muslo }; }
  function grados(x) { return x * 180 / Math.PI; }
  /* de pie nadie mide siempre lo mismo: hasta un 1,5 % menos cuenta como estirado, y en el fondo no se regala nada */
  function holgura(r) { return r + 0.015 * Math.max(0, Math.min(1, (r - 0.85) / 0.1)); }
  function porAltura(ej, H, R) {
    if (ej === "marcha") return H.muslos && R.muslo[0].v && R.muslo[1].v ? H.muslos.map(function (m, i) { return 180 - grados(Math.acos(Math.max(-1, Math.min(1, m / R.muslo[i].v / 0.97)))); }) : null;
    return H.alto !== null && R.alto.v ? [2 * grados(Math.asin(Math.max(0, Math.min(1, holgura(H.alto / R.alto.v)))))] : null;
  }
  function deAltura(c) { return c.mov !== "silla" && (c.ej === "sentadillas" || c.ej === "marcha"); }

  /* A quién se mira si se ve a más de una persona: a la que ocupa más, si las otras quedan claramente detrás o son ella misma vista dos veces. -1: no está claro. */
  function principal(planos) {
    if (!planos || !planos.length) return -1;
    var M = planos.map(function (L, i) { var x = (L[11].x + L[12].x) / 2, y = (L[11].y + L[12].y) / 2, u = (L[23].x + L[24].x) / 2, v = (L[23].y + L[24].y) / 2; return { i: i, x: (x + u) / 2, y: (y + v) / 2, t: Math.sqrt((x - u) * (x - u) + (y - v) * (y - v)) }; });
    M.sort(function (a, b) { return b.t - a.t; });
    return M.slice(1).every(function (o) { return o.t < M[0].t * 0.7 || Math.abs(o.x - M[0].x) + Math.abs(o.y - M[0].y) < M[0].t * 0.4; }) ? M[0].i : -1;
  }

  /* las señales del ejercicio en grados, una por extremidad que cuenta; null si no se ve lo que hace falta */
  function senal(ej, mov, L) {
    var X;
    if (ej === "sentadillas") { X = lado(L, [23, 25, 27]); return X && [angulo(L[X[0]], L[X[1]], L[X[2]])]; }
    if (ej === "marcha") return seVe(L, [11, 12, 23, 24, 25, 26]) ? [angulo(L[11], L[23], L[25]), angulo(L[12], L[24], L[26])] : null;
    X = lado(L, mov === "pie" ? [11, 13, 15, 27] : [11, 13, 15]);
    if (!X) return null;
    return mov === "pie" && inclina(L, X[0], X[3]) < 50 ? [] : [angulo(L[X[0]], L[X[1]], L[X[2]])];
  }
  function sostiene(mov, L) {
    var X;
    if (mov === "silla") { X = lado(L, [11, 13, 15, 23]); if (!X) return null; var a = angulo(L[X[3]], L[X[0]], L[X[2]]); return a >= 65 && a <= 120 && angulo(L[X[0]], L[X[1]], L[X[2]]) >= 145; }
    X = lado(L, [11, 23, 25, 27]); if (!X) return null;
    var i = inclina(L, X[0], X[3]);
    return angulo(L[X[0]], L[X[1]], L[X[2]]) >= 150 && (mov === "pie" ? i >= 50 : i >= 12 && i < 75);
  }
  function hace(gesto, L) {
    if (!seVe(L, [0, 15, 16])) return false;
    var i = L[15].y < L[0].y, d = L[16].y < L[0].y;
    return gesto === "izq" ? i && !d : gesto === "der" ? d && !i : i && d;
  }

  function crear(ej, mov, o) {
    o = o || {};
    var G = Object.keys(GESTOS);
    return { ej: ej, mov: mov, calibra: o.calibra === true, rango: o.rango || (RANGO[ej] ? RANGO[ej][mov] : null), gesto: o.gesto || G[Math.floor(Math.random() * G.length)],
      fase: "gesto", cual: 0, R: { alto: { v: 0, a: 0 }, muslo: [{ v: 0, a: 0 }, { v: 0, a: 0 }] }, t: 0, dt: 66, ini: 0, desde: 0, n: 0, ult: 0, aviso: "", bien: false, P: [], L: [{ alto: 0, piso: 1 }, { alto: 0, piso: 1 }] };
  }
  function con(c, x) { return Object.assign({}, c, x); }

  function pasoGesto(c, L, t) {
    if (deAltura(c)) c = con(c, { R: referencia(c.R, alturas(L), 1) });
    if (!hace(c.gesto, L)) return con(c, { t: t, desde: 0, aviso: "" });
    if (!c.desde) return con(c, { t: t, desde: t, aviso: "" });
    return t - c.desde < GESTO_MS ? con(c, { t: t }) : con(c, { t: t, fase: "cuenta", ini: t, aviso: "Adelante." });
  }
  function pasoSostiene(c, L, t) {
    var s = sostiene(c.mov, L);
    if (s === null) return con(c, { t: t, bien: false, aviso: CUERPO });
    // solo suma el tiempo entre dos imágenes seguidas en postura, y un parón del vídeo no regala segundos
    return con(c, { t: t, bien: s, n: s && c.bien ? c.n + Math.min(t - c.t, 500) / 1000 : c.n, aviso: s ? "" : "Vuelve a la postura y la cuenta sigue." });
  }
  function pasoRepite(c, L, t) {
    var H = deAltura(c) ? alturas(L) : null, R = H ? referencia(c.R, H, c.n ? 0.05 : 0.15) : c.R, S = H ? porAltura(c.ej, H, R) : senal(c.ej, c.mov, L);
    if (!S) return con(c, { t: t, aviso: H && H.cadera && c.ej === "sentadillas" ? PIES : CUERPO });
    if (!S.length) return con(c, { t: t, aviso: "Ponte en posición y la cuenta empieza." });
    // media de lo que tarda cada imagen: un parón suelto no cuenta como móvil lento
    var dt = c.dt + (Math.min(t - c.t, 1000) - c.dt) * 0.2;
    var sube = c.calibra ? 0.45 : SUBE, n = c.n, ult = c.ult, aviso = c.aviso, P = c.P;
    var Q = c.L.map(function (x, i) {
      if (S[i] === undefined) return x;
      var p = (S[i] - c.rango[0]) / (c.rango[1] - c.rango[0]), alto = Math.max(x.alto, p), piso = x.alto ? x.piso : Math.min(x.piso, p);
      if (p > BAJA) return { alto: alto, piso: piso };
      if (alto >= sube && t - ult >= RITMO[c.ej]) { n++; ult = t; aviso = ""; P = P.concat([[piso, alto]]); return { alto: 0, piso: p }; }
      if (alto >= sube) { if (c.ej !== "marcha") aviso = "Más despacio, sin prisa."; /* en la marcha suele ser la otra pierna, que el detector arrastra */ return { alto: 0, piso: p }; }
      if (alto > 0.45) aviso = c.ej === "marcha" ? "Casi, sube un poco más la rodilla." : c.mov === "silla" ? "Casi, estira un poco más." : "Casi, baja un poco más.";
      return { alto: 0, piso: Math.min(piso, p) };
    });
    if (c.ej === "marcha" && dt > LENTO) aviso = DESPACIO; else if (aviso === DESPACIO) aviso = "";
    return con(c, { t: t, R: R, dt: dt, n: n, ult: ult, aviso: aviso, P: P, L: Q });
  }
  /* poses: una lista de puntos por persona que se ve, en metros; planos: las mismas en la imagen, para saber quién está delante */
  function paso(c, poses, t, planos) {
    if (!poses || !poses.length) return con(c, { t: t, bien: false, desde: 0, aviso: CUERPO });
    var i = poses.length > 1 ? principal(planos) : 0;
    if (i < 0) return con(c, { t: t, cual: -1, bien: false, desde: 0, aviso: "Hay otra persona a tu altura: que se vea a una persona sola." });
    return (c.fase === "gesto" ? pasoGesto : c.ej === "plancha" ? pasoSostiene : pasoRepite)(con(c, { cual: i }), poses[i], t);
  }

  function medio(L) { var O = L.slice().sort(function (a, b) { return a - b; }); return O[Math.floor(O.length / 2)]; }
  function calibrado(c) {
    if (c.ej === "plancha") return { n: Math.floor(c.n), rango: null };
    if (c.P.length < 2) return { n: c.n, rango: null };
    var r = c.rango, a = function (p) { return Math.round(Math.max(0, Math.min(180, r[0] + p * (r[1] - r[0])))); };
    return { n: c.n, rango: [a(medio(c.P.map(function (x) { return x[0]; }))), a(medio(c.P.map(function (x) { return x[1]; })))] };
  }

  g.ACTIVO_POSE = { GESTOS: GESTOS, RANGO: RANGO, crear: crear, paso: paso, principal: principal, calibrado: calibrado };
})(typeof window !== "undefined" ? window : globalThis);
