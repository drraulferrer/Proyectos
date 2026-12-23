/* Crónicas D&D: las figuras siguen a la historia. A partir de lo que narra el máster decide quién se mueve por el
   mapa, hasta qué casilla y por dónde, rodeando los muros pintados (terreno «w»).
   Primero manda la marca [MOVER: quién=columna,fila; …]. Si falta, se deduce de la narración: el grupo avanza hacia
   el rumbo del mapa y un PNJ se acerca al grupo o se aleja de él.
   Funciones puras sobre cuadricula.js: devuelven posiciones nuevas, nunca tocan el mapa. Script normal
   (window.MARCHA), probado con node --test. */
(function (g) {
  "use strict";

  var CQ = g.CUADRICULA, PASO = 6; // casillas que anda el grupo en un turno de narración: 9 m

  function plano(s) { return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim(); }
  function clave(x, y) { return x + "," + y; }

  /* ---------- qué dice el máster ---------- */

  function leer(texto) {
    var out = [], re = /\[MOVER:\s*([^\]]+)\]/gi, m;
    while ((m = re.exec(String(texto == null ? "" : texto)))) m[1].split(/[;\n]/).forEach(function (p) {
      var q = /^\s*(.+?)\s*[=:]\s*\(?\s*(\d{1,3})\s*[,x]\s*(\d{1,3})\s*\)?\s*$/.exec(p);
      if (q) q[1].split(/\s*,\s*|\s+y\s+/).filter(Boolean).forEach(function (n) { out.push({ quien: n.slice(0, 60), x: Math.max(0, +q[2] - 1), y: Math.max(0, +q[3] - 1) }); });
    });
    return out;
  }
  function esGrupo(n) { return /^(todo )?(el |los )?(grupo|todos|personajes|jugadores|aventureros)$/.test(plano(n)); }

  /* Verbos en la persona en que narra el máster: de vosotros para el grupo, en tercera para un PNJ o un personaje. */
  var GRUPO = /\b(avanzais|seguis (adelante|avanzando|caminando|andando|el|la|los|las|por|hacia|hasta)|continuais|caminais|andais|cruzais|atravesais|recorreis|entrais|salis (a|al|hacia|por)|subis|bajais|descendeis|ascendeis|correis|os adentrais|os internais|os acercais|os dirigis|os encaminais|os abris paso|llegais|alcanzais|el grupo (avanza|cruza|entra|sigue|camina|llega|se adentra|continua|sube|baja))\b/;
  var GUIA = /\b(os (guia|conduce|lleva|acompana|precede|indica el camino)|abre la marcha|(avanza|camina|entra|sigue) (con|junto a) (vosotros|el grupo))\b/;
  var ACERCA = /\b(se (os )?(acerca|aproxima|une)|viene (hacia|a) (vosotros|el grupo)|os (sigue|alcanza|sale al paso|corta el paso|aborda)|(corre|camina|avanza|va) hacia (vosotros|el grupo))\b/;
  var ALEJA = /\b(se (aleja|marcha|va|retira|escabulle)|huye|escapa|retrocede|sale corriendo|echa a correr)\b/;
  var AVANZA = /\b(avanza|cruza|camina|corre|se adelanta|se adentra|entra|sube|baja|atraviesa|sigue adelante)\b/;
  var DUDA = /(^|[^a-z])(si|cuando|antes de|podeis|podriais|quereis|para que|no|ni|sin que)\s/;
  var COMUN = { del: 1, las: 1, los: 1, una: 1, uno: 1, con: 1, por: 1, don: 1, dona: 1, senor: 1, senora: 1 };

  function nombrado(f, n) {
    var w = plano(n).replace(/\(.*?\)/g, "").split(/[^a-z0-9ñ]+/).filter(function (x) { return x.length > 2 && !COMUN[x]; })[0];
    return !!w && new RegExp("(^|[^a-z0-9])" + w + "($|[^a-z0-9])").test(f);
  }

  /* F: [{id, n}]. Devuelve si el grupo avanza y qué hace cada cual. Las preguntas, las condiciones y lo negado no cuentan. */
  function intuye(texto, F) {
    var out = { grupo: false, uno: {} };
    var t = String(texto == null ? "" : texto).replace(/\[[^\]]*\]/g, " ").replace(/^\s*(opciones|estado|colocaci[oó]n|para el m[aá]ster)\s*:.*$/gim, " ");
    (t.match(/[^.!?;\n]+[.!?;\n]?/g) || []).forEach(function (frase) {
      if (/\?/.test(frase) || /¿/.test(frase)) return;
      var f = plano(frase);
      if (!f || DUDA.test(f)) return;
      var quien = (Array.isArray(F) ? F : []).filter(function (x) { return nombrado(f, x.n); });
      if (GRUPO.test(f) || (quien.length && GUIA.test(f))) out.grupo = true;
      if (!quien.length) return;
      /* el sujeto es quien aparece antes */
      var w = quien.map(function (x) { return { x: x, i: f.indexOf(plano(x.n).split(" ")[0]) }; }).sort(function (a, b) { return a.i - b.i; })[0].x;
      if (GUIA.test(f)) out.uno[w.id] = "avanza";
      else if (ACERCA.test(f)) out.uno[w.id] = "acerca";
      else if (ALEJA.test(f)) out.uno[w.id] = "aleja";
      else if (AVANZA.test(f)) out.uno[w.id] = "avanza";
    });
    return out;
  }

  /* ---------- por dónde se pasa ---------- */

  function cabe(m, x, y, s, ocup) {
    var C = CQ.columnas(m), F = CQ.filas(m), T = m.ter || {};
    return CQ.bloque(x, y, s).every(function (q) { return q[0] >= 0 && q[1] >= 0 && q[0] < C && q[1] < F && T[clave(q[0], q[1])] !== "w" && !(ocup && ocup[clave(q[0], q[1])]); });
  }
  function vecinas(m, x, y, s) {
    var hex = CQ.esHex(m);
    return CQ.vecinas(m, x, y).filter(function (q) {
      if (!cabe(m, q[0], q[1], s) || (g.MUROS && !g.MUROS.pasa(m, x, y, q[0], q[1], s))) return false;
      return hex || q[0] === x || q[1] === y || (cabe(m, q[0], y, s) && cabe(m, x, q[1], s)); // no se corta la esquina de un muro
    });
  }
  /* Pasos desde una casilla a todas las que se alcanzan andando, en el orden en que se alcanzan. */
  function alcance(m, x, y, s) {
    var D = {}, Q = [[x, y]], i, j, V, d;
    D[clave(x, y)] = 0;
    for (i = 0; i < Q.length; i++) {
      d = D[clave(Q[i][0], Q[i][1])] + 1;
      V = vecinas(m, Q[i][0], Q[i][1], s);
      for (j = 0; j < V.length; j++) if (D[clave(V[j][0], V[j][1])] === undefined) { D[clave(V[j][0], V[j][1])] = d; Q.push(V[j]); }
    }
    return { D: D, L: Q };
  }
  function recta(m, a, b, q) {
    var p = CQ.centro(m, a[0], a[1]), r = CQ.centro(m, b[0], b[1]), c = CQ.centro(m, q[0], q[1]), l = Math.hypot(r.x - p.x, r.y - p.y) || 1;
    return Math.abs((r.x - p.x) * (p.y - c.y) - (p.x - c.x) * (r.y - p.y)) / l;
  }
  /* Casillas desde la figura (sin contarla) hasta el destino o lo más cerca que se llegue. De los caminos igual de cortos, el más recto. */
  function ruta(m, t, a) {
    var s = t.size || 1, A = alcance(m, t.x, t.y, s), fin = null, best = Infinity;
    A.L.forEach(function (q) { var c = CQ.centro(m, q[0], q[1]), b = CQ.centro(m, a.x, a.y), d = Math.hypot(c.x - b.x, c.y - b.y); if (d < best - 1e-6) { best = d; fin = q; } });
    if (!fin) return [];
    var ini = [t.x, t.y], P = [], q = fin, d = A.D[clave(q[0], q[1])];
    while (d > 0) {
      P.unshift(q);
      q = vecinas(m, q[0], q[1], s).filter(function (v) { return A.D[clave(v[0], v[1])] === d - 1; })
        .sort(function (u, v) { return recta(m, ini, fin, u) - recta(m, ini, fin, v); })[0];
      d--;
    }
    return P;
  }

  /* Un sitio para cada figura alrededor del destino, sin pisar a las que se quedan quietas ni saltar un muro. */
  function repartir(m, a, fichas) {
    var mov = {}, ocup = {}, out = [];
    fichas.forEach(function (t) { mov[t.id] = 1; });
    (m.tokens || []).forEach(function (t) { if (!mov[t.id]) CQ.bloque(t.x, t.y, t.size).forEach(function (q) { ocup[clave(q[0], q[1])] = 1; }); });
    fichas.slice().sort(function (p, q) { return (q.size || 1) - (p.size || 1) || CQ.pasos(m, p.x, p.y, a.x, a.y) - CQ.pasos(m, q.x, q.y, a.x, a.y); }).forEach(function (t) {
      var s = t.size || 1, R = ruta(m, t, a), c = R.length ? R[R.length - 1] : [t.x, t.y], L = alcance(m, c[0], c[1], s).L, i;
      for (i = 0; i < L.length && !cabe(m, L[i][0], L[i][1], s, ocup); i++);
      var q = L[i] || [t.x, t.y];
      CQ.bloque(q[0], q[1], s).forEach(function (b) { ocup[clave(b[0], b[1])] = 1; });
      out.push({ id: t.id, x: q[0], y: q[1] });
    });
    return out;
  }

  /* ---------- hacia dónde va la historia en este mapa ---------- */

  /* El que fija el máster o, si no hay, el lado del mapa más lejano al que se llega andando desde el grupo. */
  function rumbo(m, fichas) {
    if (m.rum && isFinite(m.rum.x) && isFinite(m.rum.y)) return { x: m.rum.x, y: m.rum.y };
    if (!fichas.length) return null;
    var C = CQ.columnas(m), F = CQ.filas(m), t = fichas[0], A = alcance(m, t.x, t.y, 1), best = null, bd = -1;
    [[C - 1, t.y], [0, t.y], [t.x, F - 1], [t.x, 0]].forEach(function (b) {
      var d = A.D[clave(b[0], b[1])];
      if (d !== undefined && d > bd) { bd = d; best = b; }
    });
    if (!best || bd < 2) best = A.L[A.L.length - 1];
    return { x: best[0], y: best[1] };
  }

  /* o: { grupo:[ids de los personajes], sigue:[ids de los PNJ que van con ellos], nombres:{id:nombre}, fijos:[ids recién colocados] }
     Devuelve { pasos:[{id,x,y,via}], rum }: rum es el rumbo calculado, para recordarlo, o null si no ha hecho falta. */
  function plan(m, texto, o) {
    var T = m.tokens || [], N = o.nombres || {}, fijo = {}, dest = {}, rum = null;
    (o.fijos || []).forEach(function (i) { fijo[i] = 1; });
    function con(L) { return T.filter(function (t) { return (L || []).indexOf(t.id) >= 0 && !fijo[t.id]; }); }
    function porNombre(n) {
      var k = plano(n), E = T.filter(function (t) { return N[t.id]; });
      return E.filter(function (t) { return plano(N[t.id]) === k; })[0] || E.filter(function (t) { return nombrado(k, N[t.id]); })[0] || null;
    }
    var pj = con(o.grupo), todos = con((o.grupo || []).concat(o.sigue || [])), ord = leer(texto);
    function junta(a, L) { L.forEach(function (t) { dest[t.id] = { a: a, g: clave(a.x, a.y) }; }); }
    function tramo(t, a, n) { var R = ruta(m, t, a); return R.length ? R[Math.min(n, R.length) - 1] : null; }

    if (ord.length) {
      if (pj.length) rum = rumbo(m, pj); // desde donde están antes de moverse: así, al cruzar el mapa, la historia no da la vuelta
      ord.filter(function (q) { return esGrupo(q.quien); }).forEach(function (q) { junta(q, todos); });
      ord.filter(function (q) { return !esGrupo(q.quien); }).forEach(function (q) { var t = porNombre(q.quien); if (t && !fijo[t.id]) dest[t.id] = { a: q, g: clave(q.x, q.y) }; });
    } else {
      var I = intuye(texto, T.filter(function (t) { return N[t.id]; }).map(function (t) { return { id: t.id, n: N[t.id] }; }));
      var quiere = I.grupo || Object.keys(I.uno).length;
      if (!quiere || !pj.length) return { pasos: [], rum: null };
      rum = rumbo(m, pj);
      var guia = pj.slice().sort(function (a, b) { return CQ.pasos(m, a.x, a.y, rum.x, rum.y) - CQ.pasos(m, b.x, b.y, rum.x, rum.y); })[0];
      var falta = CQ.pasos(m, guia.x, guia.y, rum.x, rum.y), q;
      if (I.grupo && falta > 1 && (q = tramo(guia, rum, PASO))) junta({ x: q[0], y: q[1] }, todos);
      T.forEach(function (t) {
        var que = I.uno[t.id], p;
        if (!que || fijo[t.id] || dest[t.id]) return;
        if (que === "acerca") p = [guia.x, guia.y];
        else if (que === "avanza") p = CQ.pasos(m, t.x, t.y, rum.x, rum.y) > 1 ? tramo(t, rum, PASO) : null;
        else {
          /* se va: de lo que alcanza en un turno, lo más lejos del grupo */
          var A = alcance(m, t.x, t.y, t.size || 1), bd = -1;
          A.L.forEach(function (c) { if (A.D[clave(c[0], c[1])] > PASO) return; var d = CQ.pasos(m, c[0], c[1], guia.x, guia.y); if (d > bd) { bd = d; p = c; } });
        }
        if (p) dest[t.id] = { a: { x: p[0], y: p[1] }, g: clave(p[0], p[1]) };
      });
    }

    /* Se reparte destino a destino; cada tanda ve dónde han quedado las anteriores. */
    var vivo = {}, k, grupos = [];
    for (k in m) vivo[k] = m[k];
    vivo.tokens = T.map(function (t) { return { id: t.id, x: t.x, y: t.y, size: t.size || 1 }; });
    T.forEach(function (t) { if (dest[t.id] && grupos.indexOf(dest[t.id].g) < 0) grupos.push(dest[t.id].g); });
    /* primero las órdenes de una sola figura, que piden una casilla concreta */
    function cuantas(h) { return T.filter(function (t) { return dest[t.id] && dest[t.id].g === h; }).length; }
    grupos.sort(function (a, b) { return cuantas(a) - cuantas(b); }).forEach(function (h) {
      var L = vivo.tokens.filter(function (t) { return dest[t.id] && dest[t.id].g === h; });
      var R = repartir(vivo, dest[L[0].id].a, L);
      vivo.tokens = vivo.tokens.map(function (t) { var r = R.filter(function (z) { return z.id === t.id; })[0]; return r ? { id: t.id, x: r.x, y: r.y, size: t.size } : t; });
    });
    var pasos = [];
    T.forEach(function (t, i) {
      var f = vivo.tokens[i];
      if (f.x === t.x && f.y === t.y) return;
      pasos.push({ id: t.id, x: f.x, y: f.y, via: [[t.x, t.y]].concat(ruta(m, t, f)) });
    });
    return { pasos: pasos, rum: rum };
  }

  /* ---------- dibujar el paseo ---------- */

  /* Casillas por las que se ve andar a la figura: el recorrido guardado si encaja con el cambio; si no, en línea recta. */
  function recorrido(m, via, antes, ahora) {
    var L = Array.isArray(via) ? via : [], n = L.length, i;
    if (n > 1 && L[n - 1][0] === ahora.x && L[n - 1][1] === ahora.y) for (i = n - 2; i >= 0; i--) if (L[i][0] === antes.x && L[i][1] === antes.y) return L.slice(i);
    return [[antes.x, antes.y], [ahora.x, ahora.y]];
  }
  /* El punto a una fracción u (0 a 1) de una línea de puntos. */
  function punto(P, u) {
    var L = [], tot = 0, i, d;
    for (i = 1; i < P.length; i++) { d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); L.push(d); tot += d; }
    if (u <= 0) return P[0];
    if (u >= 1 || !tot) return P[P.length - 1];
    d = u * tot;
    for (i = 0; i < L.length && d > L[i]; i++) d -= L[i];
    var k = L[i] ? d / L[i] : 0, a = P[i], b = P[i + 1];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  }

  var AVISO = "MOVIMIENTO DE LAS FIGURAS: las figuras de los personajes y de los PNJ siguen a la historia sobre el mapa. Cuando en tu narración alguien cambie de sitio sin salir de este mapa, termina con una línea exactamente así: " +
    "[MOVER: Grupo=columna,fila; Nombre=columna,fila]. «Grupo» mueve a todos los personajes y a quien los acompaña. Parte de la casilla donde está cada figura y llévalas hacia donde va la historia: la puerta, el altar, la persona con la que hablan. " +
    "Mueve también a los PNJ que se acercan, guían, vigilan o se van. No incluyas a quien se queda quieto, no muevas a los personajes a donde los jugadores no han decidido ir y no uses esta marca en combate.";

  g.MARCHA = { PASO: PASO, AVISO: AVISO, leer: leer, esGrupo: esGrupo, intuye: intuye, ruta: ruta, repartir: repartir, rumbo: rumbo, plan: plan, recorrido: recorrido, punto: punto };
})(typeof window !== "undefined" ? window : globalThis);
