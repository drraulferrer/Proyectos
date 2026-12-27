/* Crónicas D&D: las hojas de mesa del libro de la aventura (libro.js). Salen de lo que el libro ya guarda, sin motor de
   IA, así que valen también para los libros de la biblioteca:
   - la hoja de combate, con cada enemigo de las marcas [COMBATE:] de la escena, sus cifras del apéndice de criaturas,
     una casilla por punto de golpe para tachar y los asaltos;
   - las fichas para recortar, de 25 mm (la casilla del mapa impreso a escala real) y de 38 mm las de las criaturas
     grandes, cuyo tamaño apunta conTamano() con el bestiario; llevan la misma letra y número que
     lleva cada enemigo en la hoja de combate;
   - la hoja de seguimiento, para escribir a lápiz: escenas con su objetivo, ayudas entregadas, personajes, objetos,
     pistas y botín;
   - «Cómo usar esta aventura», que explica solo las piezas que ese libro trae, con la lista de qué preparar.
   Funciones puras que devuelven HTML escapado: script normal (window.LIBROMESA), probado con node --test. */
(function (g) {
  "use strict";

  var TOPE_Q = 12, TOPE_POR = 8, TOPE_FICHAS = 48, TOPE_PG = 100, ASALTOS = 8, LINEAS_PISTAS = 8, LINEAS_NOTAS = 6;
  var MM = 25, MM_GRANDE = 38, GRANDE = /^(?:grande|enorme|gargantuesc[oa]|large|huge|gargantuan)$/, COL_NOMBRE = 0, COL_TAMANO = 3;

  function arr(x) { return Array.isArray(x) ? x : []; }
  function txt(x) { return typeof x === "string" ? x : ""; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : d; }
  function llano(s) { return txt(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim(); }
  function palabras(s) { return llano(s).split(/[^a-z0-9]+/).filter(Boolean); }
  /* El nombre sin plurales, para casar «goblins» con «Goblin» y «lobos huargos» con «Lobo huargo». */
  function raiz(s) { return palabras(s).map(function (w) { return w.length > 3 ? w.replace(/(?:es|s)$/, "") : w; }).join(" "); }
  function sgn(n) { n = num(n, 0); return (n >= 0 ? "+" : "") + n; }
  function plural(n, uno, varios) { return n + " " + (n === 1 ? uno : varios); }

  /* Lo que dice una marca [COMBATE: …]: «Goblin x 3, 2 lobos y un ogro» son tres tipos con su cantidad. */
  function enemigos(marca) {
    return txt(marca).split(/\s*(?:,|;|\+|\sy\s)\s*/).map(function (raw) {
      var q = /(?:x|×|\*)\s*(\d+)\s*$/i.exec(raw) || /^(\d+)\s+/.exec(raw);
      var n = raw.replace(/\s*(?:x|×|\*)\s*\d+\s*$/i, "").replace(/^\d+\s+/, "").trim();
      return { n: n, q: Math.max(1, Math.min(TOPE_Q, q ? parseInt(q[1], 10) : 1)) };
    }).filter(function (f) { return f.n; });
  }

  /* Qué criatura del apéndice es la que nombra una marca: el mismo nombre, en singular o en plural. */
  function criatura(n, mons) {
    var r = raiz(n);
    return arr(mons).filter(function (m) { return m && raiz(m.n) === r; })[0] || null;
  }

  /* Los combates del libro, uno por escena que los tenga: [{ e, t, foes:[{ n, q, m }] }]. Si un tipo sale en dos marcas
     de la misma escena, cuenta la mayor cantidad. */
  function combates(b) {
    var mons = arr(b && b.mons);
    return arr(b && b.secs).map(function (s, i) {
      var F = [];
      arr(s && s.cmb).forEach(function (marca) {
        enemigos(marca).forEach(function (f) {
          var m = criatura(f.n, mons), n = m ? txt(m.n) : f.n, ya = F.filter(function (x) { return raiz(x.n) === raiz(n); })[0];
          if (ya) ya.q = Math.max(ya.q, f.q); else F.push({ n: n, q: f.q, m: m });
        });
      });
      return { e: i + 1, t: txt(s && s.t), foes: F };
    }).filter(function (c) { return c.foes.length; });
  }

  /* Las letras con las que puede firmar un nombre, de la más corta a la más larga: las iniciales y, si están cogidas,
     el arranque de la primera palabra. */
  var HUECA = /^(?:de|del|la|el|los|las|y|a|en)$/;
  function candidatas(n) {
    var W = palabras(n), S = W.filter(function (w) { return !HUECA.test(w); }), P = S.length ? S : W, o = [];
    if (!P.length) return ["X"];
    o.push(P.map(function (w) { return w[0]; }).join("").slice(0, 3).toUpperCase());
    for (var i = 2; i <= Math.min(4, P[0].length); i++) o.push(P[0][0].toUpperCase() + P[0].slice(1, i));
    return o;
  }
  function reparte(n, usadas) {
    var C = candidatas(n), k = C.filter(function (c) { return !usadas[c]; })[0], i = 2;
    while (!k) { if (!usadas[C[0] + i]) k = C[0] + i; i++; }
    usadas[k] = 1; return k;
  }

  /* Cada tipo de enemigo, en el orden en que sale, con la mayor cantidad que coincide en un combate. Las criaturas del
     apéndice que no constan en ninguna marca cuentan una vez. */
  function tipos(b) {
    var T = [];
    function mete(n, q, m) { var ya = T.filter(function (x) { return raiz(x.n) === raiz(n); })[0]; if (ya) ya.q = Math.max(ya.q, q); else if (txt(n).trim()) T.push({ n: n, q: q, m: m }); }
    combates(b).forEach(function (c) { c.foes.forEach(function (f) { mete(f.n, f.q, f.m); }); });
    arr(b && b.mons).forEach(function (m) { if (m) mete(txt(m.n), 1, m); });
    return T;
  }

  /* La letra de cada tipo de enemigo, por su nombre en llano. */
  function claves(b) {
    var usadas = {}, K = {};
    tipos(b).forEach(function (t) { K[llano(t.n)] = reparte(t.n, usadas); });
    return K;
  }
  function clave(K, n, i, q) { return (K[llano(n)] || "?") + (q > 1 ? i + 1 : ""); }

  /* Una criatura grande, enorme o gargantuesca no cabe en una casilla: su ficha es la de 38 mm. */
  function grande(tam) { return GRANDE.test(llano(tam)); }

  /* El libro trae en tam el tamaño que cada criatura tenía en la historia; los libros antiguos no lo guardaban. Esta
     copia se lo apunta a las que no lo traen con el de la primera fila que se llame igual (filas con el formato de
     data/srd-monstruos.json: nombre en la columna 0 y tamaño en la 3). La que no sale en ninguna se queda sin tamaño
     y su ficha mide una casilla. */
  function conTamano(b, filas) {
    var F = arr(filas).filter(Array.isArray);
    b = b || {};
    if (!Array.isArray(b.mons) || !F.length) return b;
    return Object.assign({}, b, { mons: b.mons.map(function (m) {
      if (!m || txt(m.tam)) return m;
      var k = llano(m.n), r = F.filter(function (x) { return llano(x[COL_NOMBRE]) === k; })[0], tam = r && txt(r[COL_TAMANO]);
      return tam ? Object.assign({}, m, { tam: tam }) : m;
    }) });
  }

  /* Las fichas del libro: una por ejemplar de cada enemigo y una por personaje con retrato. */
  function fichas(b) {
    var K = claves(b), usadas = {}, F = [];
    Object.keys(K).forEach(function (n) { usadas[K[n]] = 1; });
    tipos(b).forEach(function (t) {
      var q = Math.min(TOPE_POR, t.q), src = t.m && txt(t.m.src);
      for (var i = 0; i < q; i++) F.push({ k: clave(K, t.n, i, t.q), n: t.n, src: src || "", de: "criatura", mm: grande(t.m && t.m.tam) ? MM_GRANDE : MM });
    });
    arr(b && b.pnj).forEach(function (p) { if (p && txt(p.src) && txt(p.name).trim()) F.push({ k: reparte(p.name, usadas), n: p.name, src: p.src, de: "personaje", mm: MM }); });
    return F.slice(0, TOPE_FICHAS);
  }

  /* n casillas para tachar, en grupos de cinco que no se parten al cambiar de renglón. */
  function casillas(n) {
    var o = "", G = Math.ceil(Math.max(0, num(n, 0)) / 5);
    for (var i = 0; i < G; i++) o += '<span class="lb-g5">' + new Array(Math.min(5, n - i * 5) + 1).join('<i class="lb-cas"></i>') + "</span>";
    return o;
  }
  function circulos(n) { var o = ""; for (var i = 0; i < n; i++) o += '<i class="lb-red"></i>'; return o; }
  var RAYA = '<i class="lb-raya"></i>', RAYA_LARGA = '<i class="lb-raya lb-larga"></i>';
  function pgDe(m) { var q = /\d+/.exec(String(m && m.pg != null ? m.pg : "")); return q ? parseInt(q[0], 10) : 0; }

  function titulo(e, t) { return "Escena " + e + (!t || /^Escena \d+$/.test(t) ? "" : ": " + esc(t)); }

  /* Un tipo de enemigo en la hoja de combate: sus cifras y una línea por ejemplar. */
  function filaEnemigo(f, K) {
    var m = f.m, pg = pgDe(m), o = '<div class="lb-foe"><p class="lb-foe-t"><b>' + esc(f.n) + "</b> · ";
    o += m ? "CA " + esc(m.ca) + (m.dmg ? " · " + sgn(m.atq) + " al ataque, " + esc(m.dmg) + " de daño" + (num(m.num, 1) > 1 ? " (×" + num(m.num, 1) + ")" : "") : "") : "CA " + RAYA + " · ataque " + RAYA;
    o += " · iniciativa " + RAYA + "</p>";
    for (var i = 0; i < f.q; i++) {
      o += '<p class="lb-foe-u"><b>' + esc(clave(K, f.n, i, f.q)) + '</b><span class="lb-pg">PG' + (pg ? " " + pg : "") + "</span>" + (pg && pg <= TOPE_PG ? casillas(pg) : RAYA_LARGA) + "</p>";
    }
    return o + "</div>";
  }

  function hojaCombate(b) {
    var C = combates(b), K = claves(b);
    if (!C.length) return "";
    return '<section class="lb-atlas lb-mesa"><h2>Hoja de combate</h2><p class="lb-rol">Tacha una casilla por cada punto de golpe que pierda un enemigo y un círculo al acabar cada asalto. La letra de cada enemigo es la de su ficha.</p>' +
      C.map(function (c) {
        return '<div class="lb-cmb"><h3>' + titulo(c.e, c.t) + "</h3>" + c.foes.map(function (f) { return filaEnemigo(f, K); }).join("") + '<p class="lb-asaltos"><b>Asaltos</b> ' + circulos(ASALTOS) + "</p></div>";
      }).join("") + "</section>";
  }

  function hojaFichas(b) {
    var F = fichas(b), vistos = {}, L = [];
    if (!F.length) return "";
    F.forEach(function (f) { var k = f.k.replace(/\d+$/, "") || f.k; if (!vistos[k + "|" + f.n]) { vistos[k + "|" + f.n] = 1; L.push("<b>" + esc(f.de === "criatura" ? k : f.k) + "</b> " + esc(f.n)); } });
    return '<section class="lb-atlas lb-mesa"><h2>Fichas para recortar</h2><p class="lb-rol">Cada ficha mide ' + MM + " mm, lo que una casilla del mapa impreso a escala real." +
      (F.some(function (f) { return f.mm > MM; }) ? " Las de " + MM_GRANDE + " mm son criaturas grandes, que ocupan cuatro casillas o más." : "") +
      " Recorta por la línea de puntos y pégalas sobre cartón o sobre una moneda. Las de borde dorado son personajes.</p>" +
      '<div class="lb-recorte">' + F.map(function (f) {
        return '<span class="lb-ficha lb-de-' + f.de + (f.mm > MM ? " lb-f38" : "") + (f.src ? "" : " lb-sin") + '">' + (f.src ? '<img src="' + esc(f.src) + '" alt="">' : "") + "<b>" + esc(f.k) + "</b></span>";
      }).join("") + '</div><p class="lb-leyenda">' + L.join(" · ") + "</p></section>";
  }

  /* El objetivo que cada escena declara con «OBJETIVO:», para la hoja de seguimiento. */
  function objetivos(b) {
    return arr(b && b.secs).map(function (s, i) {
      var q = /^\s*OBJETIVO\s*:\s*(.+)$/im.exec(txt(s && s.x));
      return { e: i + 1, t: txt(s && s.t), o: q ? q[1].replace(/\*\*/g, "").trim() : "" };
    });
  }

  function marcar(L) { return '<ul class="lb-marcar">' + L.map(function (l) { return '<li><i class="lb-cas"></i>' + l + "</li>"; }).join("") + "</ul>"; }
  function renglones(n, numerados) { var o = ""; for (var i = 1; i <= n; i++) o += '<p class="lb-lin">' + (numerados ? "<b>" + i + ".</b>" : "") + "</p>"; return '<div class="lb-lineas">' + o + "</div>"; }

  /* La hoja de seguimiento. AY son las ayudas de juego del libro (LIBRO.ayudas). */
  function seguimiento(b, AY) {
    var O = objetivos(b), P = arr(b && b.pnj).filter(function (p) { return p && txt(p.name).trim(); }), J = arr(b && b.objs).filter(function (x) { return x && txt(x.n).trim(); });
    if (!O.length) return "";
    return '<section class="lb-atlas lb-mesa"><h2>Hoja de seguimiento</h2><p class="lb-rol">Para escribir a lápiz mientras diriges: qué ha pasado ya, qué sabe el grupo y qué se lleva.</p>' +
      "<h3>Escenas</h3>" + marcar(O.map(function (o) { return "<b>" + titulo(o.e, o.t) + ".</b>" + (o.o ? " " + esc(o.o) : ""); })) +
      (arr(AY).length ? "<h3>Ayudas entregadas</h3>" + marcar(arr(AY).map(function (a) { return esc(a.t) + " (escena " + a.e + ")"; })) : "") +
      (P.length ? '<h3>Personajes</h3><table class="lb-seg"><thead><tr><th>Quién</th><th>Cómo queda con el grupo y qué le ha contado</th></tr></thead><tbody>' + P.map(function (p) { return "<tr><td>" + esc(p.name) + "</td><td></td></tr>"; }).join("") + "</tbody></table>" : "") +
      (J.length ? "<h3>Objetos encontrados</h3>" + marcar(J.map(function (x) { return esc(x.n); })) : "") +
      '<div class="lb-bloque"><h3>Pistas y decisiones</h3>' + renglones(LINEAS_PISTAS, true) + '</div><div class="lb-bloque"><h3>Botín y notas</h3>' + renglones(LINEAS_NOTAS, false) + "</div></section>";
  }

  /* La atribución que pide la licencia de la SRD 5.2.1, con el texto que el panel ya usa en «Reglas». Solo en los
     libros de D&D 5: las cifras de criaturas y las pruebas salen de ese documento. */
  function legal(system) {
    var s = llano(system);
    if (s && !/d&d|dnd|dungeons|\b5e\b|5\.[025]|quinta|srd/.test(s)) return "";
    return '<p class="lb-legal">Compatible con la quinta edición. Esta obra incluye material procedente del documento de referencia del sistema 5.2.1 ("SRD 5.2.1") de Wizards of the Coast LLC, disponible en https://www.dndbeyond.com/srd. ' +
      "La licencia sobre el SRD 5.2.1 se concede de acuerdo con la licencia internacional de atribución/reconocimiento 4.0 de Creative Commons, disponible en https://creativecommons.org/licenses/by/4.0/legalcode.</p>";
  }

  function mide(m) { return !!m && num(m.w, 0) > 0 && num(m.h, 0) > 0 && num(m.cell, 0) > 0; }

  /* Qué piezas trae este libro: la página de uso explica esas y ninguna más. */
  function piezas(b, AY) {
    var X = arr(b && b.secs).map(function (s) { return txt(s && s.x); }).join("\n");
    return { objetivo: /^\s*OBJETIVO\s*:/im.test(X), leer: /^\s*>\s?\S/m.test(X), tiradas: /^\s*#{2,4}\s*gu[ií]a de tiradas/im.test(X), combate: /^\s*COMBATE\s*:/im.test(X),
      ayudas: arr(AY).length, planos: arr(b && b.maps).filter(mide).length, fichas: fichas(b).length, combates: combates(b).length, mons: arr(b && b.mons).length };
  }

  /* «Cómo usar esta aventura»: cómo se lee una escena y qué hay que preparar antes de sentarse a la mesa. */
  function comoUsar(b, AY) {
    if (!arr(b && b.secs).length) return "";
    var P = piezas(b, AY), L = [], A = ["Lee la presentación y la primera escena entera." + (P.objetivo ? " De las demás te basta el objetivo." : "")];
    if (P.objetivo) L.push("<b>Objetivo de la escena.</b> La primera línea dice qué tiene que haber pasado al terminarla. Si el grupo lo consigue por otro camino, la escena está hecha.");
    if (P.leer) L.push("<b>Texto para leer.</b> El recuadro en cursiva se lee en voz alta tal cual. Lo demás es para ti.");
    if (P.tiradas) L.push("<b>Guía de tiradas.</b> Las pruebas previsibles con su dificultad (CD). Un fallo complica la escena, no la detiene.");
    if (P.combate) L.push("<b>Recuadro de combate.</b> Quién pelea, dónde empieza cada uno, qué hace por orden y cuándo deja de pelear.");
    if (P.ayudas) L.push("<b>Ayudas de juego.</b> Los documentos que reciben los jugadores salen en su escena y otra vez al final, en hojas para recortar.");
    if (P.planos) L.push("<b>Plano.</b> Cada lugar trae su plano dividido en cuadrantes de letra y número. El pie dice cuánto mide cada cuadrante, para dibujarlo en tu tablero.");
    if (P.mons) L.push("<b>Cifras de los enemigos.</b> El apéndice da la clase de armadura, los puntos de golpe, el desafío y el ataque principal de cada uno; lo demás está en tu manual.");
    if (P.ayudas) A.push(P.ayudas === 1 ? "Recorta la ayuda de juego del final." : "Recorta las " + P.ayudas + " ayudas de juego del final y ordénalas por escena.");
    if (P.fichas) A.push("Recorta " + (P.fichas === 1 ? "la ficha" : "las " + P.fichas + " fichas") + ' de "Fichas para recortar".');
    if (P.combates) A.push('Ten a la vista la "Hoja de combate" y un lápiz: trae los puntos de golpe de cada enemigo en casillas.');
    A.push('Ve marcando las escenas en la "Hoja de seguimiento" y apunta en ella las pistas y lo que el grupo decida.');
    return "<h3>Cómo usar esta aventura</h3><p>Está escrita para que la dirijas sin haberla jugado. Necesitas dados, lápiz y las reglas de " + esc(txt(b.system) || "D&D") + ".</p>" +
      (L.length ? '<ul class="lb-lista">' + L.map(function (l) { return "<li>" + l + "</li>"; }).join("") + "</ul>" : "") + "<h3>Antes de la sesión</h3>" + marcar(A) + legal(b.system);
  }

  g.LIBROMESA = { enemigos: enemigos, criatura: criatura, combates: combates, claves: claves, fichas: fichas, grande: grande, conTamano: conTamano, casillas: casillas, hojaCombate: hojaCombate, hojaFichas: hojaFichas,
    objetivos: objetivos, seguimiento: seguimiento, legal: legal, piezas: piezas, comoUsar: comoUsar };
})(typeof window !== "undefined" ? window : globalThis);
