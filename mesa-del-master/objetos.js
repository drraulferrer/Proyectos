/* Crónicas D&D: los objetos de la historia. El registro de objetos mágicos, armas especiales, reliquias y llaves que
   importan en la trama, con de qué manual sale cada uno (los que acepta la historia), dónde está y su imagen.
   Objeto: { id, n (nombre), k (tipo), r (rareza), sint (sintonización), q (qué hace), a (aspecto), d (dónde está o
   quién lo tiene), libro, pic (id de la imagen en IndexedDB, obj-<pic>) }.
   Sin dependencias y sin tocar la página: script normal (window.OBJETOS), probado con node --test. */
(function (g) {
  "use strict";

  var TIPOS = [["arma", "Arma", "a weapon"], ["armadura", "Armadura o escudo", "an armor piece"], ["anillo", "Anillo", "a ring"], ["varita", "Varita, vara o bastón", "a wand"],
    ["pocion", "Poción", "a potion in a glass flask"], ["pergamino", "Pergamino", "a scroll"], ["maravilla", "Objeto maravilloso", "a wondrous item"],
    ["reliquia", "Reliquia o artefacto", "an ancient artifact"], ["llave", "Llave o pieza de la trama", "a key item"], ["otro", "Objeto", "a magic item"]];
  var RAREZAS = ["común", "poco común", "rara", "muy rara", "legendaria", "artefacto"];
  var ESTILO = "Dark fantasy item illustration, one single object centered and fully visible, floating over a dark velvet surface, dramatic rim light, subtle magical glow, moody purple and black background with mist, painterly detailed concept art, square format, no text, no frame, no hands, no people: ";

  function txt(v, max) { return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max || 200) : ""; }
  function norm(v) { return txt(v, 200).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  function tipoDe(v) {
    var t = norm(v);
    if (!t) return "otro";
    for (var i = 0; i < TIPOS.length; i++) if (t === TIPOS[i][0]) return TIPOS[i][0];
    var P = [["arma", /arma|espada|hacha|arco|daga|lanza|martillo|maza|ballesta|weapon|sword/], ["armadura", /armadura|escudo|yelmo|casco|cota|armor|shield/],
      ["anillo", /anillo|ring/], ["varita", /varita|vara|baston|cetro|wand|staff|rod/], ["pocion", /pocion|elixir|filtro|potion/], ["pergamino", /pergamino|scroll/],
      ["reliquia", /reliquia|artefacto|artifact|relic/], ["llave", /llave|key|trama/], ["maravilla", /maravill|wondrous|amuleto|capa|botas|guantes|bolsa|collar|cinturon|orbe/]];
    for (var j = 0; j < P.length; j++) if (P[j][1].test(t)) return P[j][0];
    return "otro";
  }
  function rarezaDe(v) { var t = norm(v); for (var i = RAREZAS.length - 1; i >= 0; i--) if (t === norm(RAREZAS[i])) return RAREZAS[i]; return ""; }
  function si(v) { return v === true || v === 1 || /^(si|sí|yes|true|requiere)/i.test(txt(String(v == null ? "" : v), 20)); }

  function limpia(o) {
    if (!o || typeof o !== "object") return null;
    var n = txt(o.n, 80); if (!n) return null;
    var r = { id: txt(o.id, 40), n: n, k: tipoDe(o.k), r: rarezaDe(o.r), sint: si(o.sint), q: txt(o.q, 400), a: txt(o.a, 300), d: txt(o.d, 160), libro: txt(o.libro, 60), pic: txt(o.pic, 40) };
    return r;
  }

  /* la respuesta de la IA: {objetos:[{nombre,tipo,rareza,sintonizacion,que,aspecto,donde,manual}]}. ya: nombres que ya están */
  function leer(j, ya) {
    var L = j && Array.isArray(j.objetos) ? j.objetos : [], visto = {};
    (Array.isArray(ya) ? ya : []).forEach(function (n) { visto[norm(n)] = 1; });
    return L.map(function (o) {
      if (typeof o === "string") o = { nombre: o };
      if (!o || typeof o !== "object") return null;
      var x = limpia({ n: o.nombre, k: o.tipo || o.nombre, r: o.rareza, sint: o.sintonizacion, q: o.que, a: o.aspecto, d: o.donde, libro: o.manual });
      if (!x || visto[norm(x.n)]) return null;
      visto[norm(x.n)] = 1; delete x.id; delete x.pic;
      return x;
    }).filter(Boolean).slice(0, 12);
  }

  /* c = { titulo, texto, libros (texto de EXPANSIONES.botinIA), ya: [nombres], nivel } */
  function encargo(c) {
    c = c || {};
    return "Lee esta historia de rol y haz el registro de los objetos que importan en ella: objetos mágicos, armas y armaduras especiales, reliquias, " +
      "llaves y piezas que mueven la trama. Entre 4 y 10, los que el grupo puede encontrar, perseguir o perder. No incluyas monedas ni equipo corriente. " +
      "Rareza adecuada a un grupo de nivel " + (c.nivel || 1) + " (común o poco común hasta nivel 4, rara como mucho hasta nivel 10), salvo una reliquia de la trama que no se pueda usar todavía. " +
      txt(c.libros, 900) + " En «aspecto» describe cómo se ve, para poder pintarlo. En «donde» di dónde está o quién lo tiene en la historia. " +
      "Responde solo con JSON, sin más texto: {\"objetos\":[{\"nombre\":\"\",\"tipo\":\"arma, armadura, anillo, varita, poción, pergamino, objeto maravilloso, reliquia o llave\",\"rareza\":\"\",\"sintonizacion\":false,\"que\":\"qué hace, en una o dos frases\",\"aspecto\":\"\",\"donde\":\"\",\"manual\":\"\"}]}" +
      "\n\nYA ESTÁN EN EL REGISTRO: " + ((c.ya || []).join(", ") || "ninguno") + "\n\nHISTORIA: " + txt(c.titulo, 120) + "\n" + String(c.texto || "").slice(0, 8000);
  }

  function tipo(k) { for (var i = 0; i < TIPOS.length; i++) if (TIPOS[i][0] === k) return TIPOS[i]; return TIPOS[TIPOS.length - 1]; }

  /* descripcion: una descripción en inglés ya redactada, que va tal cual detrás del estilo */
  function prompt(o, descripcion) {
    o = o || {};
    var d = txt(descripcion, 900);
    return ESTILO + (d || [txt(o.n, 80) || "magic item", tipo(o.k)[2], txt(o.a, 300)].filter(Boolean).join(", "));
  }

  function linea(o) {
    o = o || {};
    var lb = txt(o.libro, 60);
    return [o.k && o.k !== "otro" ? tipo(o.k)[1] : "Objeto", o.r, o.sint ? "requiere sintonización" : "", norm(lb) === "propio" ? "Propio" : lb].filter(Boolean).join(" · ");
  }

  function alBotin(o) { o = o || {}; return (txt(o.n, 80) + (o.r ? " (" + o.r + ")" : "") + (txt(o.q, 200) ? ": " + txt(o.q, 200) : "")).slice(0, 300); }

  function enBotin(o, botin) { var n = norm(o.n); return !!n && (botin || []).some(function (x) { return norm(x).indexOf(n) >= 0; }); }

  /* Comprobaciones sin IA. ctx = { libros: manuales aceptados, pnj: [{name, st}], botin: [texto], texto: capítulos, misiones y lugares }.
     Devuelve [{ l: "warn" | "info", t, id }] en el orden del registro. */
  function revisar(L, ctx) {
    L = Array.isArray(L) ? L : []; ctx = ctx || {};
    var ok = ["srd", "srd 5.2.1", "propio", "propia"].concat((ctx.libros || []).map(norm)), corpus = norm(ctx.texto || ""), W = [], visto = {};
    L.forEach(function (o) {
      if (!o || !txt(o.n, 80)) return;
      var n = norm(o.n).replace(/\s+/g, " "), add = function (l, t) { W.push({ l: l, t: t, id: o.id || "" }); };
      if (visto[n]) { add("warn", "«" + o.n + "» está dos veces en el registro."); return; }
      visto[n] = 1;
      var lb = txt(o.libro, 60), tiene = enBotin(o, ctx.botin), d = norm(o.d);
      if (lb && ok.indexOf(norm(lb)) < 0) add("warn", "«" + o.n + "» sale de «" + lb + "», un manual que esta historia no acepta.");
      if (d && !tiene) (ctx.pnj || []).forEach(function (p) { if (p && p.st === "muerto" && norm(p.name) && d.indexOf(norm(p.name)) >= 0) add("warn", "«" + o.n + "» lo tiene " + p.name + ", que ha muerto. Decide quién lo recoge o dónde queda."); });
      if (!d && !tiene) add("info", "«" + o.n + "» no dice dónde está ni quién lo tiene, así que el máster no sabe cómo hacerlo aparecer.");
      if ((o.k === "reliquia" || o.k === "llave") && !tiene && corpus.indexOf(n) < 0) add("info", "«" + o.n + "» es una pieza de la trama, pero no la nombran los capítulos, las misiones ni los lugares.");
    });
    return W;
  }

  /* el registro, en líneas, para el texto que lee la revisión con IA */
  function paraRevision(L, botin) {
    return (Array.isArray(L) ? L : []).filter(function (o) { return o && txt(o.n, 80); }).map(function (o) {
      return "- " + txt(o.n, 80) + " (" + linea(o) + "). Dónde: " + (txt(o.d, 160) || "sin decir") + "." + (enBotin(o, botin) ? " Ya lo tiene el grupo." : "");
    }).join("\n");
  }

  g.OBJETOS = { revisar: revisar, paraRevision: paraRevision, TIPOS: TIPOS, RAREZAS: RAREZAS, ESTILO: ESTILO, limpia: limpia, leer: leer, encargo: encargo, prompt: prompt, linea: linea, alBotin: alBotin, tipoDe: tipoDe };
})(typeof window !== "undefined" ? window : globalThis);
