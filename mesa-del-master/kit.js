/* Crónicas D&D: el kit de personaje que hace el bot (un .zip con la hoja, el dossier del máster, la guía de juego y las imágenes).
   La hoja es un PDF sin campos de formulario: aquí se lee por la posición de su texto, con los rótulos en español, y no hace falta IA.
   Sin dependencias y sin tocar la página: script normal (window.KIT), probado con node --test. */
(function (g) {
  "use strict";
  var AB = [["fue", "FUERZA"], ["des", "DESTREZA"], ["con", "CONSTIT[A-ZÓ.]*"], ["int", "INTELIGENCIA"], ["sab", "SABIDUR[IÍ]A"], ["car", "CARISMA"]];
  var TITULOS = [["ataques", /^Ataques\b/], ["competencias", /^Competencias e idiomas/], ["linea", /^Rasgos en una l[ií]nea/], ["conjuros", /^Conjuros\b(?=.*(Spells|aptitud))/], ["equipo", /^Equipo y dinero/],
    ["aspecto", /^Aspecto( \(|$)/], ["personalidad", /^Personalidad( \(|$)/], ["historia", /^Trasfondo narrativo/], ["busca", /^Lo que busca/], ["vistazo", /^C[oó]mo jugarlo/], ["recuerda", /^Recordatorios/], ["creditos", /^Cr[eé]ditos\./], ["habilidades", /^Habilidades\b(?=.*Skills)/]];
  var MONEDA = { pc: "Monedas de cobre", pp: "Monedas de plata", pe: "Monedas de electro", po: "Monedas de oro", ppt: "Monedas de platino" };
  var MAX_FICHEROS = 16, MAX_ZIP = 40e6, MAX_FICHERO = 25e6, MAX_DOSSIER = 12000;

  function limpio(t) { return String(t == null ? "" : t).replace(/[\u2212\u2013]/g, "-").replace(/\s+/g, " ").trim(); }
  function entero(t) { var m = /[+-]?\d+/.exec(limpio(t)); return m ? parseInt(m[0], 10) : null; }
  function err(m) { return new Error("No se ha podido abrir el kit: " + m + "."); }

  /* Las líneas de una página, con sus trozos y dónde empiezan: items es lo que da getTextContent() de pdf.js. */
  function lineas(items) {
    var L = [], act = null, y = null;
    function cierra() { if (act) { var t = limpio(act.p.map(function (x) { return x.t; }).join("")); if (t) L.push({ t: t, p: act.p }); } act = null; }
    (Array.isArray(items) ? items : []).forEach(function (i) {
      var s = String(i && i.str != null ? i.str : ""), T = i && i.transform || [], hay = !!s.trim();
      if (hay && act && y !== null && Math.abs(T[5] - y) > 1.5) cierra();
      if (s) { act = act || { p: [] }; act.p.push({ t: s, x: +T[4] || 0 }); }
      if (hay) y = +T[5] || 0;
      if (i && i.hasEOL) cierra();
    });
    cierra();
    return L;
  }

  /* Cada apartado llega hasta el siguiente rótulo conocido. */
  function apartados(L) {
    var R = {}, en = "";
    L.forEach(function (l) {
      var h = TITULOS.filter(function (x) { return x[1].test(l.t); })[0];
      if (h && !R[h[0]]) { en = h[0]; R[en] = []; return; }
      if (en) R[en].push(l);
    });
    return R;
  }
  function junto(L) { return (L || []).map(function (l) { return l.t; }).join(" ").replace(/\s+/g, " ").trim(); }

  function esHoja(L) { var t = junto(L); return /FUERZA\b/.test(t) && /CARISMA\b/.test(t) && /Salv\. ?[+-]/.test(t) && /CA · AC/.test(t); }
  function esDossier(L) { return /solo para el (dm|m[aá]ster)|dossier del? (dm|m[aá]ster)/i.test(junto(L).replace(/D EL/g, "DEL")); }

  function nombrePropio(t) {
    return limpio(t).toLowerCase().replace(/(^|[\s'’-])([a-záéíóúüñ])/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/ (De|Del|La|Las|Los|El|Y)(?= )/g, function (m) { return m.toLowerCase(); });
  }
  function especie(t) {
    var m = /^(.+?),? (?:de )?linaje (.+)$/i.exec(limpio(t)) || /^(.+?) \((.+)\)$/.exec(limpio(t));
    if (!m) return limpio(t);
    if (/drow/i.test(m[2])) return "Elfo oscuro (drow)";
    return /^(alto|de los|de las)\b/i.test(m[2]) ? m[1] + " " + m[2].toLowerCase() : m[1] + " (" + m[2] + ")";
  }
  /* Nombre, clase y nivel, especie, tamaño, trasfondo y jugador: las líneas de encima de las características. */
  function cabecera(L) {
    var o = {}, tope = L.findIndex(function (l) { return /^FUERZA\b/.test(l.t); }), C = L.slice(0, tope < 0 ? 12 : tope), i = C.findIndex(function (l) { return /^[A-ZÁÉÍÓÚ][a-záéíóúñ]+ \d{1,2}( ·|$)/.test(l.t); });
    if (i < 1) return null;
    var c = /^(\S+) (\d{1,2})(?: · (.+))?$/.exec(C[i].t);
    o.nombre = nombrePropio(C[i - 1].t); o.clase = c[1]; o.nivel = +c[2];
    if (o.nivel >= 3 && c[3] && !/^camino a/i.test(c[3])) o.subclase = c[3].replace(/\s*\(.*$/, "");
    C.slice(i + 1).forEach(function (l) {
      var j = /^Jugador\/?a?: (.+?)(?: · .*)?$/.exec(l.t), P = l.t.split(" · ");
      if (j) { o.jugador = /^_*$/.test(j[1]) ? "" : j[1]; return; }
      if (!/Trasfondo /.test(l.t)) return;
      o.especie = especie(P[0]);
      P.slice(1).forEach(function (x) { if (/^Trasfondo /.test(x)) o.trasfondo = x.slice(10); else if (/^(Pequeño|Mediano|Grande)/.test(x)) o.tam = x; });
    });
    return o;
  }
  function tras(L, re) { var i = L.findIndex(function (l) { return re.test(l.t); }); return i < 0 || !L[i + 1] ? "" : L[i + 1].t; }

  /* Un conjuro ocupa una fila «nombre, Truco o Nivel N, lanzamiento…», y su nombre puede ir en dos líneas:
     se busca el nombre conocido más largo justo antes de cada tipo. */
  function conjuros(L, conocidos) {
    var t = junto(L), re = /(?:\s*○)?\s+(?:Truco|Nivel \d)\s+(?=Acci|Reacci|Ritual|\d+ (?:min|hora))/g, m, R = [], sin = 0;
    var K = (conocidos || []).slice().sort(function (a, b) { return b.length - a.length; });
    while ((m = re.exec(t))) {
      var antes = t.slice(0, m.index).toLowerCase(), n = K.filter(function (x) { return antes.slice(-x.length) === x.toLowerCase(); })[0];
      if (!n) sin++; else if (R.indexOf(n) < 0) R.push(n);
    }
    return { L: R, sin: sin };
  }
  function ataques(L) {
    return (L || []).map(function (l) { return /^(.+?) ([+-]\d+) (\d+d\d+(?:[+-]\d+)?)\b/.exec(l.t); }).filter(Boolean).map(function (m) { return { n: m[1].split(" · ")[0], b: +m[2], d: m[3] }; });
  }
  /* La tabla de equipo: el nombre y las notas pueden ocupar varias líneas, y la columna se sabe por dónde empieza cada trozo. */
  function equipo(L) {
    var R = [], col = null, act = null, pend = "";
    function columnas(l) { var x = function (w) { var p = l.p.filter(function (q) { return q.t.trim().indexOf(w) === 0; })[0]; return p ? p.x : null; }; return { c: x("Cant"), n: x("Notas") }; }
    (L || []).forEach(function (l) {
      var din = /^Dinero (.+)$/.exec(l.t);
      if (/^Objeto\b.*Cant/.test(l.t)) { col = columnas(l); act = null; pend = ""; return; }
      if (din) { (/^\d+ (?:ppt|pc|pp|pe|po)\b(?:(?:, | y )\d+ (?:ppt|pc|pp|pe|po)\b)*/.exec(din[1]) || [""])[0].replace(/(\d+) (ppt|pc|pp|pe|po)/g, function (m, n, k) { R.push({ n: MONEDA[k], c: +n, u: "" }); return m; }); col = null; return; }
      if (!col || col.c == null) return;
      var T = ["", "", ""];
      l.p.forEach(function (p) { T[p.x < col.c - 2 ? 0 : col.n == null || p.x < col.n - 2 ? 1 : 2] += p.t; });
      T = T.map(limpio);
      var ancha = !/\d/.test(T[1]) && /^(.+?) (\d+ [a-zñ]+)$/.exec(limpio(T[0] + " " + T[1])); // «10 hojas», centrada, empieza antes que su columna
      if (ancha) T = [ancha[1], ancha[2], T[2]];
      if (/\d/.test(T[1])) { act = { n: limpio(pend + " " + T[0]), c: entero(T[1]), u: T[2] }; pend = ""; if (act.n) R.push(act); }
      else if (T[0]) pend = limpio(pend + " " + T[0]);
      else if (act && T[2]) act.u = limpio(act.u + " " + T[2]);
    });
    return R.map(function (x) { return { n: x.n, c: x.c > 1 || /^Monedas/.test(x.n) ? x.c : null, u: /^Paquete/.test(x.n) ? x.u.slice(0, 200) : "" }; });
  }
  function rasgosDe(t) {
    var o = {}, re = /(Rasgo|Ideal|V[ií]nculo|Defecto)\. (.+?)(?= (?:Rasgo|Ideal|V[ií]nculo|Defecto|Frase)\. |$)/g, m;
    while ((m = re.exec(t))) o[m[1].toLowerCase().replace("í", "i")] = m[2];
    return o;
  }

  /* La hoja entera, con la forma que espera addImported() del panel; null si no es una hoja de este modelo. */
  function leer(paginas, conocidos) {
    var L = [].concat.apply([], paginas || []), c = esHoja(L) ? cabecera(L) : null;
    if (!c) return null;
    var t = junto(L), S = apartados(L), ab = {}, sv = [], X = {}, avisos = [];
    AB.forEach(function (a) { var m = new RegExp(a[1] + "(?: · [A-Z]{3})? [+-]\\d+ (\\d+) · (● ?)?Salv\\. ?[+-]\\d+").exec(t); if (m) { ab[a[0]] = +m[1]; if (m[2]) sv.push(a[0]); } });
    var cj = conjuros(S.conjuros, conocidos), at = ataques(S.ataques), ar = at.filter(function (x) { return cj.L.indexOf(x.n) < 0; })[0] || at[0];
    var cd = tras(L, /^CD CONJUROS/), i = L.findIndex(function (l) { return /^CD CONJUROS/.test(l.t); }), comp = S.competencias || [], pers = rasgosDe(junto(S.personalidad));
    var dato = function (re) { var m = comp.map(function (l) { return re.exec(l.t); }).filter(Boolean)[0]; return m ? m[1] : ""; };
    var dote = /\bDote (?:de origen:? )?(.+?) \((?:SRD|PHB)/.exec(t), asp = junto(S.aspecto), his = junto(S.historia), meta = junto(S.busca);
    X.tam = c.tam || ""; X.idi = dato(/^Idiomas (.+)$/); X.herr = dato(/^Herramientas (.+)$/); X.asp = asp;
    X.his = [his, meta && "Lo que busca: " + meta, pers.rasgo && "Personalidad: " + pers.rasgo, pers.ideal && "Ideales: " + pers.ideal, pers.vinculo && "Vínculos: " + pers.vinculo, pers.defecto && "Defectos: " + pers.defecto].filter(Boolean).join("\n");
    if (cj.sin) avisos.push(cj.sin === 1 ? "Hay un conjuro que no reconozco: añádelo a mano." : "Hay " + cj.sin + " conjuros que no reconozco: añádelos a mano.");
    if (Object.keys(ab).length < 6) avisos.push("No he leído todas las características.");
    return { kit: true, nombre: c.nombre, especie: c.especie || "", clase: c.clase, subclase: c.subclase || "", trasfondo: c.trasfondo || "", nivel: c.nivel, jugador: c.jugador || "",
      ca: entero(tras(L, /^CA · AC/)), pg_max: entero(tras(L, /^PG · HP/)), pg_actuales: null, iniciativa: entero(tras(L, /^INICIATIVA/)), percepcion_pasiva: entero(tras(L, /^PERCEP\. PASIVA/)),
      velocidad_m: parseFloat(tras(L, /^VELOCIDAD/).replace(",", ".")) || 9, caracteristicas: ab, salvaciones: sv,
      habilidades: L.map(function (l) { return /^● (.+?) \([^)]+\) [A-Z]{3} [+-]\d+/.exec(l.t); }).filter(Boolean).map(function (m) { return m[1]; }),
      ataque: ar ? ar.b : null, dano: ar ? ar.d : "", caracteristica_conjuros: i >= 0 && L[i + 3] ? L[i + 3].t : "", cd_conjuros: entero(cd) || 0, ataque_conjuros: i >= 0 && L[i + 2] ? entero(L[i + 2].t) : null,
      conjuros: cj.L, aspecto: asp, historia: [his, meta].filter(Boolean).join("\n\n"), avisos: avisos,
      oficial: { ofi: X, conj: cj.L, dotes: dote ? [dote[1]] : [], moch: equipo(S.equipo) } };
  }
  /* El dossier, para guardarlo como nota del máster. */
  function dossier(paginas) { return [].concat.apply([], paginas || []).map(function (l) { return l.t; }).join("\n").slice(0, MAX_DOSSIER); }

  function igual(a, b) { return limpio(a).toLowerCase() === limpio(b).toLowerCase(); }
  /* El personaje del grupo que lleva ese nombre: primero el de la historia abierta y, si no está en ella, el de cualquier otra. */
  function cual(grupo, nombre, historia) {
    var L = (grupo || []).filter(function (p) { return igual(p.name, nombre); });
    return L.filter(function (p) { return p.story === historia; })[0] || L[0] || null;
  }
  /* Las notas de cada historia con el dossier puesto en la del personaje; null en las que no cambian. Una copia idéntica en una
     historia donde el personaje no está se quita: la dejó ahí una importación anterior. */
  function conDossier(historias, grupo, p, texto, nueva) {
    var ti = "Dossier de " + p.name;
    return (historias || []).map(function (s) {
      var N = s.notes || [], esta = N.filter(function (n) { return n.title === ti; })[0];
      if (s.id === p.story) return esta ? N.map(function (n) { return n === esta ? Object.assign({}, n, { text: texto, t: nueva.t }) : n; }) : N.concat({ id: nueva.id, title: ti, text: texto, t: nueva.t });
      var suya = (grupo || []).some(function (q) { return q.story === s.id && igual(q.name, p.name); });
      return !suya && esta && N.some(function (n) { return n.title === ti && n.text === texto; }) ? N.filter(function (n) { return n.title !== ti || n.text !== texto; }) : null;
    });
  }

  /* ---- el .zip: solo se abren los PDF y las imágenes ---- */
  function tipo(n) { var m = /\.(pdf|jpe?g|png|webp)$/i.exec(n); return !m ? "" : /pdf/i.test(m[1]) ? "application/pdf" : "image/" + m[1].toLowerCase().replace("jpg", "jpeg"); }
  async function inflar(d, tope) {
    if (typeof DecompressionStream === "undefined") throw err("este navegador no descomprime. Abre el .zip e importa solo la hoja en PDF");
    var r = new Blob([d]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), P = [], n = 0, x;
    while (!(x = await r.read()).done) { n += x.value.length; if (n > tope) { r.cancel(); throw err("un archivo es demasiado grande"); } P.push(x.value); }
    var o = new Uint8Array(n), p = 0;
    P.forEach(function (q) { o.set(q, p); p += q.length; });
    return o;
  }
  function final(v, n) { for (var i = n - 22; i >= Math.max(0, n - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) return i; throw err("no es un .zip"); }
  async function abrir(buf) {
    var u = new Uint8Array(buf), v = new DataView(u.buffer, u.byteOffset, u.byteLength), R = [], dec = new TextDecoder(), total = 0;
    if (u.length < 22 || u.length > MAX_ZIP) throw err(u.length > MAX_ZIP ? "pasa de 40 MB" : "está vacío");
    var e = final(v, u.length), n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true);
    for (var k = 0; k < n && R.length < MAX_FICHEROS; k++) {
      if (p + 46 > u.length || v.getUint32(p, true) !== 0x02014b50) throw err("el .zip está dañado");
      var met = v.getUint16(p + 10, true), csz = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), lo = v.getUint32(p + 42, true), ruta = dec.decode(u.subarray(p + 46, p + 46 + nl)), name = ruta.split("/").pop();
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (!tipo(name) || /^\._|__MACOSX/.test(ruta) || name[0] === ".") continue;
      if (lo + 30 > u.length || v.getUint32(lo, true) !== 0x04034b50 || met !== 0 && met !== 8) throw err("el .zip está dañado");
      var ini = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), d = u.subarray(ini, ini + csz), data = met ? await inflar(d, MAX_FICHERO) : d;
      total += data.length; if (total > MAX_ZIP * 2) throw err("es demasiado grande");
      R.push({ name: name, tipo: tipo(name), data: data });
    }
    return R.sort(function (a, b) { return a.name.localeCompare(b.name, "es", { numeric: true }); });
  }

  g.KIT = { lineas: lineas, esHoja: esHoja, esDossier: esDossier, leer: leer, dossier: dossier, cual: cual, conDossier: conDossier, abrir: abrir, especie: especie };
})(typeof window !== "undefined" ? window : globalThis);
