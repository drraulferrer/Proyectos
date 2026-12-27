/* Crónicas D&D: el libro de una historia. Reúne lo narrado (archivo y registro vivo), el hilo de capítulos y los mapas,
   y lo convierte en un documento para imprimir con la forma de una aventura publicada: portada con resumen y ganchos,
   escenas escritas para quien la dirija (texto para leer, cajas, guía de tiradas), cada mapa en plano y dividido en
   cuadrantes (A1, B2…) dentro de la escena en la que aparece, y apéndices de personajes, criaturas y objetos. Con
   libro-mesa.js cargado, lleva además la página «Cómo usar esta aventura» y las hojas de mesa (seguimiento, combate y
   fichas para recortar).
   Las escenas las escribe el motor de IA tramo a tramo (prompt/leer) o se montan con lo que narró el máster (sinIA).
   Un libro: { id, sid, title, system, nivel, d, ia, resumen, ganchos:[texto], hilo:[{t,st}], secs:[{t,x,maps:[id]}],
               maps:[{id,name,src,w,h,cell,ox,oy,read}], pnj:[{name,role,where,wants,secret,src}],
               mons:[{n,ca,pg,vd,atq,dmg,num,src,cuerpo}], objs:[{n,linea,q,d,src}], pj:[{name,linea,src}] }.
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
    arr(E).forEach(function (e, i) {
      if (!cur || (n + e.t.length > max && cur.e.length)) { cur = { e: [], maps: [], tir: [], cmb: [] }; T.push(cur); n = 0; }
      cur.e.push(e); cur.hasta = i + 1; n += e.t.length; suma(cur.maps, e.maps); suma(cur.tir, e.tir); suma(cur.cmb, e.cmb);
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
    "- Lo primero de la escena, una línea «OBJETIVO: » y, en una frase, qué tiene que haber pasado o qué debe saber el grupo al terminarla.",
    "- Un documento que los personajes leen o reciben (una carta, un cartel, una página de diario, una inscripción) empieza con una línea «AYUDA: Título» y sigue, en el mismo párrafo, con su texto tal como lo leerían los jugadores, sin comentarios ni secretos del máster. Solo si el tramo dice qué pone en él.",
    "- Un consejo para quien dirige (qué hacer si se atascan, cómo llevar a un PNJ) empieza con una línea «CONSEJO: Título» y sigue con su texto en el mismo párrafo. Como mucho uno por escena.",
    "- Cada combate lleva su recuadro: una línea «COMBATE: Nombre del encuentro» y, en el mismo párrafo, una línea por dato que el tramo deje claro, cada una con su etiqueta: «Enemigos: » (cuáles y cuántos), «Al empezar: » (dónde está cada uno), «Táctica: » (qué hacen, por orden: 1., 2., 3.), «Moral: » (cuándo huyen o se rinden), «Si vencen: », «Si huyen: » y «Si caen: ». Sin cifras de juego: van en el apéndice de criaturas.",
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
      arr(T.cmb).length ? "COMBATES DE ESTE TRAMO: " + T.cmb.join("; ") + ". Dale a cada uno su recuadro «COMBATE:», con los momentos que traiga su crónica." : "",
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
    /* el resultado que el panel pasó a la historia es parte de lo ocurrido, aunque conste como mensaje de la mesa */
    var R = arr(T.e).filter(function (e) { return e.r === "u" && /^El combate (ha terminado con la|se interrumpe sin terminar)/.test(e.t); }).map(function (e) { return e.t; });
    if (x && (arr(T.cmb).length || R.length)) x += "\n\n## Combate\n\n" + arr(T.cmb).map(function (c) { return "- " + c; }).concat(R.length ? ["\n" + R.join("\n\n")] : []).join("\n");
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

  /* Estilo del plano que se pide al generador de imágenes: tinta, vista cenital y sin perspectiva, como los planos de
     un módulo publicado. Va delante de la descripción del lugar. */
  var ESTILO_PLANO = "Top-down 2D floor plan map for a tabletop roleplaying game, drawn like an architect's blueprint seen from exactly 90 degrees overhead. Pure plan view: walls are thick solid black lines in cross-section, rooms are empty white floor, doors are gaps in the wall with a thin arc, stairs are parallel lines, furniture, boats and other objects are simple flat footprint outlines, water is thin wavy lines, vegetation is small tufts. Black ink on plain cream paper, old-school hand-drawn adventure module map. The drawing has no words, letters, numbers, labels, compass or legend anywhere. Landscape 16:9, the plan fills the sheet. Location: ";
  /* Probado en Kie.ai el 8-dic-2026: con este encargo, Seedream 5 Lite dibuja en planta pura (embarcadero, posada y torre);
     Seedream 4.5 devuelve una isométrica con cualquier encargo que nombre objetos. Por eso el plano se pide siempre a este modelo.
     Los planos anteriores a este encargo no llevan el prefijo de versión y se vuelven a dibujar. */
  var MODELO_PLANO = "seedream/5-lite-text-to-image", V_PLANO = "2:";
  function planoVale(v) { return typeof v === "string" && v.indexOf(V_PLANO) === 0; }

  /* El texto de la contraportada: el arranque del resumen, cortado en un final de frase sin pasar de max palabras. */
  function sinopsis(t, max) {
    var s = txt(t).replace(/\*\*/g, "").replace(/\s+/g, " ").trim(), F = s.match(/[^.!?…]+[.!?…]+["»”)]*\s*|[^.!?…]+$/g) || [], o = "", n = 0;
    for (var i = 0; i < F.length; i++) { var k = F[i].trim().split(" ").length; if (n + k > max) break; o += F[i]; n += k; }
    if (o.trim()) return o.trim();
    var W = s.split(" ").filter(Boolean); return W.length ? W.slice(0, max).join(" ") + (W.length > max ? "…" : "") : "";
  }
  function cuantos(n, uno, varios) { return n + " " + (n === 1 ? uno : varios); }
  var MARCAS = 24;

  /* En qué cuadrante cae la casilla (x, y) del tablero. "" si cae fuera del mapa. */
  function cuadrante(m, x, y) {
    var r = rejilla(m); x = num(x, NaN); y = num(y, NaN);
    if (!r || !isFinite(x) || !isFinite(y)) return "";
    var c = num(m.cell, 0), px = num(m.ox, 0) + (x + .5) * c, py = num(m.oy, 0) + (y + .5) * c;
    if (px < 0 || py < 0 || px >= num(m.w, 0) || py >= num(m.h, 0)) return "";
    var i = Math.max(0, Math.min(r.X.length - 1, Math.floor((px - r.X[0].x) / r.lado))), j = Math.max(0, Math.min(r.Y.length - 1, Math.floor((py - r.Y[0].y) / r.lado)));
    return r.X[i].t + r.Y[j].t;
  }

  /* Los puntos de interés de un mapa, numerados y con su cuadrante: solo los que caen dentro, uno por casilla. */
  function puntos(m, L) {
    var vistos = {}, o = [];
    arr(L).forEach(function (k) {
      if (!k || o.length >= MARCAS) return;
      var t = txt(k.t).trim().slice(0, 60), x = Math.round(num(k.x, NaN)), y = Math.round(num(k.y, NaN)), q = t ? cuadrante(m, x, y) : "";
      if (!q || vistos[x + "," + y]) return;
      vistos[x + "," + y] = 1; o.push({ n: o.length + 1, t: t, x: x, y: y, q: q });
    });
    return o;
  }

  /* El plano para dibujar: nada de la ilustración. Si el mapa trae un plano de tinta (plan), va de fondo; si no, un
     tablero claro con sus casillas y el terreno que el máster pintó. Encima, los cuadrantes y los puntos numerados. */
  function plano(m) {
    var r = rejilla(m); if (!r) return "";
    var w = num(m.w, 0), h = num(m.h, 0), c = num(m.cell, 0), ox = num(m.ox, 0), oy = num(m.oy, 0), fs = Math.max(w, h) / 46, M = fs * 1.9, sw = fs / 10, o = [], i, T = "#3a2a14";
    o.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (-M) + " " + (-M) + " " + (w + M) + " " + (h + M) + '" role="img" aria-label="' + esc("Plano de " + txt(m.name)) + '">');
    o.push('<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="#f7f1df"/>');
    if (m.plan && typeof m.plan === "string") o.push('<image href="' + esc(m.plan) + '" x="0" y="0" width="' + w + '" height="' + h + '" preserveAspectRatio="none"/>');
    else {
      var d = "", x0 = ((ox % c) + c) % c, y0 = ((oy % c) + c) % c;
      for (i = x0; i < w; i += c) if (i > 0) d += "M" + i + " 0V" + h;
      for (i = y0; i < h; i += c) if (i > 0) d += "M0 " + i + "H" + w;
      o.push('<path d="' + d + '" stroke="#b9a77f" stroke-width="' + sw * .5 + '" fill="none"/>');
      var ter = m.ter && typeof m.ter === "object" ? m.ter : {};
      Object.keys(ter).forEach(function (k) {
        var q = /^(-?\d+),(-?\d+)$/.exec(k), v = ter[k]; if (!q || !Object.prototype.hasOwnProperty.call(ter, k)) return;
        var x = ox + q[1] * c, y = oy + q[2] * c; if (x < 0 || y < 0 || x >= w || y >= h) return;
        var caja = 'x="' + x + '" y="' + y + '" width="' + c + '" height="' + c + '"';
        if (v === "w") o.push('<rect class="lb-muro" ' + caja + ' fill="' + T + '"/>');
        else if (v === "d") o.push('<rect class="lb-dificil" ' + caja + ' fill="#d9cda8"/><path d="M' + x + " " + (y + c) + "L" + (x + c) + " " + y + "M" + x + " " + (y + c / 2) + "L" + (x + c / 2) + " " + y + "M" + (x + c / 2) + " " + (y + c) + "L" + (x + c) + " " + (y + c / 2) + '" stroke="' + T + '" stroke-width="' + sw * .6 + '"/>');
        else if (v === "c") o.push('<rect class="lb-cob" ' + caja + ' fill="none" stroke="' + T + '" stroke-width="' + sw * 1.2 + '" stroke-dasharray="' + sw * 3 + " " + sw * 3 + '"/>');
      });
    }
    r.X.forEach(function (k) {
      if (k.x > 0) o.push('<path d="M' + k.x + " 0V" + h + '" stroke="' + T + '" stroke-width="' + sw * 1.4 + '"/>');
      o.push('<text x="' + Math.min(w, k.x + r.lado / 2) + '" y="' + (-M * .35) + '" font-size="' + fs + '" text-anchor="middle" font-family="Georgia,serif" font-weight="700" fill="' + T + '">' + k.t + "</text>");
    });
    r.Y.forEach(function (k) {
      if (k.y > 0) o.push('<path d="M0 ' + k.y + "H" + w + '" stroke="' + T + '" stroke-width="' + sw * 1.4 + '"/>');
      o.push('<text x="' + (-M * .5) + '" y="' + (Math.min(h, k.y + r.lado / 2) + fs * .35) + '" font-size="' + fs + '" text-anchor="middle" font-family="Georgia,serif" font-weight="700" fill="' + T + '">' + k.t + "</text>");
    });
    puntos(m, m.marks).forEach(function (k) {
      var cx = ox + (k.x + .5) * c, cy = oy + (k.y + .5) * c, R = Math.max(c * .42, fs * .75);
      o.push('<circle class="lb-marca" cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="#fff" stroke="#7a1f12" stroke-width="' + sw * 1.4 + '"/><text x="' + cx + '" y="' + (cy + R * .38) + '" font-size="' + R * 1.1 + '" text-anchor="middle" font-family="Georgia,serif" font-weight="700" fill="#7a1f12">' + k.n + "</text>");
    });
    o.push('<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="none" stroke="' + T + '" stroke-width="' + sw * 2 + '"/></svg>');
    return o.join("");
  }

  function fecha(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(txt(d)); return m ? +m[3] + " de " + ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][+m[2] - 1] + " de " + m[1] : ""; }
  function linea(x) { return esc(x).replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<i>$2</i>").replace(/\bCD\s?(\d{1,2})(?!\d)/g, '<span class="lb-cd">CD $1</span>'); }
  function parrafos(x) { return txt(x).split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean).map(function (p) { return "<p>" + linea(p).replace(/\n/g, "<br>") + "</p>"; }).join(""); }

  /* Qué es una caja por su título. Los libros guardados antes de «AYUDA:» y «CONSEJO:» solo tienen «CAJA:», así que una
     carta o un cartel se reconocen por la palabra con la que empieza el título. */
  var DOCUMENTO = /^(?:(?:el|la|los|las|una?) )?(?:carta|nota|mensaje|diario|cuaderno|pagina|cartel|pasquin|bando|edicto|tablon|inscripcion|pergamino|epitafio|contrato|poema|cancion|acertijo)(?![a-z])/;
  function llano(s) { return txt(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function claseCaja(t) {
    var s = llano(t).trim();
    if (/^consejo(?![a-z])/.test(s) || /^notas? (?:para|del?) (?:el |la )?(?:master|dm|director|directora)(?![a-z])/.test(s)) return "consejo";
    return DOCUMENTO.test(s) ? "ayuda" : "caja";
  }
  var CAJA = /^(CAJA|AYUDA|CONSEJO|COMBATE)\s*:\s*/i, ETIQUETA = /^([A-ZÁÉÍÓÚÑ][^:*<>]{1,28}):\s+(\S.*)$/;
  function tipoCaja(l) { var k = CAJA.exec(l)[1].toLowerCase(); return k === "caja" ? claseCaja(l.replace(CAJA, "")) : k; }
  /* En el recuadro de combate cada línea empieza por su etiqueta («Táctica:», «Moral:»…), que va en negrita. */
  function dato(l) { var q = ETIQUETA.exec(l); return q ? "<b>" + esc(q[1]) + ":</b> " + linea(q[2]) : linea(l); }
  function caja(k, t, L) { return '<aside class="lb-caja' + (k === "caja" ? "" : " lb-" + k) + '"><h4>' + linea(t) + "</h4>" + L.map(function (l) { return "<p>" + (k === "combate" ? dato(l) : linea(l)) + "</p>"; }).join("") + "</aside>"; }
  function sinMarca(l) { return l.replace(/^(?:[-*•]\s+|>\s?)/, ""); }

  /* Una guía de tiradas en la que todas las líneas dicen qué se intenta, la prueba y una sola CD sale en tabla; si no, "". */
  function tablaTiradas(L) {
    var F = L.map(function (l) { return /^\*\*([^*]+?):?\*\*\s*:?\s*([^.]+?),?\s+CD\s*(\d+)(?:[.;:]\s*(.*))?$/.exec(l); });
    if (!F.length || !F.every(Boolean)) return "";
    return '<table class="lb-tir"><thead><tr><th>Qué se intenta</th><th>Prueba</th><th>CD</th></tr></thead><tbody>' + F.map(function (f) {
      return "<tr><td><b>" + esc(f[1].trim()) + "</b>" + (f[4] ? "<small>" + linea(f[4]) + "</small>" : "") + "</td><td>" + linea(f[2]) + "</td><td>" + f[3] + "</td></tr>";
    }).join("") + "</tbody></table>";
  }

  /* Los documentos que se entregan a los jugadores, con el número de la escena en la que salen. */
  function ayudas(secs) {
    var o = [];
    arr(secs).forEach(function (s, i) {
      var cur = null;
      txt(s && s.x).replace(/\r/g, "").split("\n").forEach(function (l) {
        l = l.trim();
        if (CAJA.test(l)) { cur = tipoCaja(l) === "ayuda" ? { t: l.replace(CAJA, "").trim(), x: [], e: i + 1 } : null; if (cur) o.push(cur); }
        else if (!l || /^#{2,4}\s+/.test(l)) cur = null;
        else if (cur) cur.x.push(sinMarca(l));
      });
    });
    return o.filter(function (a) { return a.x.length; });
  }

  /* En qué escenas se nombra algo: el nombre entero, en singular o plural. De una persona vale también su nombre de pila,
     salvo que la primera palabra sea un cargo o un tratamiento. */
  var CARGO = /^(?:capitan|capitana|maese|maestro|maestra|hermano|hermana|senor|senora|don|dona|padre|madre|abuelo|abuela|tio|tia|viejo|vieja|conde|condesa|baron|baronesa|duque|duquesa|rey|reina|principe|princesa|lord|lady|sir|guardia|sargento|sargenta|comandante|alcalde|alcaldesa|doctor|doctora|el|la|los|las)$/;
  function apareceEn(n, secs, persona) {
    var W = llano(n).split(/[^a-z0-9]+/).filter(Boolean); if (!W.length) return [];
    var pat = W.map(function (w) { return w + "(?:e?s)?"; }).join("[^a-z0-9]+"), uno = persona && W.length > 1 && W[0].length >= 3 && !CARGO.test(W[0]) ? "|" + W[0] : "";
    var re = new RegExp("(?:^|[^a-z0-9])(?:" + pat + uno + ")(?![a-z0-9])");
    return arr(secs).map(function (s, i) { return s && re.test(llano(s.t + " " + txt(s.x))) ? i + 1 : 0; }).filter(Boolean);
  }
  function enEscenas(E) { return !E.length ? "" : E.length === 1 ? "Escena " + E[0] : "Escenas " + E.slice(0, -1).join(", ") + " y " + E[E.length - 1]; }

  /* El texto de una escena, del marcado que escribe el motor a HTML: subapartados (##), texto para leer (>),
     cajas (CAJA:, AYUDA:, CONSEJO:, COMBATE:), objetivo (OBJETIVO:) y listas (-). Todo lo demás son párrafos. Nada del texto llega sin escapar. */
  function cuerpo(x) {
    var o = [], B = txt(x).replace(/\r/g, "").split("\n"), buf = [];
    function tipo(l) { return /^#{2,4}\s+/.test(l) ? "h" : /^>\s?/.test(l) ? "q" : /^[-*•]\s+/.test(l) ? "l" : CAJA.test(l) ? "c" : "p"; }
    function vuelca() {
      if (!buf.length) return; var k = buf[0].k, L = buf.map(function (b) { return b.l; }); buf = [];
      if (k === "q") o.push('<blockquote class="lb-leer">' + L.map(function (l) { return linea(l.replace(/^>\s?/, "")); }).filter(Boolean).map(function (l) { return "<p>" + l + "</p>"; }).join("") + "</blockquote>");
      else if (k === "l") { var I = L.map(function (l) { return l.replace(/^[-*•]\s+/, ""); }); o.push(tablaTiradas(I) || '<ul class="lb-lista">' + I.map(function (l) { return "<li>" + linea(l) + "</li>"; }).join("") + "</ul>"); }
      else if (k === "c") o.push(caja(tipoCaja(L[0]), L[0].replace(CAJA, "").trim(), L.slice(1).map(sinMarca)));
      else o.push("<p>" + L.map(linea).join("<br>") + "</p>");
    }
    B.forEach(function (l) {
      l = l.trim();
      if (!l) { vuelca(); return; }
      var k = tipo(l);
      if (/^OBJETIVO\s*:/i.test(l)) { vuelca(); o.push('<p class="lb-obj"><b>Objetivo de la escena.</b> ' + linea(l.replace(/^OBJETIVO\s*:\s*/i, "")) + "</p>"); return; }
      if (k === "h") { vuelca(); o.push("<h3>" + linea(l.replace(/^#{2,4}\s+/, "")) + "</h3>"); return; }
      if (buf.length && buf[0].k === "c" && k !== "c") { buf.push({ k: "c", l: l }); return; }
      if (buf.length && buf[0].k !== k) vuelca();
      buf.push({ k: k, l: l });
    });
    vuelca();
    return o.join("");
  }

  /* Un mapa en el documento: la imagen pintada va de ilustración, sin rejilla, y debajo el plano para dibujar con sus
     cuadrantes, lo que mide cada uno y la leyenda de los puntos numerados. */
  /* El plano para dibujar de un mapa, con sus cuadrantes, lo que mide cada uno y la leyenda de los puntos numerados. Va
     dentro del texto, al ancho de una columna: es una idea de cómo dibujar la escena, no una lámina. */
  function figPlano(m) {
    var r = rejilla(m); if (!r) return "";
    var K = puntos(m, m.marks), ter = !m.plan && m.ter && typeof m.ter === "object" && Object.keys(m.ter).length > 0;
    return '<figure class="lb-map"><h3>Plano de ' + esc(m.name) + "</h3>" + plano(m) + "<figcaption>Cada cuadrante mide " + r.paso + (r.paso === 1 ? " casilla" : " casillas") + " de lado (" + String(r.paso * 1.5).replace(".", ",") + " m)." +
      (m.plan ? "" : ter ? " Relleno, muro; rayado, terreno difícil; línea discontinua, cobertura." : " El plano va en blanco y a escala para dibujar encima el lugar.") + (!m.src && m.read ? " " + esc(m.read) : "") +
      (K.length ? '<span class="lb-clave">' + K.map(function (k) { return "<b>" + k.n + ".</b> " + esc(k.t) + " (" + k.q + ")"; }).join(" · ") + "</span>" : "") + "</figcaption></figure>";
  }
  /* La imagen pintada de un lugar, dentro del texto. */
  function figIlu(m) { return m.src ? '<figure class="lb-ilu"><img src="' + esc(m.src) + '" alt="' + esc("Ilustración de " + txt(m.name)) + '"><figcaption>' + esc(m.name) + (m.read ? ". " + esc(m.read) : "") + "</figcaption></figure>" : ""; }
  function figMapa(m) { return figIlu(m) + figPlano(m); }
  /* Mete unas figuras en el texto de la escena detrás de su primer bloque, para que compartan página con la narración. */
  function intercala(h, figs) {
    if (!figs) return h;
    var q = /<\/(p|blockquote|ul|aside)>/.exec(h), i = q ? q.index + q[0].length : h.length;
    return h.slice(0, i) + figs + h.slice(i);
  }
  /* Las ilustraciones de los combates: detrás del apartado que cuenta la pelea y, si no lo hay, al final de la escena. */
  function figArte(L) {
    return arr(L).filter(function (a) { return a && a.src; }).map(function (a) {
      return '<figure class="lb-ilu"><img src="' + esc(a.src) + '" alt="' + esc("Ilustración del combate: " + txt(a.t)) + '"><figcaption>' + esc([a.t, a.lugar].filter(Boolean).join(". ")) + "</figcaption></figure>";
    }).join("");
  }
  function conArte(h, L) {
    var f = figArte(L), q = /<h3>[^<]*(?:combate|pelea|batalla|lucha)[^<]*<\/h3>/i.exec(h), c = '<aside class="lb-caja lb-combate">', i; if (!f) return h;
    if (!q && (i = h.indexOf(c)) >= 0) { i = h.indexOf("</aside>", i) + 8; return h.slice(0, i) + f + h.slice(i); }
    if (!q) return h + f;
    var d = q.index + q[0].length, j = h.indexOf("<h3>", d); if (j < 0) j = h.length;
    return h.slice(0, j) + f + h.slice(j);
  }
  function retrato(src) { return src ? '<img class="lb-pic" src="' + esc(src) + '" alt="">' : ""; }
  function sgn(n) { n = num(n, 0); return (n >= 0 ? "+" : "") + n; }

  /* El documento entero, con la forma de una aventura publicada: portada con resumen y ganchos, escenas con su mapa
     en plano y cuadrantes la primera vez que aparece, y apéndices de personajes, protagonistas y criaturas. */
  function html(b) {
    b = b || {};
    var AY = ayudas(b.secs), MESA = g.LIBROMESA || null, NF = MESA ? MESA.fichas(b).length : 0;
    function donde(n, persona, rot) { var e = enEscenas(apareceEn(n, b.secs, persona)); return e ? "<p><b>" + rot + "</b> " + e + "</p>" : ""; }
    var M = {}, vistos = {}, o = [], maps = arr(b.maps).filter(function (m) { return m && m.id; });
    maps.forEach(function (m) { M[m.id] = m; });
    var portada = typeof b.cover === "string" && b.cover ? b.cover : (maps.filter(function (m) { return m.src; })[0] || {}).src || "";
    var sub = "Una aventura de " + esc(b.system || "D&D") + (b.nivel ? " para personajes de " + esc(b.nivel) : "");
    o.push('<div class="lb"><header class="lb-cover' + (portada ? " lb-foto" : "") + '">' + (portada ? '<img class="lb-portada" src="' + esc(portada) + '" alt="">' : "") +
      '<p class="lb-sello">Aventura · ' + esc(b.system || "D&D") + '</p><div class="lb-tit"><h1>' + esc(b.title) + '</h1><p class="lb-sub">' + sub + "</p></div>" +
      '<p class="lb-pie">' + esc(["Crónicas D&D", fecha(b.d)].filter(Boolean).join(" · ")) + "</p></header>");
    var ini = (b.resumen ? "<h3>Resumen</h3>" + parrafos(b.resumen) : "") + (arr(b.ganchos).length ? "<h3>Ganchos de aventura</h3>" + arr(b.ganchos).map(function (g) { return "<p>" + linea(g) + "</p>"; }).join("") : "") +
      (arr(b.hilo).length ? "<h3>Estructura</h3><ol>" + arr(b.hilo).map(function (c) { return "<li>" + esc(c && c.t) + (c && c.st === "curso" ? ' <span class="dst">en curso</span>' : "") + "</li>"; }).join("") + "</ol>" : "");
    if (MESA) ini += MESA.comoUsar(b, AY);
    if (ini) o.push('<section class="lb-ini"><div class="lb-txt">' + ini + "</div></section>");
    arr(b.secs).forEach(function (s, i) {
      var N = arr(s.maps).map(function (id) { return M[id]; }).filter(function (m) { return m && !vistos[m.id]; });
      N.forEach(function (m) { vistos[m.id] = 1; });
      var tit = "Escena " + (i + 1) + (/^Escena \d+$/.test(txt(s.t)) || !s.t ? "" : ": " + esc(s.t)), cab = N.filter(function (m) { return m.src; })[0];
      /* la primera imagen de ambientación abre la escena, fundida con la página y con el título encima; las demás van en el texto */
      o.push('<section class="lb-sec">' + (cab ? '<figure class="lb-amb"><img src="' + esc(cab.src) + '" alt="' + esc("Ilustración de " + txt(cab.name)) + '"><h2>' + tit + "</h2><figcaption>" + esc(cab.name) + (cab.read ? ". " + esc(cab.read) : "") + "</figcaption></figure>" : "<h2>" + tit + "</h2>") +
        '<div class="lb-txt">' + intercala(conArte(cuerpo(s.x), s.arte), N.map(function (m) { return (m === cab ? "" : figIlu(m)) + figPlano(m); }).join("")) + "</div></section>");
    });
    if (arr(b.pnj).length) o.push('<section class="lb-per"><h2>Personajes</h2><div class="lb-txt">' + arr(b.pnj).map(function (n) {
      return '<div class="lb-pnj"><h3>' + esc(n.name) + "</h3>" + retrato(n.src) + (n.role || n.where ? '<p class="lb-rol">' + esc([n.role, n.where ? "se le encuentra en " + n.where : ""].filter(Boolean).join(" · ")) + "</p>" : "") +
        (n.wants ? "<p><b>Qué quiere.</b> " + esc(n.wants) + "</p>" : "") + (n.secret ? "<p><b>Secreto.</b> " + esc(n.secret) + "</p>" : "") + donde(n.name, true, "Aparece en.") + "</div>";
    }).join("") + "</div></section>");
    if (arr(b.mons).length) o.push('<section class="lb-per"><h2>Criaturas</h2><div class="lb-txt">' + arr(b.mons).map(function (m) {
      return '<div class="lb-stat">' + (m.cuerpo && m.src ? '<img class="lb-pic lb-cuerpo" src="' + esc(m.src) + '" alt="' + esc(m.n) + '">' : retrato(m.src)) + "<h3>" + esc(m.n) + "</h3><p><b>Clase de armadura</b> " + esc(m.ca) + "<br><b>Puntos de golpe</b> " + esc(m.pg) + (m.vd !== "" && m.vd != null ? "<br><b>Desafío</b> " + esc(m.vd) : "") + "</p>" +
        (m.dmg ? "<h4>Acciones</h4><p><b>Ataque" + (num(m.num, 1) > 1 ? " (×" + num(m.num, 1) + ")" : "") + ".</b> " + sgn(m.atq) + " al ataque, " + esc(m.dmg) + " de daño.</p>" : "") + donde(m.n, false, "Aparece en") + "</div>";
    }).join("") + "</div></section>");
    if (arr(b.objs).length) o.push('<section class="lb-per"><h2>Objetos</h2><div class="lb-txt">' + arr(b.objs).map(function (x) {
      return '<div class="lb-pnj">' + (x.src ? '<img class="lb-pic lb-obj" src="' + esc(x.src) + '" alt="' + esc(x.n) + '">' : "") + "<h3>" + esc(x.n) + "</h3>" + (x.linea ? '<p class="lb-rol">' + esc(x.linea) + "</p>" : "") +
        (x.q ? "<p>" + esc(x.q) + "</p>" : "") + (x.d ? "<p><b>Dónde está.</b> " + esc(x.d) + "</p>" : "") + "</div>";
    }).join("") + "</div></section>");
    var resto = maps.filter(function (m) { return !vistos[m.id]; });
    if (resto.length) o.push('<section class="lb-atlas"><h2>Otros mapas</h2><div class="lb-txt">' + resto.map(figMapa).join("") + "</div></section>");
    var sueltas = figArte(b.arte);
    if (sueltas) o.push('<section class="lb-atlas"><h2>Otras ilustraciones</h2><div class="lb-txt">' + sueltas + "</div></section>");
    if (AY.length) o.push('<section class="lb-atlas lb-ayudas"><h2>Ayudas de juego</h2><p class="lb-rol">Copias para recortar y entregar a los jugadores. Léelas antes por si alguna cuenta de más.</p>' + AY.map(function (a) {
      return '<div class="lb-hoja"><p class="lb-cuando"><b>Cuándo.</b> Escena ' + a.e + "</p>" + caja("ayuda", a.t, a.x) + "</div>";
    }).join("") + "</section>");
    if (MESA) o.push(MESA.seguimiento(b, AY) + MESA.hojaCombate(b) + MESA.hojaFichas(b));
    var S = sinopsis(b.resumen, 90), hay = [arr(b.secs).length ? cuantos(arr(b.secs).length, "escena", "escenas") : "", maps.length ? cuantos(maps.length, "mapa con su plano", "mapas con su plano") : "",
      arr(b.pnj).length ? cuantos(arr(b.pnj).length, "personaje", "personajes") : "", arr(b.mons).length ? cuantos(arr(b.mons).length, "criatura", "criaturas") : "", arr(b.objs).length ? cuantos(arr(b.objs).length, "objeto", "objetos") : "", AY.length ? cuantos(AY.length, "ayuda de juego", "ayudas de juego") : "", NF ? cuantos(NF, "ficha para recortar", "fichas para recortar") : ""].filter(Boolean);
    o.push('<footer class="lb-contra' + (portada ? " lb-foto" : "") + '">' + (portada ? '<img class="lb-portada" src="' + esc(portada) + '" alt="">' : "") + '<div class="lb-tit"><h2>' + esc(b.title) + "</h2>" +
      (S ? '<p class="lb-sin">' + esc(S) + "</p>" : "") + (hay.length ? '<p class="lb-trae">' + hay.join(" · ") + "</p>" : "") + '<p class="lb-sub">' + sub + '</p></div><p class="lb-pie">Crónicas D&amp;D</p></footer>');
    o.push("</div>");
    return o.join("");
  }

  /* Lo que la biblioteca enseña de un libro sin abrirlo. */
  function ficha(b) {
    if (!b || !b.id || !Array.isArray(b.secs)) return null;
    return { id: String(b.id), sid: b.sid || "", title: txt(b.title) || "Sin título", d: txt(b.d), partes: b.secs.length, mapas: arr(b.maps).length, ia: !!b.ia };
  }

  g.LIBRO = { TOPE: TOPE, limpiar: limpiar, entradas: entradas, trozos: trozos, prompt: prompt, leer: leer, sinIA: sinIA, promptSintesis: promptSintesis, leerSintesis: leerSintesis, cuerpo: cuerpo, claseCaja: claseCaja, ayudas: ayudas, apareceEn: apareceEn, FORMATO: FORMATO, rejilla: rejilla, svg: svg, plano: plano, cuadrante: cuadrante, puntos: puntos, ESTILO_PLANO: ESTILO_PLANO, MODELO_PLANO: MODELO_PLANO, V_PLANO: V_PLANO, planoVale: planoVale, sinopsis: sinopsis, html: html, ficha: ficha };
})(typeof window !== "undefined" ? window : globalThis);
