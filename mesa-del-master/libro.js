/* Crónicas D&D: el libro de una historia. Reúne lo narrado (archivo y registro vivo), el hilo de capítulos y los mapas,
   y lo convierte en un documento para imprimir con la forma de una aventura publicada: portada con resumen y ganchos,
   escenas escritas para quien la dirija (texto para leer, cajas, guía de tiradas), cada mapa en plano y dividido en
   cuadrantes (A1, B2…) dentro de la escena en la que aparece, y apéndices de personajes y criaturas.
   Las escenas las escribe el motor de IA tramo a tramo (prompt/leer) o se montan con lo que narró el máster (sinIA).
   Un libro: { id, sid, title, system, nivel, d, ia, resumen, ganchos:[texto], hilo:[{t,st}], secs:[{t,x,maps:[id]}],
               maps:[{id,name,src,w,h,cell,ox,oy,read}], pnj:[{name,role,where,wants,secret,src}],
               mons:[{n,ca,pg,vd,atq,dmg,num,src}], pj:[{name,linea,src}] }.
   Funciones puras, sin tocar la página: script normal (window.LIBRO), probado con node --test. */
(function (g) {
  "use strict";

  var TOPE = 9000, LADOS = 12;

  function arr(x) { return Array.isArray(x) ? x : []; }
  function txt(x) { return typeof x === "string" ? x : ""; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : d; }

  function limpiar(t) {
    return txt(t).replace(/\[[A-ZÁÉÍÓÚÑ]+:[^\]]*\]/gi, "").replace(/^\s*Estado:.*$/gim, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim();
  }
  function marcas(t, re) { var M = [], m; while ((m = re.exec(txt(t)))) { var n = m[1].trim(); if (n && M.indexOf(n) < 0) M.push(n); } return M; }
  function mapasDe(t) { return marcas(t, /\[MAPA:\s*([^\]]+)\]/gi); }
  /* Las tiradas que pidió el máster, ya en limpio: «Lía, Sigilo, CD 12». */
  function tiradasDe(t) { return marcas(t, /\[TIRADA:\s*([^\]]+)\]/gi).map(function (x) { var q = x.split("|").map(function (y) { return y.trim(); }); return q.length >= 3 ? q[0] + ", " + q[1] + ", CD " + q[2] : q.join(", "); }); }
  function combatesDe(t) { return marcas(t, /\[COMBATE:?\s*([^\]]+)\]/gi); }

  /* Todo lo narrado, en orden: primero el archivo y después el registro vivo. Las entradas sin texto no cuentan. */
  function entradas(old, log) {
    return arr(old).concat(arr(log)).filter(function (e) { return e && txt(e.t); }).map(function (e) { return { r: e.r === "a" ? "a" : "u", t: limpiar(e.t), maps: mapasDe(e.t), tir: tiradasDe(e.t), cmb: combatesDe(e.t) }; }).filter(function (e) { return e.t; });
  }

  /* Tramos de como mucho `max` caracteres, sin partir una entrada. Cada tramo sabe qué mapas, tiradas y combates trae. */
  function trozos(E, max) {
    var T = [], cur = null, n = 0; max = max > 0 ? max : TOPE;
    function suma(a, b) { arr(b).forEach(function (m) { if (a.indexOf(m) < 0) a.push(m); }); }
    arr(E).forEach(function (e) {
      if (!cur || (n + e.t.length > max && cur.e.length)) { cur = { e: [], maps: [], tir: [], cmb: [] }; T.push(cur); n = 0; }
      cur.e.push(e); n += e.t.length; suma(cur.maps, e.maps); suma(cur.tir, e.tir); suma(cur.cmb, e.cmb);
    });
    return T;
  }

  /* El formato que se le pide al motor y que entiende cuerpo(): es el de una aventura publicada, escrita para quien la dirige. */
  var FORMATO = [
    "FORMATO DE SALIDA, sin nada más:",
    "- Primera línea: «TÍTULO: » y un título breve para la escena.",
    "- Después, texto para el máster en párrafos separados por una línea en blanco: qué ocurre, quién está, qué quiere cada uno y cómo sigue la escena según lo que hagan los personajes.",
    "- Un subapartado empieza con una línea «## Nombre del subapartado» (por ejemplo «## Tácticas de combate», «## Guía de tiradas», «## Si los personajes negocian»).",
    "- El texto para leer en voz alta a los jugadores va en un párrafo cuyas líneas empiezan por «> », en segunda persona del plural y en presente. Como mucho dos por escena.",
    "- Una caja lateral (rumores, lo que dice un PNJ, una pista, un tesoro) empieza con una línea «CAJA: Título» y sigue con su texto en el mismo párrafo.",
    "- Las listas, una línea por elemento y empezando por «- ». La guía de tiradas es una lista: «- **Qué se intenta**: Característica (Habilidad) CD n».",
    "- Los nombres de PNJ y de criaturas, en **negrita** la primera vez que aparecen en la escena."
  ].join("\n");

  function prompt(o) {
    o = o || {};
    var T = o.trozo || {}, guion = arr(T.e).map(function (e) { return (e.r === "a" ? "MÁSTER: " : "JUGADORES: ") + e.t; }).join("\n\n");
    return [
      "Eres autor de aventuras de rol publicadas. Vas a convertir el tramo " + (o.n || 1) + " de " + (o.total || 1) + " de una partida ya jugada, «" + txt(o.title) + "»" + (o.system ? " (" + o.system + ")" : "") + ", en una escena de módulo de aventura: un texto para que otro máster pueda dirigirla en su mesa.",
      o.premise ? "PREMISA: " + txt(o.premise).slice(0, 600) : "",
      arr(o.grupo).length ? "PERSONAJES QUE LA JUGARON (no los nombres en la escena: escribe «los personajes» o «el grupo»): " + arr(o.grupo).join("; ") + "." : "",
      arr(o.hilo).length ? "HILO DE LA HISTORIA (capítulos, en orden): " + arr(o.hilo).join(" / ") + "." : "",
      arr(o.pnj).length ? "PNJ DE LA HISTORIA: " + arr(o.pnj).join("; ") + "." : "",
      o.previo ? "ASÍ TERMINABA LA ESCENA ANTERIOR, para que enlaces sin repetirla: " + txt(o.previo).slice(-600) : "Es la primera escena: abre situando el lugar y la situación que encuentran los personajes.",
      arr(T.tir).length ? "TIRADAS QUE SE PIDIERON EN ESTE TRAMO (úsalas en la guía de tiradas, con su CD, sin nombrar al personaje): " + T.tir.join("; ") + "." : "",
      arr(T.cmb).length ? "COMBATES DE ESTE TRAMO: " + T.cmb.join("; ") + "." : "",
      "NORMAS: escribe en español de España y en presente, dirigiéndote al máster. Cuenta solo lo que hay en el tramo: no inventes personajes, lugares, objetos ni desenlaces. Lo que hicieron los jugadores se convierte en el camino previsto de la escena; puedes añadir qué pasa si el grupo hace lo contrario solo cuando el tramo lo deja claro. Recoge el botín, las pistas y las decisiones abiertas. Nada de puntos de golpe de los personajes ni menciones a la partida original. Entre 350 y 700 palabras.",
      FORMATO,
      "TRAMO DE LA PARTIDA:\n" + guion
    ].filter(Boolean).join("\n\n");
  }

  function leer(t, n) {
    var s = txt(t).trim().replace(/^```[a-z]*\n?|\n?```$/g, ""), m = /^[\s*#_]*t[ií]tulo[\s*_]*:[\s*_]*(.+)$/im.exec(s.split("\n")[0] || "");
    if (!m) return { t: "Escena " + n, x: limpiar(s) };
    return { t: m[1].replace(/[*_«»"“”]/g, "").replace(/^escena\s*\d+\s*[:.]\s*/i, "").trim().slice(0, 90) || "Escena " + n, x: limpiar(s.split("\n").slice(1).join("\n")) };
  }

  /* Sin motor: lo que narró el máster, con la guía de tiradas y los combates que constan en las marcas. */
  function sinIA(trozo, n) {
    var T = trozo || {}, x = arr(T.e).filter(function (e) { return e.r === "a"; }).map(function (e) { return e.t; }).join("\n\n");
    if (x && arr(T.cmb).length) x += "\n\n## Combate\n\n" + T.cmb.map(function (c) { return "- " + c; }).join("\n");
    if (x && arr(T.tir).length) x += "\n\n## Guía de tiradas\n\n" + T.tir.map(function (c) { return "- " + c; }).join("\n");
    return { t: "Escena " + n, x: x };
  }

  /* El resumen y los ganchos de la portada se piden al final, con las escenas ya escritas. */
  function promptSintesis(o) {
    o = o || {};
    return [
      "Eres autor de aventuras de rol publicadas. Estas son las escenas de la aventura «" + txt(o.title) + "»" + (o.system ? " (" + o.system + ")" : "") + ". Escribe la presentación que abre el módulo.",
      o.premise ? "PREMISA: " + txt(o.premise).slice(0, 600) : "",
      "ESCENAS:\n" + arr(o.escenas).map(function (e, i) { return (i + 1) + ". " + txt(e && e.t) + ": " + txt(e && e.x).replace(/\s+/g, " ").slice(0, 500); }).join("\n"),
      "FORMATO DE SALIDA, sin nada más:\nRESUMEN:\nDos o tres párrafos para el máster que cuenten de qué va la aventura, quién está detrás y qué está en juego, sin adornos y sin inventar nada que no esté en las escenas.\n\nGANCHOS:\n- Una forma de meter a un grupo en la aventura.\n- Otra forma distinta."
    ].filter(Boolean).join("\n\n");
  }
  function leerSintesis(t) {
    var s = txt(t).trim(), i = s.search(/^[\s*#_]*ganchos[^\n]*$/im), r = (i >= 0 ? s.slice(0, i) : s).replace(/^[\s*#_]*resumen[\s*_]*:?[\s*_]*/i, "").trim();
    var G = i >= 0 ? s.slice(i).trim().split("\n").slice(1).map(function (l) { return l.replace(/^\s*[-*•\d.)]+\s*/, "").trim(); }).filter(Boolean) : [];
    return { resumen: limpiar(r), ganchos: G.slice(0, 4) };
  }

  function letra(i) { var s = ""; i++; while (i > 0) { s = String.fromCharCode(65 + (i - 1) % 26) + s; i = Math.floor((i - 1) / 26); } return s; }

  /* Los cuadrantes de un mapa: se agrupan casillas hasta que no haya más de doce por lado. null si el mapa no mide. */
  function rejilla(m) {
    var w = num(m && m.w, 0), h = num(m && m.h, 0), c = num(m && m.cell, 0);
    if (!(w > 0 && h > 0 && c > 0)) return null;
    var cols = Math.ceil(w / c), rows = Math.ceil(h / c), paso = Math.max(1, Math.ceil(Math.max(cols, rows) / LADOS)), lado = c * paso;
    var ox = ((num(m.ox, 0) % lado) + lado) % lado, oy = ((num(m.oy, 0) % lado) + lado) % lado, X = [], Y = [], i;
    for (i = 0; i < Math.ceil(cols / paso); i++) X.push({ t: letra(i), x: ox + i * lado });
    for (i = 0; i < Math.ceil(rows / paso); i++) Y.push({ t: String(i + 1), y: oy + i * lado });
    return { cols: cols, rows: rows, paso: paso, lado: lado, X: X, Y: Y };
  }

  /* El mapa en plano con sus cuadrantes y los rótulos en el margen. Sin imagen, un tablero en blanco. */
  function svg(m, src) {
    var r = rejilla(m); if (!r) return "";
    var w = num(m.w, 0), h = num(m.h, 0), fs = Math.max(w, h) / 46, M = fs * 1.9, sw = fs / 10, o = [];
    o.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (-M) + " " + (-M) + " " + (w + M) + " " + (h + M) + '" role="img" aria-label="' + esc("Mapa de " + txt(m.name)) + '">');
    o.push(src ? '<image href="' + esc(src) + '" x="0" y="0" width="' + w + '" height="' + h + '" preserveAspectRatio="none"/>' : '<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="#efe6cf"/>');
    r.X.forEach(function (c) {
      if (c.x > 0) o.push('<path d="M' + c.x + " 0V" + h + '" stroke="#000" stroke-opacity=".55" stroke-width="' + sw * 2 + '"/><path d="M' + c.x + " 0V" + h + '" stroke="#fff" stroke-opacity=".8" stroke-width="' + sw * .7 + '"/>');
      o.push('<text x="' + Math.min(w, c.x + r.lado / 2) + '" y="' + (-M * .35) + '" font-size="' + fs + '" text-anchor="middle" font-family="Georgia,serif" font-weight="700" fill="#3a2a14">' + c.t + "</text>");
    });
    r.Y.forEach(function (c) {
      if (c.y > 0) o.push('<path d="M0 ' + c.y + "H" + w + '" stroke="#000" stroke-opacity=".55" stroke-width="' + sw * 2 + '"/><path d="M0 ' + c.y + "H" + w + '" stroke="#fff" stroke-opacity=".8" stroke-width="' + sw * .7 + '"/>');
      o.push('<text x="' + (-M * .5) + '" y="' + (Math.min(h, c.y + r.lado / 2) + fs * .35) + '" font-size="' + fs + '" text-anchor="middle" font-family="Georgia,serif" font-weight="700" fill="#3a2a14">' + c.t + "</text>");
    });
    o.push('<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="none" stroke="#3a2a14" stroke-width="' + sw * 2 + '"/></svg>');
    return o.join("");
  }

  function fecha(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(txt(d)); return m ? +m[3] + " de " + ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][+m[2] - 1] + " de " + m[1] : ""; }
  function linea(x) { return esc(x).replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<i>$2</i>"); }
  function parrafos(x) { return txt(x).split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean).map(function (p) { return "<p>" + linea(p).replace(/\n/g, "<br>") + "</p>"; }).join(""); }

  /* El texto de una escena, del marcado que escribe el motor a HTML: subapartados (##), texto para leer (>),
     cajas laterales (CAJA:) y listas (-). Todo lo demás son párrafos. Nada del texto llega sin escapar. */
  function cuerpo(x) {
    var o = [], B = txt(x).replace(/\r/g, "").split("\n"), buf = [];
    function tipo(l) { return /^#{2,4}\s+/.test(l) ? "h" : /^>\s?/.test(l) ? "q" : /^[-*•]\s+/.test(l) ? "l" : /^CAJA\s*:/i.test(l) ? "c" : "p"; }
    function vuelca() {
      if (!buf.length) return; var k = buf[0].k, L = buf.map(function (b) { return b.l; }); buf = [];
      if (k === "q") o.push('<blockquote class="lb-leer">' + L.map(function (l) { return linea(l.replace(/^>\s?/, "")); }).filter(Boolean).map(function (l) { return "<p>" + l + "</p>"; }).join("") + "</blockquote>");
      else if (k === "l") o.push('<ul class="lb-lista">' + L.map(function (l) { return "<li>" + linea(l.replace(/^[-*•]\s+/, "")) + "</li>"; }).join("") + "</ul>");
      else if (k === "c") { var t = L[0].replace(/^CAJA\s*:\s*/i, "").trim(), r = L.slice(1); o.push('<aside class="lb-caja"><h4>' + linea(t) + "</h4>" + r.map(function (l) { return /^[-*•]\s+/.test(l) ? "<p>" + linea(l.replace(/^[-*•]\s+/, "")) + "</p>" : "<p>" + linea(l.replace(/^>\s?/, "")) + "</p>"; }).join("") + "</aside>"); }
      else o.push("<p>" + L.map(linea).join("<br>") + "</p>");
    }
    B.forEach(function (l) {
      l = l.trim();
      if (!l) { vuelca(); return; }
      var k = tipo(l);
      if (k === "h") { vuelca(); o.push("<h3>" + linea(l.replace(/^#{2,4}\s+/, "")) + "</h3>"); return; }
      if (buf.length && buf[0].k === "c") { buf.push({ k: "c", l: l }); return; }
      if (buf.length && buf[0].k !== k) vuelca();
      buf.push({ k: k, l: l });
    });
    vuelca();
    return o.join("");
  }

  function figMapa(m) {
    var r = rejilla(m); if (!r) return "";
    return '<figure class="lb-map"><h3>Mapa de ' + esc(m.name) + "</h3>" + svg(m, m.src) + "<figcaption>Cada cuadrante mide " + r.paso + (r.paso === 1 ? " casilla" : " casillas") + " de lado (" + String(r.paso * 1.5).replace(".", ",") + " m)." + (m.read ? " " + esc(m.read) : "") + "</figcaption></figure>";
  }
  function retrato(src) { return src ? '<img class="lb-pic" src="' + esc(src) + '" alt="">' : ""; }
  function sgn(n) { n = num(n, 0); return (n >= 0 ? "+" : "") + n; }

  /* El documento entero, con la forma de una aventura publicada: portada con resumen y ganchos, escenas con su mapa
     en plano y cuadrantes la primera vez que aparece, y apéndices de personajes, protagonistas y criaturas. */
  function html(b) {
    b = b || {};
    var M = {}, vistos = {}, o = [], maps = arr(b.maps).filter(function (m) { return m && m.id; });
    maps.forEach(function (m) { M[m.id] = m; });
    var portada = maps.filter(function (m) { return m.src; })[0];
    o.push('<div class="lb"><header class="lb-cover">' + (portada ? '<img class="lb-portada" src="' + esc(portada.src) + '" alt="">' : "") + "<h1>" + esc(b.title) + "</h1>" +
      '<p class="lb-sub">Una aventura de ' + esc(b.system || "D&D") + (b.nivel ? " para personajes de " + esc(b.nivel) : "") + "</p>" +
      '<p class="dmeta">' + esc(["Crónicas D&D", fecha(b.d)].filter(Boolean).join(" · ")) + "</p></header>");
    var ini = (b.resumen ? "<h3>Resumen</h3>" + parrafos(b.resumen) : "") + (arr(b.ganchos).length ? "<h3>Ganchos de aventura</h3>" + arr(b.ganchos).map(function (g) { return "<p>" + linea(g) + "</p>"; }).join("") : "") +
      (arr(b.hilo).length ? "<h3>Estructura</h3><ol>" + arr(b.hilo).map(function (c) { return "<li>" + esc(c && c.t) + (c && c.st === "curso" ? ' <span class="dst">en curso</span>' : "") + "</li>"; }).join("") + "</ol>" : "");
    if (ini) o.push('<section class="lb-ini"><div class="lb-txt">' + ini + "</div></section>");
    arr(b.secs).forEach(function (s, i) {
      var N = arr(s.maps).map(function (id) { return M[id]; }).filter(function (m) { return m && !vistos[m.id]; });
      N.forEach(function (m) { vistos[m.id] = 1; });
      o.push('<section class="lb-sec"><h2>Escena ' + (i + 1) + (/^Escena \d+$/.test(txt(s.t)) || !s.t ? "" : ": " + esc(s.t)) + '</h2><div class="lb-txt">' + cuerpo(s.x) + "</div>" + N.map(figMapa).join("") + "</section>");
    });
    if (arr(b.pnj).length) o.push('<section class="lb-per"><h2>Personajes</h2><div class="lb-txt">' + arr(b.pnj).map(function (n) {
      return '<div class="lb-pnj"><h3>' + esc(n.name) + "</h3>" + retrato(n.src) + (n.role || n.where ? '<p class="lb-rol">' + esc([n.role, n.where ? "se le encuentra en " + n.where : ""].filter(Boolean).join(" · ")) + "</p>" : "") +
        (n.wants ? "<p><b>Qué quiere.</b> " + esc(n.wants) + "</p>" : "") + (n.secret ? "<p><b>Secreto.</b> " + esc(n.secret) + "</p>" : "") + "</div>";
    }).join("") + "</div></section>");
    if (arr(b.mons).length) o.push('<section class="lb-per"><h2>Criaturas</h2><div class="lb-txt">' + arr(b.mons).map(function (m) {
      return '<div class="lb-stat">' + retrato(m.src) + "<h3>" + esc(m.n) + "</h3><p><b>Clase de armadura</b> " + esc(m.ca) + "<br><b>Puntos de golpe</b> " + esc(m.pg) + (m.vd !== "" && m.vd != null ? "<br><b>Desafío</b> " + esc(m.vd) : "") + "</p>" +
        (m.dmg ? "<h4>Acciones</h4><p><b>Ataque" + (num(m.num, 1) > 1 ? " (×" + num(m.num, 1) + ")" : "") + ".</b> " + sgn(m.atq) + " al ataque, " + esc(m.dmg) + " de daño.</p>" : "") + "</div>";
    }).join("") + "</div></section>");
    if (arr(b.pj).length) o.push('<section class="lb-per"><h2>Quién la jugó</h2><div class="lb-txt">' + arr(b.pj).map(function (p) { return '<div class="lb-pnj"><h3>' + esc(p.name) + "</h3>" + retrato(p.src) + '<p class="lb-rol">' + esc(p.linea) + "</p></div>"; }).join("") + "</div></section>");
    var resto = maps.filter(function (m) { return !vistos[m.id]; });
    if (resto.length) o.push('<section class="lb-atlas"><h2>Otros mapas</h2>' + resto.map(figMapa).join("") + "</section>");
    o.push("</div>");
    return o.join("");
  }

  /* Lo que la biblioteca enseña de un libro sin abrirlo. */
  function ficha(b) {
    if (!b || !b.id || !Array.isArray(b.secs)) return null;
    return { id: String(b.id), sid: b.sid || "", title: txt(b.title) || "Sin título", d: txt(b.d), partes: b.secs.length, mapas: arr(b.maps).length, ia: !!b.ia };
  }

  g.LIBRO = { TOPE: TOPE, limpiar: limpiar, entradas: entradas, trozos: trozos, prompt: prompt, leer: leer, sinIA: sinIA, promptSintesis: promptSintesis, leerSintesis: leerSintesis, cuerpo: cuerpo, FORMATO: FORMATO, rejilla: rejilla, svg: svg, html: html, ficha: ficha };
})(typeof window !== "undefined" ? window : globalThis);
