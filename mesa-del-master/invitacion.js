/* Crónicas D&D: la invitación al sitio de jugadores y las franjas de nivel de una historia.
   La franja dice para qué niveles está pensada la historia: se explica a quien recibe la invitación y se pasa al
   generador para que ajuste el valor de desafío de las criaturas, la dificultad de las misiones y el peligro de
   los lugares. El nombre de la persona invitada viaja detrás de la almohadilla del enlace, que el navegador no
   envía al servidor.
   Sin dependencias y sin tocar la página: script normal (window.INVITACION), probado con node --test. */
(function (g) {
  "use strict";

  var TEXTO = 1200, NOMBRE = 40;

  var FRANJAS = [
    { id: "1-4", min: 1, max: 4, nombre: "Niveles 1 a 4", vd: ["1/8", "2"], jefe: "4",
      tono: "peligros de comarca: bandidos, bestias, un culto pequeño, una ruina cercana",
      misiones: "problemas de un pueblo o una comarca, con pruebas de dificultad entre 10 y 15",
      lugares: "sitios a pocos días de camino, con trampas y riesgos que un grupo novato puede sobrevivir",
      jugadores: "Los personajes empiezan casi sin experiencia, así que sirve uno recién creado." },
    { id: "5-10", min: 5, max: 10, nombre: "Niveles 5 a 10", vd: ["2", "8"], jefe: "12",
      tono: "amenazas para una región entera: señores de la guerra, monstruos con nombre, conspiraciones",
      misiones: "encargos que deciden la suerte de una ciudad o una región, con pruebas de dificultad entre 13 y 18",
      lugares: "fortalezas, ruinas profundas y tierras salvajes donde un error cuesta caro",
      jugadores: "Los personajes ya son gente curtida, con oficio y algún nombre en su tierra." },
    { id: "11-16", min: 11, max: 16, nombre: "Niveles 11 a 16", vd: ["5", "13"], jefe: "19",
      tono: "amenazas para reinos enteros: ejércitos, criaturas antiguas, magia que cambia el mapa",
      misiones: "empresas que afectan a reinos, con pruebas de dificultad entre 15 y 22",
      lugares: "lugares remotos u hostiles por sí mismos: otros planos, ciudadelas, las profundidades",
      jugadores: "Los personajes son figuras conocidas, con poder para cambiar el rumbo de un reino." },
    { id: "17-20", min: 17, max: 20, nombre: "Niveles 17 a 20", vd: ["10", "20"], jefe: "30",
      tono: "amenazas para el mundo: seres casi divinos, catástrofes, el final de una era",
      misiones: "empresas de las que depende el mundo, con pruebas de dificultad entre 18 y 30",
      lugares: "lugares legendarios donde el propio entorno puede matar",
      jugadores: "Los personajes están entre los más poderosos del mundo." }
  ];

  function franja(id) {
    for (var i = 0; i < FRANJAS.length; i++) if (FRANJAS[i].id === id) return FRANJAS[i];
    return null;
  }
  function entero(v, d) { var n = parseInt(v, 10); return isFinite(n) ? n : d; }
  function deNivel(n) {
    n = Math.max(1, Math.min(20, entero(n, 1)));
    for (var i = 0; i < FRANJAS.length; i++) if (n >= FRANJAS[i].min && n <= FRANJAS[i].max) return FRANJAS[i].id;
    return FRANJAS[0].id;
  }
  /* El nivel de partida, dentro de la franja si la hay. */
  function nivel(id, n) {
    var f = franja(id);
    n = Math.max(1, Math.min(20, entero(n, f ? f.min : 1)));
    return f ? Math.max(f.min, Math.min(f.max, n)) : n;
  }

  function paraJugadores(id, n) {
    var f = franja(id);
    if (!f) return "";
    var ini = n == null || n === "" ? 0 : nivel(id, n);
    return "Historia pensada para personajes de nivel " + f.min + " a " + f.max + "." + (ini ? " Se empieza en nivel " + ini + "." : "") + " " + f.jugadores;
  }

  function dificultad(id, n) {
    var f = franja(id);
    if (!f) return "";
    return "DIFICULTAD. La historia es para personajes de nivel " + f.min + " a " + f.max + (n ? ", que empiezan en nivel " + nivel(id, n) : "") + ". Ajusta todo a ese tramo: " + f.tono +
      ". Las criaturas corrientes tienen un valor de desafío entre " + f.vd[0] + " y " + f.vd[1] + ", y el enemigo final como mucho " + f.jefe +
      "; sube el valor de desafío de un capítulo al siguiente. Las misiones son " + f.misiones + ". Los lugares son " + f.lugares + ".";
  }

  function nombre(v) {
    if (typeof v !== "string") return "";
    return v.replace(/[<>&"`]/g, "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, NOMBRE).trim();
  }
  function enlace(base, para) {
    var n = nombre(para);
    return n ? base + "#para=" + encodeURIComponent(n) : base;
  }
  function leerPara(hash) {
    var m = /^#?para=([^&]*)/.exec(typeof hash === "string" ? hash : "");
    if (!m) return "";
    try { return nombre(decodeURIComponent(m[1])); } catch (e) { return ""; }
  }

  function txt(v, n) { return typeof v === "string" ? v.trim().slice(0, n) : ""; }
  function primera(s) { return !(s && Array.isArray(s.sessions) && s.sessions.length); }

  /* El encargo a la IA. En la primera invitación solo entra lo que los jugadores pueden saber (la introducción de
     la sesión cero); después, lo que ya se jugó en la mesa. o: { nivel, lugar, cuando, firma, grupo }. */
  function encargo(s, o) {
    o = o || {};
    s = s || {};
    var una = primera(s), L = [], C = Array.isArray(s.chapters) ? s.chapters : [], ahora = null;
    C.forEach(function (c) { if (!ahora && c && c.st === "curso") ahora = c; });
    L.push("Escribe la invitación a una partida de rol de mesa" + (s.system ? " (" + txt(s.system, 80) + ")" : "") + ". La lee una sola persona al abrir un sobre, así que háblale de tú, en español de España. Entre 70 y 130 palabras, en uno o dos párrafos, con el tono de la historia y sin saludo con nombre ni despedida: el nombre va en el sobre y la firma se añade aparte. No repitas la fecha, el lugar ni el nivel, que se muestran al lado. No reveles secretos, giros ni quién es el villano.");
    if (una) {
      L.push("Es la primera sesión: nadie ha jugado todavía. Presenta el mundo y el lugar donde empieza todo con lo que cualquiera sabría, deja una pregunta abierta que dé ganas de ir, y termina invitando a esa persona a enviar al máster su personaje para darle un sitio en la historia, o a construirlo juntos si todavía no lo tiene.");
      if (txt(s.zero, 1)) L.push("LO QUE LOS JUGADORES PUEDEN SABER:\n" + txt(s.zero, 1800));
      else if (txt(s.desc, 1)) L.push("SINOPSIS, SOLO PARA EL MÁSTER (úsala para acertar con el tono; no reveles nada que parezca un secreto):\n" + txt(s.desc, 1500));
      if (txt(s.hook, 1)) L.push("ESCENA INICIAL:\n" + txt(s.hook, 900));
    } else {
      var S = s.sessions.filter(function (x) { return x && txt(x.x, 1); }).slice(-3);
      L.push("La historia ya está en marcha. Recuerda en dos o tres frases dónde se quedó el grupo, usando solo lo que ya ocurrió en la mesa, y cierra con lo que tienen delante para que apetezca volver. No adelantes nada de lo que aún no han vivido.");
      if (S.length) L.push("LO QUE YA SE JUGÓ (de más antiguo a más reciente):\n" + S.map(function (x) { return "- " + (x.d ? x.d + ": " : "") + txt(x.x, 900); }).join("\n"));
      else if (txt(s.zero, 1)) L.push("LO QUE LOS JUGADORES SABEN DEL MUNDO:\n" + txt(s.zero, 1200));
      if (ahora && txt(ahora.title, 1)) L.push("CAPÍTULO EN CURSO (solo el título): " + txt(ahora.title, 120));
    }
    L.push("HISTORIA: " + (txt(s.title, 120) || "sin título"));
    if (txt(o.nivel, 1)) L.push("NIVEL (ya se muestra aparte): " + txt(o.nivel, 240));
    if (txt(o.cuando, 1) || txt(o.lugar, 1)) L.push("CITA (ya se muestra aparte): " + [txt(o.cuando, 80), txt(o.lugar, 120)].filter(Boolean).join(", "));
    if (Array.isArray(o.grupo) && o.grupo.length) L.push("PERSONAJES QUE YA ESTÁN EN EL GRUPO: " + o.grupo.slice(0, 12).map(function (x) { return txt(x, 60); }).filter(Boolean).join(", "));
    L.push("Responde solo con JSON, sin más texto, con esta forma: {\"texto\":\"\"}");
    return L.join("\n\n");
  }

  function leer(j) {
    var t = j && typeof j.texto === "string" ? j.texto : "";
    return t.replace(/\r/g, "").replace(/\*\*|__/g, "").replace(/[ \t]*—[ \t]*/g, ", ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, TEXTO);
  }

  /* El código de una mesa, escrito suelto, en grupos de cuatro («hvgm 56q4 5cat») o dentro del enlace de la invitación. */
  function codigoMesa(t) {
    t = typeof t === "string" ? t.trim() : "";
    var junto = /^[a-z0-9\s-]+$/i.test(t) ? t.replace(/[\s-]/g, "").toLowerCase() : "";
    if (/^[a-z0-9]{12}$/.test(junto)) return junto;
    var m = /[?&]m=([a-z0-9]{12})(?:[&#]|$)/.exec(t);
    return m ? m[1] : "";
  }

  g.INVITACION = { FRANJAS: FRANJAS, franja: franja, deNivel: deNivel, nivel: nivel, paraJugadores: paraJugadores, dificultad: dificultad,
    nombre: nombre, enlace: enlace, leerPara: leerPara, primera: primera, encargo: encargo, leer: leer, codigoMesa: codigoMesa };
})(typeof window !== "undefined" ? window : globalThis);
