/* Crónicas D&D: ritmo de la historia. Tramos, tensión, interludios y dificultad de los hitos.
   Aquí viven los textos que se le dan a la IA para crear historias y mapas y la revisión de la curva.
   Sin dependencias y sin tocar la página: se carga como script normal (window.RITMO) y se prueba con node --test. */
(function (g) {
  "use strict";

  /* Clave, nombre, tensión habitual y qué pide ese tramo a quien narra. */
  var TRAMOS = {
    entrada: ["Entrada", 1, "presenta el objetivo común y una primera decisión fácil de tomar"],
    exploracion: ["Exploración", 2, "reparte la información entre lugares y PNJ y deja más de un camino"],
    reto: ["Reto", 3, "plantea un obstáculo que admite varias soluciones: combate, ingenio o palabra"],
    interludio: ["Interludio", 1, "deja respirar: sin amenazas nuevas, con tiempo para descansar, hablar entre personajes, repartir botín y rehacer el plan"],
    retorno: ["Retorno", 3, "devuelve al grupo a un lugar o asunto conocido que ha cambiado por lo que hizo o por lo que ahora sabe"],
    climax: ["Clímax", 5, "reúne lo sembrado en una decisión, enfrentamiento o negociación con consecuencias visibles"],
    cierre: ["Cierre", 1, "muestra las consecuencias y deja atados los cabos"]
  };
  var CLAVES = Object.keys(TRAMOS);

  function es(k) { return typeof k === "string" && Object.prototype.hasOwnProperty.call(TRAMOS, k); }
  function txt(v, n) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n || 200); }
  /* Lo que cabe en los textos largos de un capítulo. El editor de la página usa los mismos topes. */
  var LIM = { foes: 3000, leer: 2000, checks: 2500, ends: 2500 };
  /* Como txt, pero lo que no cabe se corta entre palabras y termina en puntos suspensivos, para que se note. */
  function largo(v, n) { var t = txt(v, 1e5); return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…"; }
  /* Añade una frase a los enemigos de un capítulo; null si no cabe, para no recortar lo que ya había. */
  function anadeEnemigos(foes, x) { var t = [String(foes || "").trim(), String(x || "").trim()].filter(Boolean).join(" "); return t.length <= LIM.foes ? t : null; }
  function entre(v, a, b) { var n = parseInt(v, 10); return isFinite(n) ? Math.max(a, Math.min(b, n)) : 0; }
  function sinTildes(s) { return txt(s, 40).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  /* La IA puede escribir «Interludio», «pausa» o «jefe final»: se reduce a una de las claves o a nada. */
  function tramo(v) {
    var t = sinTildes(v);
    if (!t) return "";
    if (es(t)) return t;
    if (/interlud|pausa|respiro|descanso|transici/.test(t)) return "interludio";
    if (/cierre|epilogo/.test(t)) return "cierre";
    if (/climax|jefe|desenlace/.test(t)) return "climax";
    if (/retorno|regreso|vuelta/.test(t)) return "retorno";
    if (/explor|investig/.test(t)) return "exploracion";
    if (/entrada|inicio|gancho|llegada/.test(t)) return "entrada";
    if (/reto|combate|puzle|prueba|pico/.test(t)) return "reto";
    if (/final/.test(t)) return "climax";
    return "";
  }

  /* Lo que se guarda de un capítulo: tramo (k), tensión de 1 a 5 (ten), interludio que lo acompaña (rest)
     y, si se pidieron enemigos reactivos, cómo reaccionan (foes). Todo opcional. */
  function leerCapitulo(x) {
    x = x || {};
    var k = tramo(x.tramo), o = {};
    if (k) o.k = k;
    var t = entre(x.tension, 1, 5);
    if (t) o.ten = t; else if (k) o.ten = TRAMOS[k][1];
    var r = txt(x.interludio, 400);
    if (r && !/^(no|ninguno|ninguna|nada|-)\.?$/i.test(r)) o.rest = r;
    var f = largo(x.enemigos, LIM.foes);
    if (f && !/^(no|ninguno|nada|-)\.?$/i.test(f)) o.foes = f;
    [["leer", "leer"], ["tiradas", "checks"], ["desenlaces", "ends"]].forEach(function (q) {
      var v = largo(x[q[0]], LIM[q[1]]);
      if (v && !/^(no|ninguno|ninguna|nada|-)\.?$/i.test(v)) o[q[1]] = v;
    });
    return o;
  }

  /* Los ganchos de la historia: como mucho tres frases. */
  function leerGanchos(v) {
    return (Array.isArray(v) ? v : []).map(function (g) { return typeof g === "string" ? txt(g, 240) : ""; }).filter(Boolean).slice(0, 3);
  }

  /* El modelo de aventura publicada que siguen el generador de historias y el de aventuras para imprimir
     (está descrito entero en modelo-aventura.md). */
  function modeloAventura() {
    return "Modelo de aventura. La historia debe poder dirigirla alguien que no la ha escrito, como un módulo publicado. En «ganchos» da dos formas distintas de meter al grupo en la aventura (un encargo con su recompensa, un encuentro en el camino, un aliado que pide ayuda). " +
      "Cada capítulo es una escena con sus piezas: en «leer», entre 40 y 70 palabras para leer en voz alta al empezar, en segunda persona del plural y en presente, con lo que los personajes ven, oyen y huelen y sin decidir por ellos; en «tiradas», dos o tres pruebas previsibles con su característica, su habilidad y su CD (por ejemplo «Seguir el rastro: Sabiduría (Supervivencia) CD 12»), con CD entre 10 y 18 según la tensión del capítulo; en «desenlaces», qué cambia si el grupo lucha, si negocia y si fracasa o no hace nada. " +
      "Los PNJ hablan: lo que saben llega como rumores o testimonios, cada uno con una parte de la verdad. Ningún combate es obligatorio si hay con quien hablar. ";
  }

  /* Un hito llega como texto o como {paso, dificultad}. Se devuelven en orden de dificultad creciente,
     sin alterar el orden entre los que empatan o no la traen. */
  function leerHitos(arr, max) {
    var L = (Array.isArray(arr) ? arr : []).map(function (h, i) {
      var o = h && typeof h === "object" ? h : { paso: h };
      return { x: txt(o.paso || o.hito || o.texto, 160), d: entre(o.dificultad, 1, 5), i: i };
    }).filter(function (h) { return h.x; }).slice(0, max || 5);
    var hay = L.filter(function (h) { return h.d; }).length;
    if (hay === L.length) L.sort(function (a, b) { return a.d - b.d || a.i - b.i; });
    return L.map(function (h) { var o = { x: h.x }; if (h.d) o.d = h.d; return o; });
  }

  /* Reparto orientativo de tramos según el número de capítulos. No es una regla: la IA puede moverlo. */
  function plantilla(n) {
    if (n <= 3) return ["entrada y exploración, con un primer reto al final (tensión 2 a 3)", "segundo reto tras un interludio, con retorno a un lugar conocido (tensión 3 a 4)", "interludio breve antes del clímax y cierre (tensión 5)"];
    if (n <= 5) return ["entrada y exploración (tensión 1 a 2)", "primer reto (tensión 3)", "interludio y segundo reto, donde se consigue la llave del final (tensión 2 a 4)", "retorno a un lugar conocido que ha cambiado (tensión 3 a 4)", "interludio breve, clímax y cierre (tensión 5)"];
    return ["entrada (tensión 1)", "exploración (tensión 2)", "primer reto (tensión 3)", "interludio (tensión 1)", "segundo reto, donde se consigue la llave del final (tensión 4)", "retorno a un lugar conocido que ha cambiado (tensión 3)", "interludio largo y preparación (tensión 2)", "clímax y cierre (tensión 5)"];
  }

  /* Fundamentos que se piden siempre a una historia generada, haya plantilla de ritmo o no. */
  function fundamentos() {
    return "Fundamentos de la historia. Lo que empuja el conflicto (una persona, un grupo o un fenómeno) avanza con pasos y un plazo: di en la sinopsis qué ocurrirá si el grupo no hace nada. Lo que el grupo necesita saber para avanzar debe poder descubrirse por al menos tres vías distintas (un PNJ, un lugar, un objeto), para que no dependa de una sola tirada. Ningún capítulo se resuelve de una única manera ni decide por los personajes: describe la situación, lo que está en juego y lo que cambia según el resultado, no lo que hacen los jugadores. Cada PNJ quiere algo concreto que choca o encaja con lo que quieren otros. Un fallo complica la historia, no la detiene. ";
  }

  /* Instrucciones de ritmo para el generador de historias. */
  function ritmoHistoria(n) {
    return "Ritmo de la historia. La tensión debe crecer de principio a fin con respiros intercalados: no es una línea recta ni una sucesión de combates. Cada capítulo lleva «tramo» (una de estas claves: " + CLAVES.join(", ") + ") y «tension» de 1 a 5. " +
      "Un capítulo puede contener varias escenas, así que un pico de tensión no equivale a un capítulo. Reparto orientativo para " + n + " capítulos: " + plantilla(n).map(function (t, i) { return (i + 1) + ") " + t; }).join("; ") + ". " +
      "Reglas del ritmo: cada reto es más exigente que el anterior y pide algo distinto (si el primero fue combate, el segundo que sea ingenio o negociación); entre dos retos hay siempre un interludio; el interludio previo al clímax es el más largo; el clímax es el momento de mayor tensión y no tiene por qué ser un combate ni un jefe. " +
      "Los interludios quedan marcados: en «interludio» de cada capítulo escribe en una frase la pausa que lo acompaña (dónde descansa el grupo, qué puede hablar, preparar o descubrir con calma), o déjalo vacío si ese capítulo no tiene ninguna. Un interludio no es tiempo muerto: sirve para que los personajes hablen, para sembrar una pista o para que se vea una consecuencia de lo ya hecho. " +
      "En el retorno el grupo vuelve a un sitio o a un asunto que ya conoce y lo encuentra cambiado. En el segundo reto se consigue lo que abre el final: una llave, un pacto, un dato o un recurso. " +
      "Hitos con dificultad creciente: cada hito lleva «dificultad» de 1 a 5 y dentro de cada misión van de menor a mayor. El primer hito de la misión principal es asequible (1 o 2) y el último es el más difícil de toda la historia (5). La dificultad del hito debe corresponder a la tensión del capítulo donde se logra. ";
  }

  function enemigosReactivos() {
    return "Enemigos reactivos. En «enemigos» de los capítulos con adversarios describe, en 120 palabras como máximo y solo para el máster: qué grupos hay y dónde está cada uno (quieto, de guardia o de patrulla); qué los alerta (ruido, un grito, una alarma, un avistamiento) y cuánto tardan en llegar. Si dos grupos pueden unirse, dilo con la palabra «convergencia», añade «Señal:» con lo que los personajes perciben antes de que ocurra y «Cómo evitarlo:» con al menos una manera de que no se junten (sigilo, distracción, negociación, otra ruta o retirada), y advierte de que el combate conjunto es bastante más peligroso que la suma por separado. No des por equilibrado ningún encuentro: eso lo decide el máster con el manual. Deja «enemigos» vacío donde no haya adversarios. ";
  }

  /* Cómo debe ser el mapa de batalla según el tramo. En inglés: va al generador de imágenes. */
  var MAPA = {
    entrada: "an arrival area with one obvious way in and two or three visible ways onward, open and readable, few obstacles",
    exploracion: "a branching layout with several connected areas, at least two alternative routes, a hidden or secondary passage and points of interest to investigate",
    reto: "a tactical space with a clear obstacle in the middle, cover, a chokepoint and a flanking route, so it can be solved by fighting, sneaking or cleverness",
    interludio: "a safe, sheltered place to rest: warm light, a fire or lamps, seats or bedrolls, a single defensible entrance, no hazards",
    retorno: "a place already visited that has visibly changed: damage, flooding, fire, barricades or new occupants, with a route that used to be open now blocked and a new one opened",
    climax: "a large dramatic set-piece arena with different heights, environmental hazards, scattered cover, a central focal feature and more than one way in and out",
    cierre: "a calm aftermath scene, wide and open, with signs of what just happened"
  };
  function mapaTramo(k) { return es(k) ? MAPA[k] : ""; }

  /* Para la descripción de «mapa_sugerido» al generar la historia. */
  function mapaHistoria() {
    return "El mapa de cada capítulo debe servir a su tramo: en la exploración, varias zonas conectadas y más de una ruta; en un reto, un obstáculo central con coberturas, un paso estrecho y un flanco; en un interludio, un refugio con una sola entrada y sin peligros; en el retorno, el mismo lugar de antes con cambios visibles; en el clímax, un escenario grande con alturas, peligros del entorno y más de una salida. ";
  }

  function etiqueta(c) {
    if (!c || !es(c.k)) return "";
    return TRAMOS[c.k][0] + (c.ten ? ", tensión " + c.ten + " de 5" : "");
  }

  /* Línea de un capítulo para el contexto del máster IA. */
  function ctxCapitulo(c, actual) {
    if (!c) return "";
    var o = "";
    if (es(c.k)) o += " [tramo: " + TRAMOS[c.k][0].toLowerCase() + (c.ten ? ", tensión " + c.ten + "/5" : "") + "]";
    if (c.rest) o += " [interludio: " + c.rest + "]";
    if (c.foes) o += " [enemigos, solo para ti: " + c.foes + "]";
    if (actual && c.checks) o += " [guía de tiradas: " + c.checks + "]";
    if (actual && c.ends) o += " [desenlaces previstos: " + c.ends + "]";
    return o;
  }

  /* Indicaciones de ritmo para el máster IA cuando la historia tiene tramos marcados. */
  function ctxNarrador(caps, actual) {
    caps = Array.isArray(caps) ? caps : [];
    if (!caps.some(function (c) { return c && (es(c.k) || c.rest); })) return "";
    var c = caps[actual] || null, o = "RITMO DE LA HISTORIA. La tensión crece de capítulo en capítulo con interludios marcados: respétalos. ";
    if (c && es(c.k)) o += "El capítulo en curso es de tramo «" + TRAMOS[c.k][0].toLowerCase() + "»" + (c.ten ? ", tensión " + c.ten + " de 5" : "") + ": " + TRAMOS[c.k][2] + ". ";
    if (c && c.rest) o += "Interludio previsto en este capítulo: " + c.rest + " Ofrécelo cuando el grupo supere el reto o lo pida, y no lo interrumpas con una amenaza nueva. ";
    o += "Ajusta la dureza de cada escena a la tensión del capítulo y a la dificultad del siguiente hito: lo primero se logra con poco, lo último exige todo lo aprendido. No encadenes dos escenas de máxima tensión sin un respiro entre ellas. ";
    if (caps.some(function (x) { return x && x.foes; })) o += "Los enemigos reaccionan a lo que hace el grupo según lo anotado en cada capítulo: antes de que lleguen refuerzos da siempre una señal que los jugadores puedan percibir y deja una forma de evitarlo. ";
    return o;
  }

  /* ---------- reloj de sesión: que la partida avance y cierre a su hora ----------
     o = { min: minutos jugados, plan: minutos previstos, sinAvance: turnos seguidos sin avance,
           callados: [personajes que llevan turnos sin actuar], combate: hay combate abierto }.
     Devuelve la fase y la orden que se le añade al narrador en ese turno ("" si no hay nada que decir). */
  function reloj(o) {
    o = o && typeof o === "object" ? o : {};
    var plan = Math.max(30, Math.min(480, parseInt(o.plan, 10) || 180)), min = Math.max(0, parseInt(o.min, 10) || 0), p = min / plan, quedan = Math.max(0, plan - min);
    var fase = p >= 1 ? "prorroga" : p >= 0.87 ? "cierre" : p >= 0.65 ? "climax" : p < 0.12 ? "apertura" : "desarrollo", L = [];
    /* La orden de cada fase se da una sola vez (o.dicho = la última fase ya avisada). Repetida en cada turno, el narrador
       cerraba todas sus respuestas con un «hasta la próxima sesión». */
    if (o.dicho === fase) { /* ya avisada */ } else
    if (fase === "apertura") L.push("La sesión acaba de empezar: sitúa la escena en dos frases y da al grupo un motivo para actuar ya.");
    else if (fase === "climax") L.push("Queda un tercio de la sesión: conduce lo que hay abierto hacia su momento de mayor tensión y no abras tramas nuevas.");
    else if (fase === "cierre") L.push("Quedan " + quedan + " minutos de sesión: " + (o.combate ? "resuelve el combate en marcha sin alargarlo" : "resuelve la escena en curso y no empieces un combate nuevo") + ", y prepara un final con un gancho para la próxima.");
    else if (fase === "prorroga") L.push("La sesión ha superado el tiempo previsto: " + (o.combate ? "acaba el combate en marcha cuanto antes y cierra" : "cierra en esta respuesta") + " con las consecuencias de lo ocurrido y un gancho para la próxima sesión.");
    if (!o.combate && (parseInt(o.sinAvance, 10) || 0) >= 4 && fase !== "prorroga")
      L.push("El grupo lleva " + parseInt(o.sinAvance, 10) + " turnos sin avanzar: introduce un hecho nuevo que obligue a decidir (alguien llega, algo se rompe, una pista clara) en lugar de describir más.");
    var C = (Array.isArray(o.callados) ? o.callados : []).map(function (x) { return txt(x, 40); }).filter(Boolean).slice(0, 3);
    if (C.length) L.push((C.length === 1 ? C[0] + " lleva" : C.join(", ") + " llevan") + " varios turnos sin actuar: termina dándole" + (C.length === 1 ? "" : "s") + " pie directamente.");
    return { fase: fase, plan: plan, min: min, quedan: quedan, orden: L.length ? "RELOJ DE LA SESIÓN. " + L.join(" ") : "" };
  }
  /* Tiempo jugado: suma lo que ha pasado desde el turno anterior, con un tope por turno (15 minutos). Así una pausa larga
     o volver a la partida otro día sin haber cerrado la sesión no agotan el reloj. */
  function jugado(ms, ultimo, ahora, tope) {
    var m = Math.max(0, +ms || 0), u = +ultimo || 0, t = tope > 0 ? tope : 15 * 60000;
    return u > 0 && ahora > u ? m + Math.min(ahora - u, t) : m;
  }
  /* Una respuesta hace avanzar la sesión si cambia de mapa, abre combate, pide una tirada o cumple un objetivo. */
  function avanza(texto) { return /\[(MAPA|COMBATE|TIRADA|OBJETIVO|TIENDA|MONEDAS)\b/i.test(String(texto || "")); }
  /* voz = { personaje: último turno en que actuó }. Callado es quien lleva «umbral» turnos o más sin hacerlo. */
  function callados(nombres, voz, turnoActual, umbral) {
    var u = umbral > 0 ? umbral : 5, t = parseInt(turnoActual, 10) || 0, v = voz && typeof voz === "object" ? voz : {};
    if (t < u) return [];
    return (Array.isArray(nombres) ? nombres : []).filter(function (n) { return t - (parseInt(v[n], 10) || 0) >= u; });
  }

  /* ---------- grupos que pueden juntarse ----------
     Se busca en el texto libre de «Enemigos», escrito por la IA o a mano: no se interpreta la escena, solo si la frase está.
     La señal es la que percibe el grupo; «a la señal del jefe» es entre enemigos y no cuenta. */
  var JUNTAN = "converg\\w*|refuerzos?|acud\\w+|(?:juntar|reunir|unir|sumar)(?:se|an)\\b|se (?:juntan?|junten?|unen|unan|suman|reunen|reunan)",
    SENAL = "senal(?:es)?|se (?:oyen?|oira[n]?|escuchan?|ven?|vera[n]?)|(?:personajes|jugadores|grupo|aventureros) (?:oyen?|ven?|notan?|perciben?|escuchan?|huelen?)|avis\\w+ (?:al grupo|a los (?:personajes|jugadores))",
    SALIDA = "evit\\w+|imped\\w+|sigilo\\w*|distra\\w+|negoci\\w+|soborn\\w+|rodear\\w*|(?:otra|ruta) (?:ruta|alternativa)|retirada|retirarse|huir|escapar|silenciar|atrancar|bloquear";
  function llano(s) { return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " "); }
  /* ¿Aparece en alguna frase sin que la frase lo niegue? «Señal: ninguna» y «no pueden juntarse» lo niegan;
     «para que no se junten» no, porque da por hecho que podrían. */
  function dice(texto, patron) {
    var re = new RegExp("\\b(?:" + patron + ")"), nada = new RegExp("\\b(?:" + patron + ")\\s*[:=]\\s*(?:no|ningun[oa]?|nada|nula|imposible)\\b"),
      niega = new RegExp("(?:^|[^a-z])(?:(?:no|sin|nunca|tampoco)(?: \\w+){0,2}?|ningun[oa]?(?: \\w+){0,5}?) (?:" + patron + ")"), salvo = new RegExp("\\bque no (?:\\w+ )?(?:" + patron + ")");
    return texto.split(/[.;\n]+/).some(function (f) { return re.test(f) && !nada.test(f) && (!niega.test(f) || salvo.test(f)); });
  }
  function convergencia(foes) {
    var t = llano(foes);
    if (!dice(t, JUNTAN)) return null;
    return { senal: dice(t.replace(/\ba (?:la|una) senal\b/g, ""), SENAL), salida: dice(t, SALIDA) };
  }
  function avisoConvergencia(c, i) {
    var v = c && c.st !== "hecho" ? convergencia(c.foes) : null;
    if (!v || (v.senal && v.salida)) return null;
    var falta = [], pon = [];
    if (!v.senal) { falta.push("qué señal avisa al grupo"); pon.push("«Señal:»"); }
    if (!v.salida) { falta.push("cómo evitarlo"); pon.push("«Cómo evitarlo:»"); }
    return { l: "warn", cap: i, t: "En el capítulo " + (i + 1) + " los enemigos pueden juntarse y no encuentro " + falta.join(" ni ") + ". Escríbelo en «Enemigos» detrás de " + pon.join(" y ") + "." };
  }

  /* Revisión de la curva. Solo mira la estructura (tramos, tensiones, interludios, dificultades y grupos que pueden juntarse):
     no juzga si la historia es buena. Devuelve [{l:"warn"|"info", t:texto, cap?:índice del capítulo}]. */
  function revisar(caps, misiones) {
    caps = Array.isArray(caps) ? caps : [];
    var I = [], add = function (l, t) { I.push({ l: l, t: t }); };
    var con = caps.filter(function (c) { return c && es(c.k); });
    if (con.length) {
      var pausa = function (c) { return !!c && (c.k === "interludio" || !!c.rest); };
      if (!caps.some(pausa)) add("warn", "La historia no tiene ningún interludio marcado: el grupo no tiene dónde respirar entre retos.");
      var max = 0, donde = -1;
      caps.forEach(function (c, i) { var t = (c && c.ten) || 0; if (t >= max) { max = t; donde = i; } });
      var ult = caps.length - 1;
      if (max && donde < ult - 1) add("warn", "La tensión más alta está en el capítulo " + (donde + 1) + " y no cerca del final: lo que viene después puede saber a poco.");
      if (!caps.some(function (c) { return c && c.k === "climax"; })) add("info", "Ningún capítulo está marcado como clímax.");
      for (var i = 1; i < caps.length; i++) {
        var a = caps[i - 1] || {}, b = caps[i] || {};
        if ((a.ten || 0) >= 4 && (b.ten || 0) >= 4 && !pausa(a) && !pausa(b)) add("warn", "Los capítulos " + i + " y " + (i + 1) + " son los dos de tensión alta y no hay interludio entre ellos.");
      }
      if (caps.length !== con.length) add("info", (caps.length - con.length) + " capítulos no tienen tramo asignado.");
    }
    caps.forEach(function (c, n) { var a = avisoConvergencia(c, n); if (a) I.push(a); });
    (Array.isArray(misiones) ? misiones : []).forEach(function (q) {
      var D = ((q && q.steps) || []).map(function (h) { return (h && h.d) || 0; }).filter(Boolean);
      for (var j = 1; j < D.length; j++) if (D[j] < D[j - 1]) { add("info", "Los hitos de «" + txt(q.title, 90) + "» no van de menor a mayor dificultad."); break; }
    });
    return I;
  }

  g.RITMO = {
    LIM: LIM, anadeEnemigos: anadeEnemigos,
    jugado: jugado, leerGanchos: leerGanchos, modeloAventura: modeloAventura, TRAMOS: TRAMOS, CLAVES: CLAVES, tramo: tramo, leerCapitulo: leerCapitulo, leerHitos: leerHitos, plantilla: plantilla,
    fundamentos: fundamentos, ritmoHistoria: ritmoHistoria, enemigosReactivos: enemigosReactivos, mapaTramo: mapaTramo,
    mapaHistoria: mapaHistoria, etiqueta: etiqueta, ctxCapitulo: ctxCapitulo, ctxNarrador: ctxNarrador, revisar: revisar, convergencia: convergencia,
    reloj: reloj, avanza: avanza, callados: callados
  };
})(typeof window !== "undefined" ? window : globalThis);
