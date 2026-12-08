/* Crónicas D&D: el libro de una historia. Reúne lo narrado (archivo y registro vivo), el hilo de capítulos y los mapas,
   y lo convierte en un documento para imprimir: portada, hilo, partes en prosa ilustradas con el mapa en el que
   ocurren y un atlas con cada mapa en plano y dividido en cuadrantes (A1, B2…).
   La prosa la escribe el motor de IA tramo a tramo (prompt/leer) o se monta con lo que narró el máster (sinIA).
   Un libro: { id, sid, title, system, d, ia, grupo:[texto], hilo:[{t,st}], secs:[{t,x,maps:[id]}],
               maps:[{id,name,src,w,h,cell,ox,oy,read}] }.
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
  function mapasDe(t) { var M = [], re = /\[MAPA:\s*([^\]]+)\]/gi, m; while ((m = re.exec(txt(t)))) { var n = m[1].trim(); if (n && M.indexOf(n) < 0) M.push(n); } return M; }

  /* Todo lo narrado, en orden: primero el archivo y después el registro vivo. Las entradas sin texto no cuentan. */
  function entradas(old, log) {
    return arr(old).concat(arr(log)).filter(function (e) { return e && txt(e.t); }).map(function (e) { return { r: e.r === "a" ? "a" : "u", t: limpiar(e.t), maps: mapasDe(e.t) }; }).filter(function (e) { return e.t; });
  }

  /* Tramos de como mucho `max` caracteres, sin partir una entrada. Cada tramo sabe qué mapas se nombran en él. */
  function trozos(E, max) {
    var T = [], cur = null, n = 0; max = max > 0 ? max : TOPE;
    arr(E).forEach(function (e) {
      if (!cur || (n + e.t.length > max && cur.e.length)) { cur = { e: [], maps: [] }; T.push(cur); n = 0; }
      cur.e.push(e); n += e.t.length;
      e.maps.forEach(function (m) { if (cur.maps.indexOf(m) < 0) cur.maps.push(m); });
    });
    return T;
  }

  function prompt(o) {
    o = o || {};
    var guion = arr(o.trozo && o.trozo.e).map(function (e) { return (e.r === "a" ? "MÁSTER: " : "JUGADORES: ") + e.t; }).join("\n\n");
    return [
      "Eres el cronista de una campaña de rol. Vas a convertir en prosa de aventura publicada el tramo " + (o.n || 1) + " de " + (o.total || 1) + " de la partida «" + txt(o.title) + "»" + (o.system ? " (" + o.system + ")" : "") + ".",
      o.premise ? "PREMISA: " + txt(o.premise).slice(0, 600) : "",
      arr(o.grupo).length ? "PROTAGONISTAS: " + arr(o.grupo).join("; ") + "." : "",
      arr(o.hilo).length ? "HILO DE LA HISTORIA (capítulos, en orden): " + arr(o.hilo).join(" / ") + "." : "",
      o.previo ? "ASÍ TERMINABA LA PARTE ANTERIOR, para que enlaces sin repetirla: " + txt(o.previo).slice(-700) : "Es la primera parte: abre situando el lugar y a los protagonistas.",
      "NORMAS: narra en tercera persona y en pasado, en español de España. Cuenta solo lo que ocurre en el tramo: no inventes hechos, personajes ni desenlaces, y no adelantes nada. Lo que dicen los jugadores se convierte en acciones y diálogo de sus personajes. Fuera tiradas, cifras de reglas, puntos de golpe y cualquier mención a la partida, al máster o a los jugadores. Entre 350 y 700 palabras, en párrafos separados por una línea en blanco, sin listas, sin negritas y sin encabezados.",
      "FORMATO: la primera línea es «TÍTULO: » seguido de un título breve para esta parte. Después, la prosa y nada más.",
      "TRAMO DE LA PARTIDA:\n" + guion
    ].filter(Boolean).join("\n\n");
  }

  function leer(t, n) {
    var s = txt(t).trim(), m = /^[\s*#_]*t[ií]tulo[\s*_]*:[\s*_]*(.+)$/im.exec(s.split("\n")[0] || "");
    if (!m) return { t: "Parte " + n, x: limpiar(s) };
    return { t: m[1].replace(/[*_«»"“”]/g, "").trim().slice(0, 90) || "Parte " + n, x: limpiar(s.split("\n").slice(1).join("\n")) };
  }

  function sinIA(trozo, n) {
    return { t: "Parte " + n, x: arr(trozo && trozo.e).filter(function (e) { return e.r === "a"; }).map(function (e) { return e.t; }).join("\n\n") };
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
  function parrafos(x) { return txt(x).split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean).map(function (p) { return "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>"; }).join(""); }

  /* El documento entero. Cada mapa ilustra la primera parte en la que aparece; el atlas los repite en plano. */
  function html(b) {
    b = b || {};
    var M = {}, vistos = {}, o = [], maps = arr(b.maps).filter(function (m) { return m && m.id; });
    maps.forEach(function (m) { M[m.id] = m; });
    var portada = maps.filter(function (m) { return m.src; })[0];
    o.push('<div class="lb"><section class="lb-cover">' + (portada ? '<img class="lb-portada" src="' + esc(portada.src) + '" alt="">' : "") + '<p class="dkick">Crónica de la aventura</p><h1>' + esc(b.title) + "</h1>" +
      '<p class="dmeta">' + esc([b.system, fecha(b.d)].filter(Boolean).join(" · ")) + "</p>" +
      (arr(b.grupo).length ? '<p class="lb-grupo">' + arr(b.grupo).map(esc).join("<br>") + "</p>" : "") + "</section>");
    if (arr(b.hilo).length) o.push('<section class="lb-hilo"><h2>El hilo de la historia</h2><ol>' + arr(b.hilo).map(function (c) { return "<li>" + esc(c && c.t) + (c && c.st === "curso" ? ' <span class="dst">en curso</span>' : c && c.st === "hecho" ? "" : ' <span class="dst">por jugar</span>') + "</li>"; }).join("") + "</ol></section>");
    arr(b.secs).forEach(function (s) {
      var il = arr(s.maps).map(function (id) { return M[id]; }).filter(function (m) { return m && m.src && !vistos[m.id]; })[0];
      if (il) vistos[il.id] = 1;
      o.push('<section class="lb-sec">' + (il ? '<figure class="lb-ilus"><img src="' + esc(il.src) + '" alt=""><figcaption>' + esc(il.name) + "</figcaption></figure>" : "") + "<h2>" + esc(s.t) + '</h2><div class="lb-txt">' + parrafos(s.x) + "</div></section>");
    });
    if (maps.length) o.push('<section class="lb-atlas"><h2>Atlas</h2>' + maps.map(function (m) {
      var r = rejilla(m); if (!r) return "";
      return '<figure class="lb-map">' + svg(m, m.src) + "<figcaption><b>" + esc(m.name) + "</b> · cada cuadrante mide " + r.paso + (r.paso === 1 ? " casilla" : " casillas") + " de lado (" + String(r.paso * 1.5).replace(".", ",") + " m)</figcaption>" + (m.read ? '<p class="dbio">' + esc(m.read) + "</p>" : "") + "</figure>";
    }).join("") + "</section>");
    o.push("</div>");
    return o.join("");
  }

  /* Lo que la biblioteca enseña de un libro sin abrirlo. */
  function ficha(b) {
    if (!b || !b.id || !Array.isArray(b.secs)) return null;
    return { id: String(b.id), sid: b.sid || "", title: txt(b.title) || "Sin título", d: txt(b.d), partes: b.secs.length, mapas: arr(b.maps).length, ia: !!b.ia };
  }

  g.LIBRO = { TOPE: TOPE, limpiar: limpiar, entradas: entradas, trozos: trozos, prompt: prompt, leer: leer, sinIA: sinIA, rejilla: rejilla, svg: svg, html: html, ficha: ficha };
})(typeof window !== "undefined" ? window : globalThis);
