/* Escenas: lo que pertenece a cada capítulo, sacado de lo que ya hay. Un PNJ entra si está asignado al capítulo
   o si su texto lo nombra; una criatura o un objeto, si su nombre aparece en el texto del capítulo, y un objeto
   también si el sitio donde está nombra el capítulo. No guarda nada: la historia no cambia. */
(function (g) {
  "use strict";
  var CAMPOS = ["title", "note", "foes", "leer", "checks", "ends", "rest", "mapHint"];
  function arr(v) { return Array.isArray(v) ? v : []; }
  function txt(v) { return typeof v === "string" ? v : v == null ? "" : String(v); }
  function clave(t) { return txt(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); }
  function esc(w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function patron(k) { return new RegExp("(^|[^a-z0-9])" + k.split(" ").map(function (w) { return esc(w) + "(?:e?s)?"; }).join(" ") + "(?![a-z0-9])", "g"); }

  /* Índices de los nombres que aparecen en el texto. Los largos van primero y tapan lo que encuentran,
     para que "Lobo huargo" no cuente también como "Lobo". */
  function nombrados(texto, nombres) {
    var t = clave(texto), hit = {};
    if (!t) return hit;
    nombres.map(function (n, i) { return { k: clave(n), i: i }; })
      .filter(function (x) { return x.k.length >= 2; })
      .sort(function (a, b) { return b.k.length - a.k.length; })
      .forEach(function (x) {
        t = t.replace(patron(x.k), function (m, pre) { hit[x.i] = 1; return pre + "·".repeat(m.length - pre.length); });
      });
    return hit;
  }

  function deCapitulo(c, s) {
    var r = { pnj: [], criaturas: [], objetos: [], lugares: [], misiones: [] };
    if (!c || !s) return r;
    var texto = CAMPOS.map(function (k) { return txt(c[k]); }).join("\n");
    var N = arr(s.npcs).filter(function (n) { return n && n.st !== "muerto"; });
    var hN = nombrados(texto, N.map(function (n) { return n.name; }));
    N.forEach(function (n, i) { if ((c.id && n.chap === c.id) || hN[i]) r.pnj.push(n.id); });
    var M = arr(s.mons).map(function (m) { return Array.isArray(m) ? txt(m[0]) : ""; });
    var hM = nombrados(texto, M);
    M.forEach(function (n, i) { if (hM[i] && r.criaturas.indexOf(n) < 0) r.criaturas.push(n); });
    var O = arr(s.items).filter(Boolean), hO = nombrados(texto, O.map(function (o) { return o.n; })), tit = clave(c.title);
    O.forEach(function (o, i) { if (hO[i] || (tit.length >= 4 && clave(o.d).indexOf(tit) >= 0)) r.objetos.push(o.id); });
    var P = arr(s.places).filter(Boolean), hP = nombrados(texto, P.map(function (p) { return p.title; }));
    P.forEach(function (p, i) { if (hP[i] || (c.map && p.map === c.map)) r.lugares.push(p.id); });
    var gente = N.filter(function (n) { return r.pnj.indexOf(n.id) >= 0; }).map(function (n) { return clave(n.name); });
    var Q = arr(s.quests).filter(function (q) { return q && q.st === "abierta"; }), hQ = nombrados(texto, Q.map(function (q) { return q.title; }));
    Q.forEach(function (q, i) { if (hQ[i] || (q.giver && gente.indexOf(clave(q.giver)) >= 0)) r.misiones.push(q.id); });
    return r;
  }

  /* ---------- qué mapa toca ahora y cuál viene después ---------- */

  function donde(texto, nombre) { var k = clave(nombre); return k.length < 2 ? -1 : clave(texto).search(patron(k)); }

  /* Las paradas previstas de un capítulo: primero su mapa y después los lugares de su texto, en el orden en que salen.
     Un lugar sin mapa también es parada: es el que habrá que crear. nombre(id) da el nombre de un mapa, "" si ya no existe. */
  function paradas(c, s, nombre) {
    var P = arr(s.places).filter(Boolean), L = [], texto = CAMPOS.map(function (k) { return txt(c[k]); }).join("\n");
    function pon(map, n, tipo, id) {
      var m = map && nombre(map) ? map : null;
      if (L.some(function (x) { return m ? x.map === m : x.id === id; })) return;
      L.push({ map: m, n: m ? nombre(m) : txt(n), tipo: tipo, id: id, cap: c.id });
    }
    if (c.map && nombre(c.map)) {
      var suyo = P.filter(function (p) { return p.map === c.map; })[0];
      pon(c.map, c.title, suyo ? "p" : "c", suyo ? suyo.id : c.id);
    }
    var vistos = deCapitulo(c, s).lugares;
    P.filter(function (p) { return vistos.indexOf(p.id) >= 0; }).map(function (p) { return { p: p, i: donde(texto, p.title) }; })
      .sort(function (a, b) { return (a.i < 0 ? 1e9 : a.i) - (b.i < 0 ? 1e9 : b.i); }).forEach(function (x) { pon(x.p.map, x.p.title, "p", x.p.id); });
    if (!L.length) pon(null, c.title, "c", c.id);
    return L;
  }

  /* o: { maps: [{id, name}], cap: índice del capítulo en curso }. s.esc es lo último que dejó la narración (visitar).
     ahora: donde está la historia; sig: la parada que viene si sigue lo previsto. Cada una es { map, n, tipo, id, cap } o null. */
  function mapas(s, o) {
    var C = s ? arr(s.chapters).filter(Boolean) : [], M = arr(o && o.maps), i = o && typeof o.cap === "number" ? o.cap : -1, c = C[i], e = (s && s.esc) || {};
    function nombre(id) { var m = M.filter(function (x) { return x && x.id === id; })[0]; return m ? txt(m.name) || "Mapa" : ""; }
    var valida = nombre(e.m) && txt(e.c) === (c ? txt(c.id) : ""), suelta = valida ? { map: e.m, n: nombre(e.m), tipo: "", id: "", cap: c ? c.id : "" } : null;
    if (!c) return { ahora: suelta, sig: null };
    /* el capítulo en curso y los que quedan por jugar, con sus paradas seguidas */
    var R = [];
    C.forEach(function (x, k) { if (k === i || (k > i && x.st !== "hecho")) R = R.concat(paradas(x, s, nombre)); });
    var visto = valida ? arr(e.v) : [], pos = valida ? R.map(function (x) { return x.map; }).indexOf(e.m) : 0, ahora = pos >= 0 ? R[pos] : suelta;
    var sig = R.filter(function (x, k) { return k > pos && (x.map ? x.map !== ahora.map && visto.indexOf(x.map) < 0 : x.id !== ahora.id); })[0] || null;
    return { ahora: ahora, sig: sig };
  }

  /* Lo que se guarda en la historia cuando la narración llega a un mapa: cuál es, en qué capítulo y por cuáles ha pasado en él. */
  function visitar(e, map, cap) {
    var v = e && e.c === cap ? arr(e.v) : [];
    return { m: map, c: cap, v: v.filter(function (x) { return x !== map; }).concat([map]).slice(-40) };
  }

  /* ---------- volver a la escena anterior ----------
     s.escAtras es la lista de cambios de escena. Cada foto: { m: mapa que se deja, n: su nombre, c: capítulo, e: s.esc de antes,
     d: mapa al que se va, t y r: figuras y rumbo que tenía ese mapa al llegar, h: huella de las figuras ya colocadas }. */
  var TOPE_ATRAS = 12;
  function apunta(pila, foto) { var L = arr(pila); return foto && foto.m && foto.m !== foto.d ? L.concat([foto]).slice(-TOPE_ATRAS) : L; }

  /* El último cambio cuyo mapa todavía existe, y la lista que queda después de volver a él. */
  function anterior(pila, existe) {
    var L = arr(pila);
    for (var i = L.length - 1; i >= 0; i--) if (L[i] && L[i].m && existe(L[i].m)) return { foto: L[i], resto: L.slice(0, i) };
    return null;
  }

  /* Lo que queda apuntado en s.esc al volver: lo mismo que antes o, si ha cambiado el capítulo, el mapa dentro del actual. */
  function regreso(foto, esc, cap) { return txt(foto.c) === txt(cap) ? foto.e || null : visitar(esc, foto.m, cap); }

  function huella(fichas) {
    var t = JSON.stringify(arr(fichas)), h = 5381;
    for (var i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0;
    return t.length + "-" + h;
  }

  /* Las figuras que tenía el mapa cargado por error, o null si allí ya se ha jugado y hay que dejarlo como está. */
  function repone(foto, fichas) { return foto && Array.isArray(foto.t) && foto.h === huella(fichas) ? foto.t : null; }

  /* El lugar de la historia al que llega la narración cuando el máster no ha puesto la marca [MAPA]. El nombre tiene que ir
     detrás de un verbo de llegada en la misma frase; las preguntas, las condiciones y lo negado no cuentan. */
  var LLEGA = /\b(llegais|entrais|alcanzais|os encontrais en|estais en|volveis|regresais|bajais|subis|os adentrais|desembocais|el grupo (?:llega|entra|alcanza|vuelve|regresa))\b/g;
  function narrado(t, places) {
    var P = arr(places).filter(Boolean), hit = null;
    (txt(t).replace(/\[[^\]]*\]/g, " ").match(/[^.!?;\n]+[.!?;\n]?/g) || []).forEach(function (f) {
      if (/[¿?]/.test(f)) return;
      var k = clave(f), m, fin = -1;
      if (/(^|[^a-z])(si|cuando|antes de|no|sin que|para que)\s/.test(k)) return;
      LLEGA.lastIndex = 0;
      while ((m = LLEGA.exec(k))) fin = m.index;
      if (fin < 0) return;
      var r = k.slice(fin), N = nombrados(r, P.map(function (p) { return p.title; })), best = 1e9;
      P.forEach(function (p, i) { var d = N[i] ? donde(r, p.title) : -1; if (d >= 0 && d < best) { best = d; hit = p; } });
    });
    return hit;
  }

  g.ESCENAS = { deCapitulo: deCapitulo, mapas: mapas, visitar: visitar, narrado: narrado, apunta: apunta, anterior: anterior, regreso: regreso, huella: huella, repone: repone };
})(typeof window !== "undefined" ? window : globalThis);
