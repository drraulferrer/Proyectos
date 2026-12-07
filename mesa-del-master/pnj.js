/* Crónicas D&D: decisiones de los PNJ. Qué hace un personaje no jugador ante lo que acaban de hacer los jugadores.
   La decisión es una pregunta cerrada: una lista fija de acciones, cada una con un peso. El motor de IA pone los
   pesos; sin motor, los pone una tabla por actitud. El máster acepta, corrige o tira sobre ellos.
   Sin dependencias y sin tocar la página: se carga como script normal (window.PNJ) y se prueba con node --test. */
(function (g) {
  "use strict";

  /* Clave, nombre y qué significa. La lista es cerrada: lo que no esté aquí se descarta. */
  var ACCIONES = [
    { id: "atacar", nombre: "Atacar", que: "recurre a la violencia ahora" },
    { id: "amenazar", nombre: "Amenazar", que: "intimida o da un ultimátum sin llegar a las manos" },
    { id: "huir", nombre: "Huir", que: "se marcha, se esconde o pone distancia" },
    { id: "avisar", nombre: "Dar la alarma", que: "llama a otros o corre a avisar a alguien" },
    { id: "negociar", nombre: "Negociar", que: "pide algo a cambio o propone un trato" },
    { id: "mentir", nombre: "Mentir", que: "engaña, disimula u oculta lo que sabe" },
    { id: "revelar", nombre: "Revelar", que: "cuenta algo que callaba, quizá su secreto" },
    { id: "ayudar", nombre: "Ayudar", que: "colabora con el grupo sin pedir nada" },
    { id: "esperar", nombre: "Observar", que: "no se compromete y espera a ver qué pasa" }
  ];
  var ACTITUDES = ["hostil", "neutral", "aliado"];
  var MAX_APUNTES = 150, MARGEN = 0.15;

  /* Sin motor de IA: pesos de partida según la actitud del PNJ. */
  var TABLA = {
    hostil: { atacar: 35, amenazar: 25, mentir: 15, huir: 10, avisar: 10, negociar: 5 },
    neutral: { esperar: 30, negociar: 25, mentir: 15, ayudar: 10, huir: 10, amenazar: 10 },
    aliado: { ayudar: 40, revelar: 20, negociar: 20, esperar: 15, mentir: 5 }
  };
  /* Y cómo los mueve lo que hacen los jugadores. */
  var EMPUJES = [
    [/atac|golpe|hier|desenvain|amenaz|apunt|agarr|empuj/, { huir: 20, atacar: 15, avisar: 10 }, "Le están amenazando"],
    [/oro|moned|pag|soborn|ofre|trato|recompens/, { negociar: 30 }, "Le ofrecen algo a cambio"],
    [/cur|san|salv|ayud|proteg|liber/, { ayudar: 25, revelar: 10 }, "Le han ayudado"],
    [/mient|engañ|acus|sospech|descubr|prueba/, { mentir: 15, amenazar: 10, huir: 10 }, "Se siente descubierto"]
  ];
  var POR_ACTITUD = { hostil: "Les tiene por enemigos", neutral: "No les debe nada", aliado: "Está de su parte" };

  function txt(v, n) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n || 200); }
  function sinTildes(s) { return txt(s, 60).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function accion(id) { for (var i = 0; i < ACCIONES.length; i++) if (ACCIONES[i].id === id) return ACCIONES[i]; return null; }
  function nombre(id) { var a = accion(id); return a ? a.nombre : ""; }
  function actitud(v) { var t = sinTildes(v); return ACTITUDES.indexOf(t) >= 0 ? t : ""; }
  /* Un peso o una confianza pueden venir de 0 a 1 o de 0 a 100, como número o como texto. */
  function numero(v) { var n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : v; return typeof n === "number" && isFinite(n) ? n : NaN; }

  /* Ordena de mayor a menor y deja los pesos sumando 1. Sin ningún peso positivo no hay decisión. */
  function repartir(lista) {
    var total = lista.reduce(function (a, o) { return a + o.p; }, 0);
    if (!(total > 0)) return null;
    return lista.map(function (o) { return { id: o.id, p: o.p / total, motivo: o.motivo }; })
      .sort(function (a, b) { return b.p - a.p; });
  }

  function prompt(npc, reaccion, estado) {
    var n = npc || {};
    var ficha = ["Nombre: " + (txt(n.name, 80) || "sin nombre"), n.role ? "Papel: " + txt(n.role, 120) : "", n.where ? "Dónde está: " + txt(n.where, 120) : "",
      "Actitud hacia el grupo: " + (actitud(n.st) || "neutral"), n.wants ? "Qué quiere: " + txt(n.wants, 300) : "",
      n.secret ? "Secreto que los jugadores no conocen: " + txt(n.secret, 300) : ""].filter(Boolean).join("\n");
    return "Decide qué hace un personaje no jugador de una partida de rol ante lo que acaban de hacer los jugadores. " +
      "Piensa como ese personaje: actúa por lo que quiere, lo que teme y lo que sabe, no por lo que le conviene a la historia.\n\n" +
      "PERSONAJE\n" + ficha + "\n\nLO QUE ACABAN DE HACER O DECIR LOS JUGADORES\n" + (txt(reaccion, 1200) || "(nada en concreto: decide por la situación)") +
      "\n\nACCIONES POSIBLES (usa solo estas claves)\n" + ACCIONES.map(function (a) { return '- "' + a.id + '": ' + a.que; }).join("\n") +
      "\n\nResponde solo con JSON, sin más texto, con esta forma: " +
      '{"opciones":[{"accion":"clave","peso":0,"motivo":""}],"actitud":"hostil|neutral|aliado","confia":0}. ' +
      "Da entre dos y cuatro opciones, las más probables. «peso» va de 0 a 100 y entre todas suman 100. «motivo» es una frase corta en español, " +
      "desde el punto de vista del personaje. «actitud» es la que le queda hacia el grupo después de esto. «confia» va de 0 a 100: cuánto se fía de ellos ahora." +
      (estado ? "\n\nESTADO DE LA MESA\n\n" + String(estado).slice(0, 6000) : "");
  }

  /* Lo que devuelve el motor, reducido a acciones de la lista con pesos que suman 1. */
  function leer(j) {
    if (!j || typeof j !== "object" || !Array.isArray(j.opciones)) return null;
    var vistas = {}, lista = [];
    j.opciones.forEach(function (o) {
      if (!o || typeof o !== "object") return;
      var id = sinTildes(o.accion || o.id), p = numero(o.peso);
      if (!accion(id) || vistas[id] || !(p > 0)) return;
      vistas[id] = 1;
      lista.push({ id: id, p: p, motivo: txt(o.motivo, 200) });
    });
    var opciones = repartir(lista);
    if (!opciones) return null;
    var c = numero(j.confia);
    return { opciones: opciones, actitud: actitud(j.actitud), confia: isNaN(c) || c < 0 ? null : Math.min(1, c > 1 ? c / 100 : c) };
  }

  function reserva(st, reaccion) {
    var a = actitud(st) || "neutral", pesos = {}, motivos = {}, t = sinTildes(String(reaccion || "").slice(0, 1200).replace(/\s+/g, " "));
    Object.keys(TABLA[a]).forEach(function (k) { pesos[k] = TABLA[a][k]; motivos[k] = POR_ACTITUD[a]; });
    EMPUJES.forEach(function (e) {
      if (!e[0].test(t)) return;
      Object.keys(e[1]).forEach(function (k) { pesos[k] = (pesos[k] || 0) + e[1][k]; motivos[k] = e[2]; });
    });
    var opciones = repartir(Object.keys(pesos).map(function (k) { return { id: k, p: pesos[k], motivo: motivos[k] }; }));
    return { opciones: repartir(opciones.slice(0, 4)), actitud: "", confia: null };
  }

  function dividida(opciones, margen) {
    if (!Array.isArray(opciones) || opciones.length < 2) return false;
    return opciones[0].p - opciones[1].p < (typeof margen === "number" ? margen : MARGEN);
  }

  /* r es un número de 0 a 1 (Math.random): cada opción ocupa un tramo tan ancho como su peso. */
  function tirar(opciones, r) {
    if (!Array.isArray(opciones) || !opciones.length) return "";
    var x = typeof r === "number" && isFinite(r) ? r : 0, acc = 0;
    for (var i = 0; i < opciones.length; i++) { acc += opciones[i].p; if (x < acc) return opciones[i].id; }
    return opciones[opciones.length - 1].id;
  }

  /* Una decisión aceptada, en pequeño: sirve de historial y, más adelante, de ejemplo para medir otro motor. */
  function apunte(npc, reaccion, decision, elegida, por, ahora) {
    if (!decision || !Array.isArray(decision.opciones) || !accion(elegida)) return null;
    var n = npc || {};
    return {
      t: ahora, n: txt(n.name, 80), st: actitud(n.st) || "neutral", x: txt(reaccion, 300),
      o: decision.opciones.map(function (o) { return [o.id, Math.round(o.p * 100) / 100]; }),
      e: elegida, por: por === "ia" || por === "azar" ? por : "master"
    };
  }
  function guardar(lista, a) {
    var L = Array.isArray(lista) ? lista.slice() : [];
    if (a) L.push(a);
    return L.slice(-MAX_APUNTES);
  }

  function orden(npc, id, motivo) {
    var a = accion(id);
    if (!a) return "";
    var n = txt((npc || {}).name, 80) || "El PNJ", m = txt(motivo, 200);
    return "(Máster) " + n + " decide " + a.nombre.toLowerCase() + ": " + a.que + "." + (m ? " Motivo: " + m + "." : "") +
      " Narra su reacción respetando esa decisión, sin resolver por los jugadores lo que hacen después.";
  }

  /* ---------- modo autónomo: varios PNJ en una sola pregunta ---------- */

  var TRATOS = { maese: 1, hermano: 1, hermana: 1, senor: 1, senora: 1, dona: 1, capitan: 1, capitana: 1, padre: 1, madre: 1, viejo: 1, vieja: 1 };
  function claves(nombreDe) {
    return sinTildes(nombreDe).split(/[^a-z0-9ñ]+/).filter(function (w) { return w.length >= 4 && !TRATOS[w]; });
  }
  function vivo(n) { return n && typeof n === "object" && n.st !== "muerto" && txt(n.name, 80); }

  /* Deciden, como mucho, dos: primero los que se nombran en el texto y después los que están delante. */
  function implicados(npcs, texto, presentes) {
    var L = (Array.isArray(npcs) ? npcs : []).filter(vivo), P = Array.isArray(presentes) ? presentes : [], pal = {};
    String(texto == null ? "" : texto).slice(0, 4000).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9ñ]+/).forEach(function (w) { pal[w] = 1; });
    var nombrados = L.filter(function (n) { return claves(n.name).some(function (w) { return pal[w]; }); });
    var delante = L.filter(function (n) { return nombrados.indexOf(n) < 0 && P.indexOf(n.id) >= 0; });
    return nombrados.concat(delante).slice(0, 2);
  }

  /* Los PNJ vivos que actúan en una narración: su nombre y un verbo de acción en la misma frase. Que se les nombre no basta. */
  var ACTUA = /\b(dice|responde|contesta|pregunta|grita|susurra|murmura|grune|sonrie|rie|asiente|niega|habla|explica|anade|interrumpe|saluda|recibe|ofrece|senala|mira|camina|acerca|entra|aparece|llega|espera|levanta|ataca)\b/;
  function enEscena(npcs, texto) {
    var F = String(texto == null ? "" : texto).slice(0, 6000).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[.!?;\n]+/).filter(function (f) { return ACTUA.test(f); })
      .map(function (f) { var pal = {}; f.split(/[^a-z0-9ñ]+/).forEach(function (w) { pal[w] = 1; }); return pal; });
    return (Array.isArray(npcs) ? npcs : []).filter(vivo).filter(function (n) {
      var K = claves(n.name);
      return F.some(function (pal) { return K.some(function (w) { return pal[w]; }); });
    });
  }

  function fichaDe(n) {
    return ["- " + txt(n.name, 80), n.role ? "papel: " + txt(n.role, 120) : "", "actitud: " + (actitud(n.st) || "neutral"), n.wants ? "quiere: " + txt(n.wants, 300) : "",
      n.secret ? "secreto que los jugadores no conocen: " + txt(n.secret, 300) : ""].filter(Boolean).join("; ");
  }
  function promptVarios(npcs, reaccion, estado) {
    var L = (Array.isArray(npcs) ? npcs : []).filter(vivo);
    return "Decide qué hace cada uno de estos personajes no jugadores de una partida de rol ante lo que acaban de hacer los jugadores. " +
      "Piensa como cada personaje: actúa por lo que quiere, lo que teme y lo que sabe, no por lo que le conviene a la historia.\n\n" +
      "PERSONAJES\n" + L.map(fichaDe).join("\n") + "\n\nLO QUE ACABAN DE HACER O DECIR LOS JUGADORES\n" + (txt(reaccion, 1200) || "(nada en concreto: decide por la situación)") +
      "\n\nACCIONES POSIBLES (usa solo estas claves)\n" + ACCIONES.map(function (a) { return '- "' + a.id + '": ' + a.que; }).join("\n") +
      "\n\nResponde solo con JSON, sin más texto, con esta forma: " +
      '{"pnj":[{"nombre":"","opciones":[{"accion":"clave","peso":0,"motivo":""}],"actitud":"hostil|neutral|aliado","confia":0}]}. ' +
      "Una entrada por personaje, con su nombre tal como aparece arriba. En cada una, entre dos y cuatro opciones cuyos pesos, de 0 a 100, suman 100; " +
      "«motivo» es una frase corta en español desde el punto de vista del personaje; «actitud» es la que le queda hacia el grupo y «confia», de 0 a 100, cuánto se fía de ellos." +
      (estado ? "\n\nESTADO DE LA MESA\n\n" + String(estado).slice(0, 6000) : "");
  }
  /* Devuelve { idDelPnj: decisión }. Cada entrada se casa por el nombre; la primera gana. */
  function leerVarios(j, npcs) {
    var out = {}, L = (Array.isArray(npcs) ? npcs : []).filter(vivo);
    if (!j || typeof j !== "object" || !Array.isArray(j.pnj)) return out;
    j.pnj.forEach(function (e) {
      if (!e || typeof e !== "object") return;
      var k = sinTildes(e.nombre), pal = k.split(/[^a-z0-9ñ]+/);
      var n = L.filter(function (x) { return sinTildes(x.name) === k; })[0] ||
        L.filter(function (x) { return claves(x.name).some(function (w) { return pal.indexOf(w) >= 0; }); })[0];
      if (!n || out[n.id]) return;
      var d = leer(e);
      if (d) out[n.id] = d;
    });
    return out;
  }
  /* Sin máster delante: lo claro se acepta y lo dividido se tira sobre los pesos. */
  function resolver(decision, r) {
    if (!decision || !Array.isArray(decision.opciones) || !decision.opciones.length) return null;
    return dividida(decision.opciones) ? { id: tirar(decision.opciones, r), por: "azar" } : { id: decision.opciones[0].id, por: "ia" };
  }

  g.PNJ = {
    ACCIONES: ACCIONES, ACTITUDES: ACTITUDES, MAX_APUNTES: MAX_APUNTES, MARGEN: MARGEN, nombre: nombre, prompt: prompt, leer: leer,
    reserva: reserva, dividida: dividida, tirar: tirar, apunte: apunte, guardar: guardar, orden: orden,
    implicados: implicados, enEscena: enEscena, promptVarios: promptVarios, leerVarios: leerVarios, resolver: resolver
  };
})(typeof window !== "undefined" ? window : globalThis);
