/* Crónicas D&D: las criaturas que pide una historia. Busca en el texto de la historia los nombres del bestiario y del
   listado cargado, y lee las que propone el modelo al generar la historia. Las cifras de cada criatura las pone la página.
   Sin dependencias y sin tocar la página: script normal (window.CRIATURAS), probado con node --test. */
(function (g) {
  "use strict";

  var TOPE = 12;
  /* Palabras que, sueltas, nombran un oficio y no una especie: "un capitán" no es un «Capitán bandido». */
  var OFICIOS = "capitan,jefe,mago,chaman,acolito,guardia,sacerdote,caballero,espia,noble,explorador,veterano,maton,lider,guerrero,arquero,asesino,druida,bardo,soldado,cultista,sectario,gran,gigante".split(",");

  function arr(v) { return Array.isArray(v) ? v : []; }
  function txt(v) { return typeof v === "string" ? v : v == null ? "" : String(v); }
  function clave(t) { return txt(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); }
  function esc(w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  /* El nombre como expresión: cada palabra admite su plural, y no puede ir pegada a otras letras. */
  function patron(k) { return new RegExp("(^|[^a-z0-9])" + k.split(" ").map(function (w) { return esc(w) + "(?:e?s)?"; }).join(" ") + "(?![a-z0-9])", "g"); }

  /* Los nombres de la lista que aparecen en el texto, en el orden de la lista. Un nombre largo tapa al corto que
     contiene; una especie suelta ("goblins") trae la primera variante de la lista que empieza por ella. */
  function enTexto(texto, nombres) {
    var t = clave(texto), L = arr(nombres).map(function (n, i) { return { n: txt(n), k: clave(n), i: i }; }).filter(function (x) { return x.k; }), hit = {};
    if (!t) return [];
    L.slice().sort(function (a, b) { return b.k.length - a.k.length; }).forEach(function (x) {
      var re = patron(x.k), ok = false;
      t = t.replace(re, function (m, pre) { ok = true; return pre + "·".repeat(m.length - pre.length); });
      if (ok) hit[x.i] = 1;
    });
    var cabezas = {};
    L.forEach(function (x) { var w = x.k.split(" "); if (w.length > 1 && w[0].length >= 3 && OFICIOS.indexOf(w[0]) < 0 && cabezas[w[0]] === undefined) cabezas[w[0]] = x.i; });
    Object.keys(cabezas).forEach(function (w) {
      var hay = L.some(function (x) { return hit[x.i] && x.k.split(" ").indexOf(w) >= 0; });
      if (!hay && patron(w).test(t)) hit[cabezas[w]] = 1;
    });
    return L.filter(function (x) { return hit[x.i]; }).map(function (x) { return x.n; });
  }

  /* Todo lo que la historia cuenta, sin los nombres de los PNJ (un tabernero llamado Lobo no es un lobo). */
  function texto(s) {
    if (!s || typeof s !== "object") return "";
    var o = [s.desc, s.zero];
    arr(s.chapters).forEach(function (c) { if (c) o.push(c.title, c.note, c.foes, c.leer, c.checks, c.ends, c.rest, c.mapHint); });
    arr(s.quests).forEach(function (q) { if (q) { o.push(q.title); arr(q.steps).forEach(function (h) { if (h) o.push(h.x); }); } });
    arr(s.notes).forEach(function (n) { if (n) o.push(n.title, n.text); });
    arr(s.npcs).forEach(function (n) { if (n) o.push(n.role, n.wants, n.secret); });
    arr(s.hooks).forEach(function (h) { o.push(typeof h === "string" ? h : ""); });
    return o.map(txt).filter(Boolean).join("\n");
  }

  /* Lo que devuelve el modelo en "criaturas": [{nombre, vd, aspecto}] o nombres sueltos. */
  function leer(v) {
    var visto = {}, L = [];
    arr(v).forEach(function (x) {
      if (L.length >= TOPE) return;
      var o = typeof x === "string" ? { nombre: x } : x && typeof x === "object" ? x : {}, n = txt(o.nombre).replace(/\s+/g, " ").trim().slice(0, 60), k = clave(n);
      if (!k || visto[k]) return;
      visto[k] = 1;
      L.push({ n: n, vd: txt(o.vd).trim().slice(0, 6), desc: txt(o.aspecto).replace(/\s+/g, " ").trim().slice(0, 300), libro: txt(o.manual).replace(/\s+/g, " ").trim().slice(0, 60) });
    });
    return L;
  }

  /* De los nombres candidatos, los que la historia no tiene todavía (mons: filas con el nombre en la posición 0). */
  function nuevas(mons, cand) {
    var hay = {};
    arr(mons).forEach(function (m) { if (Array.isArray(m)) hay[clave(m[0])] = 1; });
    return arr(cand).filter(function (n) { var k = clave(n); if (!k || hay[k]) return false; hay[k] = 1; return true; });
  }

  /* Las criaturas de la lista que el texto de la historia no nombra: están en la ficha, pero nada justifica que aparezcan. */
  function sueltas(s) {
    if (!s || typeof s !== "object") return [];
    var N = arr(s.mons).map(function (m) { return Array.isArray(m) ? txt(m[0]) : ""; }).filter(Boolean), hay = {};
    enTexto(texto(s), N).forEach(function (n) { hay[clave(n)] = 1; });
    return N.filter(function (n) { return !hay[clave(n)]; });
  }

  /* Lo que propone el modelo para integrar cada criatura: capítulo (0 si no vale), motivo y, si hace falta, un lugar nuevo.
     Solo valen las criaturas de la lista, una vez cada una. */
  function leerIntegracion(j, nombres, nCaps) {
    var K = {}, visto = {}, L = [];
    arr(nombres).forEach(function (n) { K[clave(n)] = txt(n); });
    arr(j && j.criaturas).forEach(function (x) {
      if (!x || typeof x !== "object") return;
      var k = clave(x.nombre), c = Math.round(parseFloat(x.capitulo)), lg = x.lugar && typeof x.lugar === "object" ? x.lugar : null;
      if (!K[k] || visto[k]) return;
      visto[k] = 1;
      var ln = lg ? txt(lg.nombre).replace(/\s+/g, " ").trim().slice(0, 60) : "";
      L.push({ n: K[k], ok: x.encaja === true, cap: c >= 1 && c <= nCaps ? c : 0, x: txt(x.motivo).replace(/\s+/g, " ").trim().slice(0, 400),
        lugar: ln ? { nombre: ln, descripcion: txt(lg.descripcion).replace(/\s+/g, " ").trim().slice(0, 200) } : null });
    });
    return L;
  }

  /* De los manuales aceptados en la historia (on: títulos), los que traen monstruos: los que el catálogo marca como
     bestiario y los que lo dicen en el título (Monster Manual, Volo, Mordenkainen, Fizban, Bigby…). */
  var BEST_RE = /bestiar|monst|volo|mordenkainen|fizban|bigby|creature|foes/i;
  function bestiarios(manuales, on) {
    var M = arr(manuales);
    return arr(on).filter(function (n) {
      var m = M.filter(function (x) { return x && x.t === n; })[0];
      return BEST_RE.test(n) || !!(m && BEST_RE.test(txt(m.tipo)));
    });
  }

  /* Lo que la IA tiene que saber para que las criaturas encajen con las reglas de la historia y con el grupo.
     o = { on: manuales aceptados, bestiarios: los que traen monstruos, grupo: [{ n, r, c, l }] } */
  function contexto(o) {
    o = o || {};
    var B = arr(o.bestiarios).map(txt).filter(Boolean), G = arr(o.grupo).filter(function (p) { return p && p.n; }).slice(0, 8), L = [];
    L.push(B.length ? "CRIATURAS DE ESTA PARTIDA: el bestiario de la SRD 5.2.1 y estos bestiarios: " + B.join(", ") + ". Puedes sacarlas de ahí con el nombre que tienen en el libro y decir en «manual» de cuál sale; no valen las de otros manuales." :
      "CRIATURAS DE ESTA PARTIDA: el bestiario de la SRD 5.2.1; no valen las de otros manuales.");
    L.push("Si ninguna encaja, puedes inventar una propia para esta historia (en «manual» pon «propia») con un valor de desafío coherente con lo que hace.");
    if (G.length) L.push("GRUPO: " + G.length + (G.length === 1 ? " personaje: " : " personajes: ") + G.map(function (p) {
      return txt(p.n).slice(0, 40) + " (" + [txt(p.r), txt(p.c), p.l ? "nivel " + p.l : ""].filter(Boolean).join(", ") + ")";
    }).join("; ") + ". Elige criaturas que pongan a prueba a este grupo en concreto: que no anulen de golpe lo que mejor hace ni dejen sin uso lo que sabe hacer, y que encajen con el tono, los lugares y los PNJ de la historia.");
    return L.join(" ");
  }

  /* De dónde sale una criatura de la historia y si sus cifras son estimadas por su VD.
     o = { enSrd: está en el bestiario del panel, enLista: está en tu listado cargado, libro: manual que dijo la IA o quien la creó } */
  function fuente(o) {
    o = o || {};
    var libro = txt(o.libro).trim();
    if (o.enSrd) return { t: "SRD 5.2.1", est: false };
    if (o.enLista) return { t: libro || "Tu listado", est: false };
    if (libro) return { t: clave(libro) === "propia" ? "Propia" : libro, est: true };
    return { t: "Sin manual", est: false };
  }

  /* El tamaño de una criatura de la historia va en su fila, detrás del aspecto (ASPECTO.POS, la 14). Con él, el libro
     para imprimir saca a 38 mm la ficha de las grandes. Se guarda siempre uno de los seis de TAMANOS, o nada. */
  var TAMANOS = ["diminuto", "pequeño", "mediano", "grande", "enorme", "gargantuesco"], POS_TAM = 15;
  var TAM_RE = [/^(?:diminut[oa]|tiny)$/, /^(?:pequen[oa]|small)$/, /^(?:median[oa]|medium(?: or small)?)$/, /^(?:grande|large)$/, /^(?:enorme|huge)$/, /^(?:gargantuesc[oa]|gargantuan)$/];
  function tamNorma(t) {
    var k = typeof t === "string" ? clave(t) : "", i = -1;
    TAM_RE.forEach(function (re, j) { if (i < 0 && re.test(k)) i = j; });
    return i < 0 ? "" : TAMANOS[i];
  }
  function tamano(m) { return Array.isArray(m) ? tamNorma(m[POS_TAM]) : ""; }
  /* Una fila nueva con ese tamaño. Sin tamaño, la fila que no lo tenía se queda como estaba, sin alargarla. */
  function conTamano(m, tam) {
    var n = arr(m).slice(), t = tamNorma(tam);
    if (!n.length || (!t && n.length <= POS_TAM)) return n;
    while (n.length < POS_TAM) n.push("");
    n[POS_TAM] = t;
    return n;
  }

  g.CRIATURAS = { TAMANOS: TAMANOS, POS_TAM: POS_TAM, tamNorma: tamNorma, tamano: tamano, conTamano: conTamano, fuente: fuente, bestiarios: bestiarios, contexto: contexto, TOPE: TOPE, clave: clave, enTexto: enTexto, texto: texto, leer: leer, nuevas: nuevas, sueltas: sueltas, leerIntegracion: leerIntegracion };
})(typeof window !== "undefined" ? window : globalThis);
