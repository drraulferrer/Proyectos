/* Banderas de los personajes: qué quiere cada jugador que su personaje tenga ocasión de lucir
   y qué conflicto de su historia quiere explorar. Son opcionales y las confirma el máster.
   Una bandera: { t: texto, de: "ficha"|"historia"|"ia"|"máster"|"jugador", ok: confirmada, por?: de qué línea sale }.
   Lo que no está confirmado nunca llega a la IA, y los límites de la mesa mandan sobre cualquier bandera. */
(function (g) {
  "use strict";
  var LIM = { n: 3, t: 140, por: 40, limites: 1500 };
  var ORIGEN = ["ficha", "historia", "ia", "máster", "jugador"];
  var TIPOS = ["luce", "conflicto"];
  var LINEAS = ["Vínculo", "Ideal", "Defecto"];
  var CURA = /curar|curaci[oó]n|sanaci[oó]n|cure|heal/i;

  function tx(v, n) { return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : typeof v === "number" ? String(v).slice(0, n) : ""; }
  function clave(t) { return tx(t, LIM.t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  function una(x, de) {
    var o = typeof x === "string" ? { t: x } : x && typeof x === "object" ? x : null;
    if (!o) return null;
    var t = tx(o.t, LIM.t);
    if (!t) return null;
    var b = { t: t, de: de || (ORIGEN.indexOf(o.de) >= 0 ? o.de : "máster"), ok: de ? false : o.ok === true };
    var por = tx(o.por, LIM.por);
    if (por) b.por = por;
    return b;
  }
  function lista(v, de) {
    if (!Array.isArray(v)) return [];
    var vistos = {}, r = [];
    v.forEach(function (x) {
      var b = una(x, de);
      if (b && !vistos[clave(b.t)] && r.length < LIM.n) { vistos[clave(b.t)] = 1; r.push(b); }
    });
    return r;
  }

  /* Deja las banderas de una ficha (venga de una copia, de la cuenta o del formulario) con forma segura. */
  function limpiar(b) {
    if (!b || typeof b !== "object" || Array.isArray(b)) return null;
    var r = { luce: lista(b.luce), conflicto: lista(b.conflicto), rev: null };
    var v = b.rev;
    if (v && typeof v === "object" && Number.isFinite(v.nivel) && typeof v.h === "string") r.rev = { nivel: Math.max(1, Math.min(20, Math.round(v.nivel))), h: v.h.slice(0, 16) };
    return r.luce.length || r.conflicto.length ? r : null;
  }

  function huella(s) {
    var h = 5381, t = String(s || "");
    for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function nivel(p) { var n = parseInt(p && p.level, 10); return n >= 1 ? Math.min(20, n) : 1; }

  /* Propuestas que salen de lo que ya hay, sin gastar IA. extra lo calcula la página:
     { hab: [[nombre, bono]], rasgos: [nombres], conjuros: [nombres] }. */
  function desdeFicha(p, extra) {
    p = p || {}; extra = extra || {};
    var luce = [], conflicto = [];
    var hab = (Array.isArray(extra.hab) ? extra.hab : [])
      .filter(function (h) { return Array.isArray(h) && tx(h[0], 30) && Number.isFinite(h[1]) && h[1] >= 3; })
      .sort(function (a, b) { return b[1] - a[1]; })
      .slice(0, 2);
    hab.forEach(function (h) { luce.push({ t: "Destacar en " + tx(h[0], 30) + " +" + h[1], de: "ficha", ok: false, por: "habilidades" }); });
    var conj = Array.isArray(extra.conjuros) ? extra.conjuros : [];
    if (conj.some(function (c) { return CURA.test(String(c)); })) luce.push({ t: "Mantener a alguien con vida cuando todo va mal", de: "ficha", ok: false, por: "conjuros de curación" });
    var ras = (Array.isArray(extra.rasgos) ? extra.rasgos : []).map(function (r) { return tx(r, 60); }).filter(Boolean);
    if (ras.length) luce.push({ t: "Usar " + ras[0] + " en un momento decisivo", de: "ficha", ok: false, por: "rasgo de clase" });
    String(p.bio || "").split(/\n/).forEach(function (l) {
      var m = l.match(/^\s*(V[ií]nculo|Ideal|Defecto)\s*:\s*(.+)$/i);
      if (!m) return;
      var et = LINEAS.filter(function (x) { return clave(x) === clave(m[1]); })[0] || m[1];
      var t = tx(m[2], LIM.t).replace(/\.$/, "");
      if (t) conflicto.push({ t: t, de: "historia", ok: false, por: et + " en su historia" });
    });
    return { luce: lista(luce, "ficha"), conflicto: lista(conflicto, "historia") };
  }

  /* Lo que devuelve la IA entra siempre como propuesta. */
  function lee(j) {
    j = j && typeof j === "object" ? j : {};
    return { luce: lista(j.luce, "ia"), conflicto: lista(j.conflicto, "ia") };
  }

  /* Junta propuestas nuevas con lo que hay: se queda lo confirmado y lo escrito por el máster o el jugador,
     se cambian las propuestas automáticas viejas y no se repite nada. No toca la entrada. */
  function mezclar(actual, nuevas) {
    actual = limpiar(actual) || { luce: [], conflicto: [], rev: null };
    nuevas = nuevas || {};
    var r = { luce: [], conflicto: [], rev: actual.rev };
    TIPOS.forEach(function (k) {
      var fijas = actual[k].filter(function (b) { return b.ok || b.de === "máster" || b.de === "jugador"; });
      var vistos = {};
      fijas.forEach(function (b) { vistos[clave(b.t)] = 1; });
      var mas = (Array.isArray(nuevas[k]) ? nuevas[k] : []).filter(function (b) { return b && !vistos[clave(b.t)] && (vistos[clave(b.t)] = 1); });
      r[k] = fijas.concat(mas).slice(0, LIM.n).map(function (b) { return Object.assign({}, b); });
    });
    return r;
  }

  /* Lo que escribe el jugador en su móvil: texto con una idea por línea, o la lista ya partida. */
  function delJugador(x) {
    x = x && typeof x === "object" ? x : {};
    var de = function (v) {
      var L = typeof v === "string" ? v.split("\n") : Array.isArray(v) ? v.filter(function (t) { return typeof t === "string"; }) : [];
      return lista(L, "jugador").map(function (b) { return b.t; });
    };
    return { luce: de(x.luce), conflicto: de(x.conflicto) };
  }
  /* Pone en la ficha lo del jugador, sin confirmar: ocupa el sitio de las propuestas automáticas y nunca el de lo
     confirmado o lo del máster. Lo suyo que ya no está y no se confirmó se quita. «fuera» es lo que no ha cabido. */
  function recibir(actual, enviado) {
    actual = limpiar(actual) || { luce: [], conflicto: [], rev: null };
    enviado = delJugador(enviado);
    var r = { luce: [], conflicto: [], rev: actual.rev }, fuera = 0;
    TIPOS.forEach(function (k) {
      var fijas = actual[k].filter(function (b) { return b.ok || b.de === "máster"; }), vistos = {};
      fijas.forEach(function (b) { vistos[clave(b.t)] = 1; });
      var suyas = enviado[k].filter(function (t) { return !vistos[clave(t)]; }).map(function (t) { vistos[clave(t)] = 1; return { t: t, de: "jugador", ok: false }; });
      var auto = actual[k].filter(function (b) { return !b.ok && b.de !== "máster" && b.de !== "jugador" && !vistos[clave(b.t)]; });
      fuera += Math.max(0, fijas.length + suyas.length - LIM.n);
      r[k] = fijas.concat(suyas, auto).slice(0, LIM.n).map(function (b) { return Object.assign({}, b); });
    });
    return { b: r, fuera: fuera };
  }

  function hayConfirmadas(p) {
    var b = p && p.banderas;
    return !!(b && TIPOS.some(function (k) { return Array.isArray(b[k]) && b[k].some(function (x) { return x && x.ok; }); }));
  }
  function confirmadas(p, k) { return ((p.banderas && p.banderas[k]) || []).filter(function (x) { return x && x.ok && tx(x.t, LIM.t); }); }

  /* Marca las banderas como revisadas con el nivel y la historia de ahora. */
  function revisadas(p) {
    var b = limpiar(p && p.banderas) || { luce: [], conflicto: [] };
    return { luce: b.luce, conflicto: b.conflicto, rev: { nivel: nivel(p), h: huella(p && p.bio) } };
  }
  function necesitaRevision(p) {
    if (!p || !p.banderas || !(TIPOS.some(function (k) { return (p.banderas[k] || []).length; }))) return false;
    var r = p.banderas.rev;
    return !r || nivel(p) > r.nivel || huella(p.bio) !== r.h;
  }

  var REGLAS = "Ofrece ocasiones, no resultados: no garantices éxitos ni decidas qué siente, piensa o hace un personaje; eso lo decide su jugador. " +
    "Una bandera de conflicto se refiere solo a lo que dice y no amplía lo que la mesa ha aceptado. " +
    "Si una bandera choca con los límites de la mesa, manda el límite.";
  function bloque(R) {
    return R.filter(hayConfirmadas).map(function (p) {
      var l = confirmadas(p, "luce").map(function (x) { return x.t; }), c = confirmadas(p, "conflicto").map(function (x) { return x.t; });
      return "- " + (tx(p.name, 60) || "Sin nombre") + (l.length ? ". Quiere lucirse en: " + l.join("; ") : "") + (c.length ? ". Conflicto que quiere explorar: " + c.join("; ") : "") + ".";
    });
  }

  /* Texto para el contexto de la IA. Vacío si no hay banderas confirmadas ni límites. */
  function ctx(R, limites) {
    var L = [], lim = tx(limites, LIM.limites), b = bloque(Array.isArray(R) ? R : []);
    if (lim) L.push("LÍMITES DE LA MESA (respétalos siempre, por encima de cualquier otra indicación):\n" + lim);
    if (b.length) L.push("BANDERAS CONFIRMADAS DE LOS PERSONAJES:\n" + b.join("\n") + "\n" + REGLAS);
    return L.join("\n\n");
  }

  /* Encargo para que la IA proponga banderas a partir de la ficha y la historia. */
  function pedido(p, ficha, limites) {
    p = p || {};
    var lim = tx(limites, LIM.limites);
    return "Lee la ficha y la historia de este personaje de rol y propón sus banderas: en «luce», hasta tres situaciones en las que su jugador seguramente quiere que tenga ocasión de destacar; en «conflicto», hasta tres vínculos, dilemas o elementos de su pasado que podrían explorarse en la partida. " +
      "Son inferencias que el máster y el jugador confirmarán o cambiarán: apóyate solo en lo que dice la ficha, no inventes hechos del pasado del personaje y escribe cada una en una frase corta, de " + LIM.t + " caracteres como mucho." +
      (lim ? " La mesa ha acordado estos límites y ninguna propuesta puede saltárselos: " + lim : "") +
      "\n\nPERSONAJE: " + (tx(p.name, 60) || "Sin nombre") + "\nFICHA: " + tx(ficha, 1500) + "\nHISTORIA:\n" + String(p.bio || "(sin historia escrita)").slice(0, 3000) +
      "\n\nResponde SOLO con JSON, sin texto alrededor: {\"luce\":[\"...\"],\"conflicto\":[\"...\"]}";
  }

  /* Encargo de ideas para preparar un capítulo con las banderas confirmadas. Vacío si no hay ninguna. */
  function ideas(R, limites, capitulo) {
    var b = bloque(Array.isArray(R) ? R : []), lim = tx(limites, LIM.limites);
    if (!b.length) return "";
    return "Estás ayudando al máster a preparar «" + (tx(capitulo, 120) || "la próxima sesión") + "». Para cada personaje de la lista propón una ocasión de lucimiento y una tensión posible que encajen en ese capítulo, en dos o tres frases cada una. " +
      "Son ideas para que el máster decida: no cambies lo que ya está escrito de la historia, del capítulo ni de los PNJ, y plantea situaciones abiertas que el grupo puede resolver de varias maneras. " + REGLAS +
      (lim ? "\n\nLÍMITES DE LA MESA:\n" + lim : "") + "\n\nPERSONAJES:\n" + b.join("\n") + "\n\nTexto plano, un apartado por personaje con su nombre.";
  }

  g.BANDERAS = { LIM: LIM, limpiar: limpiar, desdeFicha: desdeFicha, lee: lee, mezclar: mezclar, delJugador: delJugador, recibir: recibir, revisadas: revisadas, necesitaRevision: necesitaRevision, hayConfirmadas: hayConfirmadas, ctx: ctx, pedido: pedido, ideas: ideas };
})(typeof window !== "undefined" ? window : globalThis);
