/* Crónicas D&D: el informe para los jugadores antes de la sesión 0.
   Es un texto para dar ganas de apuntarse y para que cada uno llegue con un personaje que encaje: dónde empieza la
   historia, qué se pide a los personajes, qué tono tiene, quién encaja, qué se cuenta por allí y qué traer pensado.
   No cuenta secretos ni lo que va a pasar. Lo escribe la IA con la introducción para jugadores, o se monta con la
   introducción de la sesión 0, y el máster lo retoca. Antes de publicarlo se compara con las notas del máster: los
   nombres que solo salen en ellas quedan vetados y, si alguno aparece en el informe, se avisa.
   Sin dependencias y sin tocar la página: script normal (window.INFORME), probado con node --test. */
(function (g) {
  "use strict";

  var LIM = { gancho: 320, mundo: 700, papel: 500, tono: 300, item: 180, items: 4, callar: 20, fugas: 8 };
  var TEXTOS = [["mundo", "Dónde empieza"], ["papel", "Qué se os pide"], ["tono", "Qué tono tiene"]];
  var LISTAS = [["encajan", "Personajes que encajan"], ["rumores", "Lo que se cuenta por allí"], ["preguntas", "Para traer pensado"]];
  var LETRA = "A-Za-zÁÉÍÓÚÜÑáéíóúüñ", MAYUS = /^[A-ZÁÉÍÓÚÜÑ]/;
  /* palabras que se escriben con mayúscula sin ser un nombre de la historia */
  var COMUNES = ["máster", "master", "sesión", "capítulo", "dungeons", "dragons", "nivel", "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
    "septiembre", "octubre", "noviembre", "diciembre", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo",
    /* tratamientos: en «Hermana Calia» el nombre que no debe salir es Calia */
    "maese", "maestro", "maestra", "hermano", "hermana", "padre", "madre", "señor", "señora", "doña", "alcalde", "alcaldesa", "capitán", "capitana",
    "sargento", "lord", "lady", "conde", "condesa", "duque", "duquesa", "barón", "baronesa", "príncipe", "princesa", "reina"];
  var SIN_PROSA = { id: 1, map: 1, pic: 1, img: 1, st: 1, tok: 1, body: 1, cu: 1 };

  function esObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  /* fuera caracteres de control, negritas de la IA y rayas largas, que la casa no usa */
  function pule(v) { return v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").replace(/\*\*|__/g, "").replace(/[ \t]*—[ \t]*/g, ", "); }
  function linea(v, n) { return typeof v === "string" ? pule(v).replace(/\s+/g, " ").trim().slice(0, n) : ""; }
  function parrafos(v, n) { return typeof v === "string" ? pule(v).replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, n) : ""; }
  function lista(v) { return (Array.isArray(v) ? v : []).map(function (x) { return linea(x, LIM.item); }).filter(Boolean).slice(0, LIM.items); }
  function sinVineta(x) { return typeof x === "string" ? x.replace(/^\s*(?:[-*•·]|\d{1,2}[.)])\s+/, "") : x; }

  function limpia(x) {
    if (!esObj(x)) return null;
    var o = { gancho: linea(x.gancho, LIM.gancho), mundo: parrafos(x.mundo, LIM.mundo), papel: parrafos(x.papel, LIM.papel), tono: linea(x.tono, LIM.tono) };
    LISTAS.forEach(function (c) { o[c[0]] = lista(x[c[0]]); });
    return o.gancho || o.mundo || o.papel || o.tono || LISTAS.some(function (c) { return o[c[0]].length; }) ? o : null;
  }
  function publico(x) { return esObj(x) && x.pub === true ? limpia(x) : null; }

  function secciones(x) {
    var o = limpia(x), S = [];
    if (!o) return S;
    TEXTOS.forEach(function (c) { if (o[c[0]]) S.push({ k: c[0], t: c[1], p: o[c[0]] }); });
    LISTAS.forEach(function (c) { if (o[c[0]].length) S.push({ k: c[0], t: c[1], l: o[c[0]] }); });
    return S;
  }

  /* Para copiarlo y enviarlo por mensaje. d: { titulo, datos: [líneas], enlace }. */
  function texto(x, d) {
    var o = limpia(x), B = [];
    if (!o) return "";
    d = d || {};
    B.push((linea(d.titulo, 120) ? linea(d.titulo, 120) + "\n" : "") + "Informe para la sesión 0");
    if (o.gancho) B.push(o.gancho);
    secciones(o).forEach(function (s) { B.push(s.t + "\n" + (s.p || s.l.map(function (i) { return "- " + i; }).join("\n"))); });
    var D = (Array.isArray(d.datos) ? d.datos : []).map(function (v) { return linea(v, 240); }).filter(Boolean);
    if (D.length) B.push(D.join("\n"));
    if (linea(d.enlace, 300)) B.push(linea(d.enlace, 300));
    return B.join("\n\n");
  }

  function txt(v, n) { return typeof v === "string" ? v.trim().slice(0, n) : ""; }

  /* El encargo a la IA. De la historia solo entra lo que los jugadores pueden saber: la introducción de la sesión 0.
     La sinopsis del máster solo se pasa si no hay introducción, y avisando de que es privada. Los nombres vetados
     viajan en una lista aparte, con la orden de no usarlos.
     o: { nivel, grupo, callar, adulto }. */
  function encargo(s, o) {
    s = s || {}; o = o || {};
    var L = [];
    L.push("Escribe el informe que el máster envía a los jugadores antes de la sesión cero de una partida de rol de mesa" + (txt(s.system, 1) ? " (" + txt(s.system, 80) + ")" : "") +
      ". Sirve para que les apetezca apuntarse y para que cada uno llegue con un personaje que encaje. Háblales de vosotros, en español de España, con el tono de la historia y sin frases de anuncio. " +
      "Cuenta solo lo que sabría cualquiera que viva en el lugar donde empieza todo. No reveles al villano, los secretos, los giros ni nada que ocurra después de la primera escena. " +
      "No inventes lugares, nombres ni hechos que no estén en el material. No uses rayas largas ni negritas.");
    L.push("Cada campo:\n- gancho: una o dos frases con la situación de partida y una pregunta abierta, 40 palabras como máximo.\n- mundo: el lugar donde empieza y cómo se vive allí, 80 palabras como máximo.\n" +
      "- papel: qué se pide a los personajes al empezar y qué está en juego a la vista de todos, 60 palabras como máximo.\n- tono: qué clase de aventura es y qué pesa más (investigar, hablar, explorar o combatir), en una o dos frases.\n" +
      "- encajan: tres tipos de personaje con motivos para estar allí, cada uno en una frase.\n- rumores: dos o tres cosas que se dicen por allí; pueden ser falsas y ninguna descubre el fondo de la historia.\n" +
      "- preguntas: tres preguntas para que cada jugador ate su personaje a la historia.");
    if (txt(s.zero, 1)) L.push("LO QUE LOS JUGADORES PUEDEN SABER:\n" + txt(s.zero, 1800));
    else if (txt(s.desc, 1)) L.push("SINOPSIS, SOLO PARA EL MÁSTER (úsala para acertar con el tono; no reveles nada que parezca un secreto):\n" + txt(s.desc, 1500));
    L.push("HISTORIA: " + (txt(s.title, 120) || "sin título"));
    if (txt(o.nivel, 1)) L.push("NIVEL: " + txt(o.nivel, 240));
    if (o.adulto) L.push("Es una historia para mayores de 18 años: dilo en «tono» en una frase, sin detalles.");
    if (Array.isArray(o.grupo) && o.grupo.length) L.push("PERSONAJES QUE YA ESTÁN EN EL GRUPO (no los describas): " + o.grupo.slice(0, 12).map(function (x) { return txt(x, 60); }).filter(Boolean).join(", "));
    var C = (Array.isArray(o.callar) ? o.callar : []).map(function (x) { return txt(x, 40); }).filter(Boolean).slice(0, LIM.callar);
    if (C.length) L.push("NO NOMBRES en ningún campo a: " + C.join(", "));
    L.push('Responde solo con JSON, sin más texto, con esta forma: {"gancho":"","mundo":"","papel":"","tono":"","encajan":[],"rumores":[],"preguntas":[]}');
    return L.join("\n\n");
  }

  function deLineas(t) { return typeof t === "string" ? t.split("\n").map(sinVineta).map(function (x) { return linea(x, LIM.item); }).filter(Boolean).slice(0, LIM.items) : []; }
  function aLineas(L) { return lista(L).join("\n"); }

  /* La IA a veces devuelve una lista como texto con saltos, o con viñetas y números. */
  function leer(j) {
    if (!esObj(j)) return null;
    var o = Object.assign({}, j);
    LISTAS.forEach(function (c) { var v = o[c[0]]; o[c[0]] = typeof v === "string" ? deLineas(v) : Array.isArray(v) ? v.map(sinVineta) : []; });
    return limpia(o);
  }

  /* Sin IA: las preguntas de la introducción pasan a «Para traer pensado», la primera frase hace de gancho y el
     resto cuenta dónde empieza. El máster completa lo demás a mano. */
  function deIntro(zero) {
    if (typeof zero !== "string" || !zero.trim()) return null;
    var P = [], R = [];
    pule(zero).split("\n").map(function (l) { return l.trim(); }).filter(Boolean).forEach(function (l) { (/\?$/.test(l) ? P : R).push(l); });
    var resto = R.join("\n\n"), m = /^([\s\S]+?[.!?…])(?:\s+|$)/.exec(resto), una = m && m[1].length <= LIM.gancho ? m[1] : "";
    return limpia({ gancho: una, mundo: una ? resto.slice(m[0].length) : resto, preguntas: P });
  }

  /* ---- nombres vetados: los que solo salen en las notas del máster ---- */
  function cadenas(v, L, hondo) {
    if (L.length > 3000 || hondo > 5) return L;
    if (typeof v === "string") { if (v.trim()) L.push(v); }
    else if (Array.isArray(v)) v.forEach(function (x) { cadenas(x, L, hondo + 1); });
    else if (esObj(v)) Object.keys(v).forEach(function (k) { if (!SIN_PROSA[k]) cadenas(v[k], L, hondo + 1); });
    return L;
  }
  /* Palabras con mayúscula de cuatro letras o más. Las que abren frase solo cuentan si todas = true (un campo de nombre). */
  function nombres(t, todas) {
    var re = new RegExp("[" + LETRA + "]+", "g"), m, R = [];
    while ((m = re.exec(t))) {
      var w = m[0];
      if (w.length < 4 || !MAYUS.test(w)) continue;
      var i = m.index - 1;
      while (i >= 0 && /[ \t«"'(¿¡]/.test(t[i])) i--;
      if (todas || (i >= 0 && !/[.!?…:\n]/.test(t[i]))) R.push(w);
    }
    return R;
  }
  function minusculas(L) { var o = {}; L.forEach(function (t) { (t.toLowerCase().match(new RegExp("[" + LETRA.toLowerCase() + "]+", "g")) || []).forEach(function (w) { o[w] = 1; }); }); return o; }
  /* o: { grupo: [nombres de los personajes jugadores], invitacion: "texto ya publicado" } */
  function vetados(s, o) {
    if (!esObj(s)) return [];
    o = o || {};
    var sabido = minusculas(cadenas([s.title, s.zero, o.invitacion, o.grupo], [], 0).concat(COMUNES));
    var C = [];
    cadenas([s.desc, s.trama, s.hooks, s.chapters, s.quests, s.metas, s.npcs, s.notes], [], 0).forEach(function (t) { C = C.concat(nombres(t, false)); });
    (Array.isArray(s.npcs) ? s.npcs : []).forEach(function (n) { if (n && typeof n.name === "string") C = C.concat(nombres(n.name, true)); });
    (Array.isArray(s.quests) ? s.quests : []).forEach(function (q) { if (q && typeof q.giver === "string") C = C.concat(nombres(q.giver, true)); });
    var visto = {};
    return C.filter(function (w) { var k = w.toLowerCase(); if (sabido[k] || visto[k]) return false; visto[k] = 1; return true; });
  }
  /* Los vetados que aparecen en el informe, en el orden en que salen. */
  function fugas(x, s, o) {
    var inf = limpia(x);
    if (!inf) return [];
    var t = [inf.gancho, inf.mundo, inf.papel, inf.tono].concat(inf.encajan, inf.rumores, inf.preguntas).join("\n"), V = {}, R = [];
    vetados(s, o).forEach(function (w) { V[w] = 1; });
    (t.match(new RegExp("[" + LETRA + "]+", "g")) || []).forEach(function (w) { if (V[w] && R.indexOf(w) < 0) R.push(w); });
    return R.slice(0, LIM.fugas);
  }

  g.INFORME = { LIM: LIM, TEXTOS: TEXTOS, LISTAS: LISTAS, limpia: limpia, publico: publico, secciones: secciones, texto: texto, encargo: encargo, leer: leer,
    deIntro: deIntro, vetados: vetados, fugas: fugas, aLineas: aLineas, deLineas: deLineas };
})(typeof window !== "undefined" ? window : globalThis);
