/* Crónicas D&D: resistencias e inmunidades de un personaje por su especie, clase, subclase y dotes.
   La tabla sale de la SRD 5.2.1 en español (CC BY 4.0). El aasimar no está en la SRD: solo se anotan sus dos tipos de daño.
   Lo de otros manuales se lee del resumen de cada rasgo que haya importado quien dirige.
   En el personaje se guardan solo las elecciones: res { clave: tipo } y resx, otras resistencias en texto.
   Módulo puro (window.RESIS); pruebas en servidor/resistencias.test.mjs. */
(function (g) {
  "use strict";

  var TIPOS = ["ácido", "contundente", "cortante", "frío", "fuego", "fuerza", "necrótico", "perforante", "psíquico", "radiante", "relámpago", "trueno", "veneno"];
  var ESTADOS = ["agarrado", "apresado", "asustado", "aturdido", "cegado", "derribado", "ensordecido", "envenenado", "hechizado", "incapacitado", "inconsciente", "paralizado", "petrificado"];
  var FISICO = ["contundente", "cortante", "perforante"], FURIA = "En furia";
  function menos() { var q = [].slice.call(arguments); return TIPOS.filter(function (t) { return q.indexOf(t) < 0; }); }

  /* t: tipos que resiste · e: estados a los que es inmune · si: cuándo (vacío, siempre) · lin: tipo por linaje · ops: tipos entre los que elige */
  var ESPECIES = {
    "Aasimar": { n: "Resistencia celestial", t: ["necrótico", "radiante"] },
    "Dracónido": { n: "Resistencia al daño", lin: { Azul: "relámpago", Blanco: "frío", Bronce: "relámpago", Cobre: "ácido", Negro: "ácido", Oro: "fuego", Oropel: "fuego", Plata: "frío", Rojo: "fuego", Verde: "veneno" } },
    "Enano": { n: "Resistencia enana", t: ["veneno"] },
    "Tiefling": { n: "Legado infernal", lin: { Abisal: "veneno", "Ctónico": "necrótico", Infernal: "fuego" } }
  };
  var CLASES = {
    "Bárbaro": [{ lv: 1, n: "Furia", t: FISICO, si: FURIA }],
    "Monje": [{ lv: 18, n: "Defensa superior", t: menos("fuerza"), si: "Mientras dura Defensa superior" }],
    "Paladín": [{ lv: 10, n: "Aura de coraje", e: ["asustado"] }]
  };
  var SUBS = {
    "Senda del berserker": [{ lv: 6, n: "Furia irracional", e: ["asustado", "hechizado"], si: FURIA }],
    "Patrón infernal": [{ lv: 10, n: "Resistencia infernal", ops: menos("fuerza") }],
    "Círculo de la tierra": [{ lv: 10, n: "Protección de la naturaleza", e: ["envenenado"], ops: ["frío", "fuego", "relámpago", "veneno"] }],
    "Cazador": [{ lv: 15, n: "Defensa de cazador experto", si: "Con su reacción", nota: "el tipo de daño que acaba de recibir" }],
    "Hechicería dracónica": [{ lv: 6, n: "Afinidad elemental", ops: ["ácido", "frío", "fuego", "relámpago", "veneno"] }],
    "Juramento de entrega": [{ lv: 7, n: "Aura de entrega", e: ["hechizado"] }]
  };
  var DOTES = { "Don del espíritu de la noche": { n: "Forma sombría", t: menos("psíquico", "radiante"), si: "En luz tenue u oscuridad" } };

  function llano(s) { return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); }
  function palabra(texto, n) { return (" " + llano(texto).replace(/[^a-z0-9ñ]+/g, " ") + " ").indexOf(" " + llano(n) + " ") >= 0; }
  function nombrados(texto, L) {
    var t = llano(texto), H = L.map(function (x) { return [t.search(new RegExp("\\b" + llano(x) + "s?\\b")), x]; }).filter(function (x) { return x[0] >= 0; });
    return H.sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
  }
  function unicos(L) { return L.filter(function (x, i) { return L.indexOf(x) === i; }); }
  function claveDe(L, texto) { return L.filter(function (k) { return palabra(texto, k); })[0] || ""; }

  /* Nivel en esa clase: el que lleve escrito («Bárbaro 3 / Mago 2») o el del personaje. */
  function nivelDe(p, clase) {
    var m = new RegExp(llano(clase) + "\\s*(\\d+)").exec(llano(p.cls));
    return m ? +m[1] : Math.max(1, parseInt(p.level, 10) || 1);
  }

  /* De una frase en prosa a tipos, estados y condición. Sin tipo reconocible queda como nota, para mirarlo en el manual. */
  var VERBO = /resistencia (?:al?|a los?) (?:tipos? de )?(?:danos? )?(?:de )?|inmun(?:e|idad)s? (?:al?|a los?) (?:estados? )?(?:de )?/g;
  var CONDICION = /mientras|en forma|al enfurec|cuando|emanaci|reaccion|puedes|eliges|sintonia/;
  function deTexto(nombre, texto) {
    var out = [];
    llano(texto).split(/[.;]\s*/).forEach(function (f) {
      var m, hallado = false;
      VERBO.lastIndex = 0;
      while ((m = VERBO.exec(f))) {
        var resto = f.slice(m.index + m[0].length).split(/ (?:y|e) (?:puedes|sumas|ventaja|lo |tienes|obtienes|un |reduc)|, (?:un |con |velocidad|vuelo|y (?:revivir|puedes))/)[0];
        var inm = m[0].indexOf("inmun") === 0, t = nombrados(resto, TIPOS), e = inm ? nombrados(resto, ESTADOS) : [];
        if (!t.length && !e.length) continue;
        var o = { n: nombre, si: CONDICION.test(f.slice(0, m.index)) ? "Con " + nombre : "" };
        if (e.length) o.e = e; if (t.length) o[inm ? "i" : "t"] = t;
        out.push(o); hallado = true;
      }
      if (!hallado && /resistencia(?![a-z])/.test(f)) out.push({ n: nombre, si: "Con " + nombre, nota: "mira el rasgo en su manual" });
    });
    return out;
  }

  function fuentes(p, libros) {
    var L = Array.isArray(libros) ? libros : [], F = [], lv = Math.max(1, parseInt(p.level, 10) || 1);
    function pon(de, k, L2) { (L2 || []).forEach(function (o, i) { F.push(Object.assign({}, o, { de: de, k: k + (i ? "-" + i : "") })); }); }
    var esp = claveDe(Object.keys(ESPECIES), p.race);
    if (esp) pon(esp, "especie", [ESPECIES[esp]]);
    Object.keys(CLASES).forEach(function (c) { if (palabra(p.cls, c)) pon(c, llano(c), CLASES[c].filter(function (x) { return nivelDe(p, c) >= x.lv; })); });
    var sub = Object.keys(SUBS).filter(function (s) { return p.sub && llano(s) === llano(p.sub); })[0];
    if (sub) pon(sub, "sub", SUBS[sub].filter(function (x) { return lv >= x.lv; }));
    var dotes = Array.isArray(p.feats) ? p.feats.map(function (f) { return llano(f).replace(/\s*\(.*$/, ""); }) : [];
    Object.keys(DOTES).forEach(function (d) { if (dotes.indexOf(llano(d)) >= 0) pon(d, "dote", [DOTES[d]]); });
    L.forEach(function (e) {
      if (!e) return; var n = llano(e.n);
      if (e.tipo === "subclase" && !sub && p.sub && n === llano(p.sub) && (!e.clase || palabra(p.cls, e.clase)))
        (Array.isArray(e.rasgos) ? e.rasgos : []).forEach(function (x) { if (x && lv >= (+x[0] || 3)) pon(e.n, "libro", deTexto(x[1], x[2])); });
      else if (e.tipo === "especie" && !esp && n && n === llano(p.race)) pon(e.n, "libro", deTexto(e.n, e.r));
      else if (e.tipo === "dote" && dotes.indexOf(n) >= 0) pon(e.n, "libro", deTexto(e.n, e.r));
    });
    return F;
  }

  /* Todo lo que resiste, con las elecciones ya resueltas. Una elección pendiente lleva ops y t vacío. */
  function de(p, libros) {
    if (!p || typeof p !== "object") return [];
    var res = p.res && typeof p.res === "object" ? p.res : {};
    var F = fuentes(p, libros).map(function (f) {
      var o = { de: f.de, n: f.n, k: f.k, t: f.t || [], i: f.i || [], e: f.e || [], si: f.si || "", nota: f.nota || "", ops: f.ops || null };
      if (f.lin) {
        var N = Object.keys(f.lin), l = N.filter(function (x) { return llano(x) === llano(p.lin); })[0] || N.filter(function (x) { return new RegExp("(?:linaje|legado)[^:.]*: ?" + llano(x) + "\\b").test(llano(p.traits)); })[0];
        if (l) { o.t = [f.lin[l]]; return o; }
        o.ops = unicos(N.map(function (x) { return f.lin[x]; })).sort(function (a, b) { return a.localeCompare(b, "es"); });
      }
      if (o.ops) o.t = o.ops.indexOf(res[o.k]) >= 0 ? [res[o.k]] : [];
      return o;
    });
    var x = typeof p.resx === "string" ? TIPOS.filter(function (t) { return palabra(p.resx, t); }) : [];
    return x.length ? F.concat([{ de: "Otras", n: "Otras", k: "otras", t: x, i: [], e: [], si: "", nota: "", ops: null }]) : F;
  }
  function elecciones(p, libros) { return de(p, libros).filter(function (o) { return o.ops; }).map(function (o) { return { k: o.k, n: o.n, ops: o.ops, v: o.t[0] || "" }; }); }

  /* Con la forma de una ficha de criatura, para calcular el daño con BICHO.dano y BICHO.inmune. */
  function ficha(p, libros, ahora) {
    var A = de(p, libros).filter(function (o) { return !o.si || (o.si === FURIA && ahora && ahora.furia); });
    function junta(k, orden) { var T = [].concat.apply([], A.map(function (o) { return o[k]; })); return orden.filter(function (t) { return T.indexOf(t) >= 0; }).join(", "); }
    var i = junta("i", TIPOS), e = junta("e", ESTADOS);
    return { r: junta("t", TIPOS), im: i + (e ? (i ? "; " : "") + e : ""), vu: "" };
  }

  function frase(o) {
    var q = [];
    if (o.t.length > 6) q.push("resiste todo salvo " + TIPOS.filter(function (t) { return o.t.indexOf(t) < 0; }).join(" y "));
    else if (o.t.length) q.push("resiste " + o.t.join(", "));
    if (o.i.length || o.e.length) q.push("inmune a " + o.i.concat(o.e).join(", "));
    if (o.nota) q.push("resistencia: " + o.nota);
    var t = q.join("; "); if (!t) return "";
    return (o.si ? o.si + ", " + t : t.charAt(0).toUpperCase() + t.slice(1)) + (o.n === o.de || o.si === "Con " + o.n ? "" : " (" + o.n + ")");
  }
  function resumen(p, libros) { return unicos(de(p, libros).map(frase).filter(Boolean)).join(". "); }

  /* Para quien asesora al crear: qué resistencias da cada opción. */
  function guia() {
    function linea(n, L) { return n + ": " + L.map(function (o) {
      return (o.lv ? "nivel " + o.lv + ", " : "") + (o.lin ? "según linaje, " + Object.keys(o.lin).map(function (k) { return k + " " + o.lin[k]; }).join(", ") : o.ops && !o.e ? "uno a elegir entre " + o.ops.join(", ")
        : frase({ de: "", n: o.n, t: o.t || [], i: [], e: o.e || [], si: o.si || "", nota: o.nota || (o.ops ? "uno según su terreno" : "") })); }).join(" · "); }
    return Object.keys(ESPECIES).map(function (k) { return linea(k, [ESPECIES[k]]); }).concat(Object.keys(CLASES).map(function (k) { return linea(k, CLASES[k]); }), Object.keys(SUBS).map(function (k) { return linea(k, SUBS[k]); })).join("\n");
  }

  g.RESIS = { TIPOS: TIPOS, de: de, elecciones: elecciones, ficha: ficha, resumen: resumen, guia: guia, deTexto: deTexto };
})(typeof window !== "undefined" ? window : globalThis);
