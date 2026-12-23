/* Crónicas D&D: la ficha del personaje en PDF, con los bloques, el orden y los nombres de la hoja de 2024 en español
   (dos páginas de 603 × 774 puntos) y, detrás, la explicación de sus conjuros y rasgos. El dibujo es propio: no lleva
   logotipos ni ilustraciones. Los campos se llaman como en el PDF de D&D Beyond para que el panel la vuelva a leer.
     datos(o, HOJA, SKL): qué va en cada campo.  crea(datos): los bytes del PDF.  nombre(n, nivel): el del fichero.
   Usa pdfbase.js y oficial.js. Script normal (window.FICHAPDF), probado con node --test. */
(function (g) {
  "use strict";

  var B = g.PDFBASE, OF = g.OFICIAL, ANCHO = 603, ALTO = 774, txt = B.txt;
  var EN = { fue: ["STR", "Strength"], des: ["DEX", "Dexterity"], con: ["CON", "Constitution"], int: ["INT", "Intelligence"], sab: ["WIS", "Wisdom"], car: ["CHA", "Charisma"] };
  /* En el mismo orden que la tabla de habilidades de la página, con el nombre que llevan en la hoja. */
  var HAB = [["Acrobatics", "Acrobacias"], ["Athletics", "Atletismo"], ["Arcana", "Conocimiento arcano"], ["Deception", "Engaño"], ["History", "Historia"], ["Performance", "Interpretación"], ["Intimidation", "Intimidación"], ["Investigation", "Investigación"], ["Sleight of Hand", "Juego de manos"],
    ["Medicine", "Medicina"], ["Nature", "Naturaleza"], ["Perception", "Percepción"], ["Insight", "Perspicacia"], ["Persuasion", "Persuasión"], ["Religion", "Religión"], ["Stealth", "Sigilo"], ["Survival", "Supervivencia"], ["Animal Handling", "Trato con animales"]];
  /* Dónde va cada característica y sus habilidades. */
  var CAR = [["fue", 12, 189, [1]], ["des", 12, 307, [0, 8, 15]], ["con", 12, 453, []], ["int", 118, 112, [2, 4, 7, 10, 14]], ["sab", 118, 286, [9, 11, 12, 16, 17]], ["car", 118, 460, [3, 5, 6, 13]]];
  var ESPACIOS = [4, 3, 3, 3, 3, 2, 2, 1, 1], FILAS = 30, ARMAS = 6;

  function num(v) { return typeof v === "number" && isFinite(v) ? String(v).replace(".", ",") : ""; }
  function signo(v) { return typeof v === "number" && isFinite(v) ? (v < 0 ? "-" : "+") + Math.abs(v) : ""; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function baja(t) { return t.charAt(0).toLowerCase() + t.slice(1); }

  function campo(n, v, x, y, w, h, extra) { return Object.assign({ n: n, v: v || "", x: x, y: y, w: w, h: h, s: 10 }, extra || {}); }
  /* Las notas de un arma, en dos renglones partidos por una coma. Son dos campos: uno solo de dos líneas no se ve entero en el visor de Apple. */
  function renglones(v, w, s) {
    var P = txt(v).split(", "), a = "";
    if (B.ancho(txt(v), s) <= w) return ["", txt(v)];
    while (P.length > 1 && B.ancho(a + P[0] + ",", s) <= w) a += P.shift() + ", ";
    return [a.trim(), P.join(", ")];
  }
  function casilla(n, v, x, y, lado, extra) { return Object.assign({ n: n, v: !!v, casilla: true, x: x - lado / 2, y: y - lado / 2, w: lado, h: lado }, extra || {}); }

  /* ---- qué lleva la ficha ---- */

  /* Especie, clase, subclase y trasfondo. Una hoja publicada antes de llevarlos sueltos solo trae «Enano, Clérigo (Vida), nivel 5». */
  function identidad(h) {
    if (h.id) return h.id;
    var P = txt(h.sub).replace(/,? ?nivel \d+$/, "").split(", "), c = /^(.*?)(?: \((.*)\))?$/.exec(P.length > 1 ? P[P.length - 1] : h.cls || "") || [];
    return { esp: P.length > 1 || !h.cls ? P[0] : "", cls: c[1] || "", sub: c[2] || "", bg: "" };
  }

  /* Todo lo que hace falta para las dos páginas, ya resuelto. Lo que no se sabe queda en blanco: nunca un dato supuesto. */
  function prepara(o, H, SKL) {
    var h = o.h, R = o.rec || {}, X = R.ofi || {}, id = identidad(h), bg = o.trasfondo || {}, conj = [], ras = [], dot = [];
    var moch = lista(R.moch).length ? R.moch : lista(o.equipo), monedas = {}, cosas = [];
    moch.forEach(function (m) { var q = /^monedas? de (cobre|plata|electro|oro|platino)$/i.exec(txt(m.n)); if (q) monedas[q[1].toLowerCase()] = (monedas[q[1].toLowerCase()] || 0) + (m.c == null ? 1 : m.c); else if (txt(m.n)) cosas.push(m); });
    lista(o.sabe).forEach(function (x) { if (/^(Conjuro|Truco)/.test(x.m || "")) conj.push(x); else if (x.m === "Dote") dot.push(x); else if (x.m !== "Especie") ras.push(x); });
    if (!conj.length) conj = lista(h.conj).map(function (n) { return { n: n, lv: -1 }; });
    conj = conj.slice().sort(function (a, b) { return (a.lv < 0 ? 99 : a.lv) - (b.lv < 0 ? 99 : b.lv) || OF.enHoja(a.n).localeCompare(OF.enHoja(b.n), "es"); });
    return { h: h, R: R, X: X, id: id, T: h.bas ? null : H.tiradas(h, SKL), H: H, bg: bg, conj: conj, ras: ras, dot: dot, monedas: monedas, cosas: cosas, o: o,
      esp: lista(o.especie).length ? o.especie : txt(h.rasgos) ? [{ n: "", d: txt(h.rasgos) }] : [], ent: OF.entreno(id.cls),
      dote: lista(h.dotes).some(function (d) { return /^Iniciado en la magia/.test(d); }) };
  }

  /* Un conjuro que no es de su clase, en alguien con Iniciado en la magia, viene de la dote. */
  function deDote(p, c) { return p.dote && c.srd && lista(c.srd[3]).length && !lista(c.srd[3]).some(function (k) { return OF.llave(p.id.cls).split(" ").indexOf(OF.llave(k)) >= 0; }); }

  function ataques(p) {
    var h = p.h, L = [];
    if (p.T) L = OF.ataques({ ab: h.ab, bono: h.bono, cls: p.id.cls, niv: h.niv, moch: p.cosas, mae: p.X.mae, dotes: h.dotes, armas: p.o.armas });
    /* El arma que apuntó el máster, si no es ninguna de las que lleva: puede tener un bono propio. */
    if (h.dmg && h.atk != null && !L.some(function (a) { return a.d.indexOf(h.dmg + " ") === 0; })) L.unshift({ n: "Arma principal", b: signo(h.atk), d: txt(h.dmg), o: "" });
    return L.concat(p.conj.map(function (c) { return c.srd && OF.truco(c.srd, h); }).filter(Boolean));
  }

  function arriba(p) {
    var h = p.h, R = p.R, px = R.px, pg = lista(R.pg), dg = lista(R.dg), esc = p.cosas.some(function (m) { return /^escudo\b/i.test(m.n); });
    var L = [campo("CharacterName", txt(h.n), 24, 14, 216, 15, { s: 13, b: 1 }), campo("BACKGROUND", txt(p.id.bg), 24, 38, 119, 13), campo("CLASS", txt(p.id.cls), 148, 38, 96, 13), campo("RACE", txt(p.id.esp), 24, 59.5, 119, 13), campo("Subclass", txt(p.id.sub), 148, 59.5, 96, 13),
      campo("LEVEL", num(h.niv), 262, 30, 28, 16, { s: 14, b: 1, c: 1 }), campo("EXPERIENCEPOINTS", p.X.hito ? "Hitos" : px ? String(px.px) : "", 257, 54, 38, 13, { s: 9, c: 1 }),
      campo("AC", num(h.ca), 320, 34, 38, 26, { s: 20, b: 1, c: 1 }), casilla("Shield", esc, 339.3, 76, 9),
      campo("CurrentHP", num(pg[0]), 379, 36, 48, 32, { s: 20, c: 1 }), campo("TempHP", "", 438, 34, 43, 15, { s: 11, c: 1 }), campo("MaxHP", num(pg.length ? pg[1] : h.pg), 438, 56, 43, 14, { s: 11, c: 1 }),
      campo("HDSpent", dg.length ? num(dg[1] - dg[0]) : "", 491, 34, 38, 15, { s: 10, c: 1 }), campo("Total", dg.length ? dg[1] + "d" + dg[2] : "", 491, 56, 38, 14, { s: 10, c: 1 })];
    [0, 1, 2].forEach(function (i) { L.push(casilla("DeathSuccess" + (i + 1), false, 544 + i * 11, 45, 9), casilla("DeathFail" + (i + 1), false, 544 + i * 11, 66.5, 9)); });
    return L.concat(campo("ProfBonus", signo(h.bono), 41, 134, 34, 36, { s: 18, b: 1, c: 1 }), campo("Init", signo(h.ini), 228, 129, 69, 21, { s: 15, c: 1 }), campo("Speed", num(h.vel) ? num(h.vel) + " m" : "", 319, 129, 75, 21, { s: 15, c: 1 }),
      campo("SIZE", txt(p.X.tam || p.o.tam), 416, 129, 70, 21, { s: 13, c: 1 }), campo("Passive1", num(h.pp), 508, 129, 77, 21, { s: 15, c: 1 }), casilla("Inspiration", false, 57.5, 592, 14),
      campo("PLAYERNAME", txt(p.o.jugador), 53, 90, 140, 12, { s: 9 }), campo("CampaignName", txt(p.o.mesa), 236, 90, 176, 12, { s: 9 }),
      campo("Passive2", p.T ? num(10 + p.T.hab[12].m) : "", 485, 90, 20, 12, { s: 9, c: 1 }), campo("Passive3", p.T ? num(10 + p.T.hab[7].m) : "", 570, 90, 20, 12, { s: 9, c: 1 }));
  }

  function caracteristicas(p) {
    var L = [];
    CAR.forEach(function (c, k) {
      var x = c[1], y = c[2], i = p.H.ABK.indexOf(c[0]), T = p.T, e = EN[c[0]], fila = function (n, q, yy, tu) { L.push(casilla(n.replace("ST ", "") + "Prof", q && q.c, x + 9.5, yy, 8, { redonda: true, tu: tu + ": competencia" }), campo(n, q ? signo(q.m) : "", x + 13.6, yy - 6, 22, 11, { s: 8.5, c: 1, tu: tu })); };
      L.push(campo(e[0] + "mod", T ? signo(T.car[i].m) : "", x + 16, y + 23, 31, 23, { s: 15, b: 1, c: 1, tu: p.H.ABL[c[0]] + ": modificador" }), campo(e[0], T ? String(p.h.ab[c[0]]) : "", x + 52, y + 28, 29, 17, { s: 12, c: 1, tu: p.H.ABL[c[0]] + ": puntuación" }));
      fila("ST " + e[1], T && T.sal[i], y + 77, p.H.ABL[c[0]] + ": tirada de salvación");
      c[3].forEach(function (n, j) { fila(HAB[n][0], T && T.hab[n], y + 97 + j * 14, HAB[n][1]); });
    });
    return L;
  }

  function resumen(L) { return L.map(function (x) { return x.n && x.d ? x.n + ". " + x.d : x.n || x.d; }).join("\n"); }
  function corto(d) { var t = txt(d).split("\n")[0], m = /^.{25,}?[.](?= |$)/.exec(t); return m ? m[0] : t; }
  /* Las dotes de origen, en una frase; las demás, con la primera de su texto. */
  var DOTES = { "alerta": "Sumas tu bonificador por competencia a la iniciativa. Justo después de tirarla, puedes cambiarla con la de un aliado dispuesto.",
    "atacante salvaje": "Una vez por turno, al acertar con un arma, tiras dos veces sus dados de daño y eliges.", "habilidoso": "Competencia en tres habilidades o herramientas.",
    "iniciado en la magia": "Dos trucos y un conjuro de nivel 1, que lanzas una vez sin gastar espacio por descanso largo y, después, con espacio." };
  function enBreve(x, p) {
    var k = OF.llave(x.n.replace(/\s*\(.*$/, "")), suyos = k === "iniciado en la magia" ? p.conj.filter(function (c) { return deDote(p, c); }).map(function (c) { return OF.enHoja(c.n); }) : [];
    return (DOTES[k] || corto(txt(x.d).replace(/^Obtienes los siguientes beneficios:\n/, ""))) + (suyos.length ? " Son: " + suyos.join(", ") + "." : "");
  }
  function nombreRasgo(x) { return OF.enHoja(x.n); }
  function llevaUsos(x, p) {
    if (/^Impo(ner|sición)/.test(x.n)) return "reserva de " + 5 * p.h.niv + " PG" + (x.u && x.u.max && !x.u.q ? ", gastada" : "");
    return x.u && x.u.max ? x.u.q + " de " + x.u.max + (x.u.d === "c" ? ", descanso corto" : ", descanso largo") : "";
  }

  /* En dos columnas; si con su resumen no caben, solo los nombres, que el texto entero va detrás. */
  function rasgosDeClase(p) {
    var L = p.ras.map(function (x) { var u = llevaUsos(x, p); return { n: nombreRasgo(x) + (u ? " (" + u + ")" : ""), d: corto(x.d) }; }), W = 176, HH = 200, mitad = function (A) {
      var tot = 0, alt = A.map(function (x) { var n = B.lineas(resumen([x]), W - 6, 7.5).length; tot += n; return n; }), i = 0, s = 0;
      while (i < A.length && s + alt[i] / 2 <= tot / 2 + .01) s += alt[i++];
      return [A.slice(0, Math.max(i, 1)), A.slice(Math.max(i, 1))];
    };
    var C = mitad(L);
    if (C.some(function (c) { return B.cabe(resumen(c), W, HH, 8, 6).corta; })) C = mitad(L.map(function (x) { return { n: x.n, d: "" }; }));
    return C.map(function (c, i) { return campo("FeaturesTraits" + (i + 1), resumen(c), i ? 408 : 226, 353, W, HH, { multi: 1, s: 8, min: 6, tu: "Rasgos de clase" }); });
  }

  function cajas(p) {
    var A = ataques(p), L = [], E = p.ent, herr = [p.X.herr || txt(p.bg.h).replace(/^suministros de calígrafo$/, "Útiles de caligrafía")].concat(p.X.herr || !E ? [] : E.h).filter(Boolean).join(", ");
    for (var i = 0; i < ARMAS; i++) {
      var a = A[i] || {}, N = renglones(a.o, 118, 7), y = 199.5 + i * 19.5, k = i ? " " + (i + 1) : "";
      L.push(campo("Wpn Name" + k, a.n, 228, y, 104, 12.5, { s: 9 }), campo("Wpn" + (i + 1) + " AtkBonus", a.b, 336, y, 44, 12.5, { s: 9, c: 1 }), campo("Wpn" + (i + 1) + " Damage", a.d, 384, y, 73, 12.5, { s: 9 }), campo("Wpn Notes " + (i + 1), N[0], 462, y - 4, 124, 8, { s: 7, tu: "Notas" }), campo("Wpn Notes " + (i + 1) + "b", N[1], 462, y + 4.2, 124, 8.3, { s: 7, tu: "Notas (sigue)" }));
    }
    var esp = p.esp.map(function (x) { return { n: x.n ? OF.enHoja(x.n, true) : "", d: x.n ? corto(x.d) : x.d }; });
    L = L.concat(rasgosDeClase(p), campo("SpeciesTraits", resumen(esp), 226, 592, 166, 167, { multi: 1, s: 8, tu: "Atributos de especie" }), campo("Feats", resumen(p.dot.map(function (x) { return { n: x.n, d: enBreve(x, p) }; })), 411, 592, 176, 167, { multi: 1, s: 8, tu: "Dotes" }));
    ["Light", "Medium", "Heavy", "Shields"].forEach(function (n, j) { L.push(casilla("Armor" + n, E && E.a[j], [69, 104, 139.5, 177.5][j], 648.5, 9, { tu: "Armaduras: " + ["ligeras", "medias", "pesadas", "escudos"][j] })); });
    L.push(campo("Weapons", E ? E.w : "", 15, 666, 194, 50, { multi: 1, s: 9, tu: "Armas" }), campo("Tools", herr, 15, 726, 194, 33, { multi: 1, s: 9, tu: "Herramientas" }));
    p.sobran = A.slice(ARMAS);
    return L;
  }

  function tiempo(t) { return t.replace(/^Acción adicional.*/, "Adicional").replace(/^Reacción.*/, "Reacción").replace(/ o ritual$/i, ""); }
  function notas(p, c) {
    var x = c.srd, d = x ? txt(x[7]).replace(/^Concentración, /, "").replace(/^Instantáneo$/, "").replace(/minutos?/, "min") : "";
    return [deDote(p, c) ? c.lv ? "Dote: 1 gratis/desc. largo" : "Dote" : "", d ? baja(d) : ""].filter(Boolean).join(", ");
  }

  function magia(p) {
    var h = p.h, si = h.sdc != null, L = [campo("spellCastingAbility0", si ? p.H.ABL[p.o.cast] || "" : "", 25, 15, 108, 17, { s: 12, tu: "Aptitud mágica" }), campo("spellMod0", si && p.T && p.o.cast ? signo(p.H.mod(h.ab[p.o.cast])) : "", 15, 48, 30, 21, { s: 13, c: 1 }),
      campo("spellSaveDC0", num(h.sdc), 15, 75, 30, 21, { s: 13, c: 1 }), campo("spellAtkBonus0", signo(h.satk), 15, 103, 30, 21, { s: 13, c: 1 })], esp = lista(p.R.esp);
    ESPACIOS.forEach(function (max, i) {
      var x = [155, 243, 321][Math.floor(i / 3)], y = 90.5 + i % 3 * 14, e = esp[i] || [0, 0];
      L.push(campo("SlotsTotal" + (i + 1), e[1] ? String(e[1]) : "", x + 27, y - 6, 15, 11, { s: 9, c: 1, tu: "Espacios de nivel " + (i + 1) }));
      for (var j = 0; j < max; j++) L.push(casilla("SlotUsed" + (i + 1) + "_" + (j + 1), j < e[1] - e[0], x + 48 + j * 9.5, y, 8.5, { tu: "Espacio de nivel " + (i + 1) + " gastado" }));
    });
    for (var i = 0; i < FILAS; i++) {
      var c = p.conj[i], x = c && c.srd, y = 179.6 + i * 19.45;
      L.push(campo("spellLevel" + i, c && c.lv >= 0 ? c.lv ? String(c.lv) : "T" : "", 17, y, 21, 12, { s: 9, c: 1, tu: "Nivel (T: truco)" }), campo("spellName" + i, c ? OF.enHoja(c.n) : "", 42, y, 108, 12, { s: 9, tu: "Nombre" }), campo("spellCastingTime" + i, x ? tiempo(txt(x[4])) : "", 154, y, 36, 12, { s: 7.5, tu: "Tiempo de lanzamiento" }),
        campo("spellRange" + i, x ? txt(x[5]) : "", 193, y, 36, 12, { s: 7.5, tu: "Alcance" }), campo("spellNotes" + i, c ? notas(p, c) : "", 304, y, 88, 12, { s: 7.5, tu: "Notas" }),
        casilla("spellC" + i, x && /concentración/i.test(x[7]), 243, y + 5.5, 8, { tu: "Concentración" }), casilla("spellR" + i, x && /ritual/i.test(x[4]), 265, y + 5.5, 8, { tu: "Ritual" }), casilla("spellM" + i, x && /\bM\b/.test(x[6]), 286.5, y + 5.5, 8, { tu: "Material" }));
    }
    return L;
  }

  function equipo(p) {
    return p.cosas.map(function (m) { var kg = (p.X.peso || {})[OF.llave(m.n)], c = m.c == null ? 1 : m.c; return (m.c != null ? m.c + " × " : "") + txt(m.n) + (kg ? " (" + num(Math.round(kg * c * 100) / 100) + " kg)" : ""); }).join("\n");
  }
  function derecha(p) {
    var X = p.X, L = [campo("Appearance", txt(X.asp), 411, 33, 176, 69, { multi: 1, s: 9, tu: "Aspecto" }), campo("CharacterBackstory", txt(X.his) || txt(p.o.historia), 411, 136, 176, 143, { multi: 1, s: 9, min: 6, tu: "Historia y personalidad" }), campo("ALIGNMENT", txt(X.alin), 412, 288, 174, 13),
      campo("Languages", txt(X.idi), 411, 342, 176, 34, { multi: 1, s: 9, tu: "Idiomas" }), campo("Equipment", equipo(p), 411, 410, 176, 174, { multi: 1, s: 9, min: 6, tu: "Equipo" })];
    [0, 1, 2].forEach(function (i) { L.push(casilla("Attuned" + (i + 1), false, 423, 603 + i * 20, 9), campo("AttunedItem" + (i + 1), "", 432, 596 + i * 20, 153, 12, { s: 9 })); });
    ["cobre", "plata", "electro", "oro", "platino"].forEach(function (n, i) { L.push(campo(["CP", "SP", "EP", "GP", "PP"][i], num(p.monedas[n]), 414 + i * 35.4, 706, 29, 16, { s: 11, c: 1, tu: "Monedas de " + n })); });
    return L;
  }

  /* Las explicaciones: cada conjuro y rasgo con su texto y la página del manual. */
  function entradas(p) {
    var X = p.X, cls = p.id.cls, ref = function (n, pre) { var q = OF.pagina(n, X.pag, cls) || (pre && OF.pagina(pre, X.pag, cls)); return q ? "PHB 2024 p. " + q : ""; }, mae = lista(X.mae);
    var arma = function (n) { return lista(p.o.armas).filter(function (a) { return a.n === n; })[0]; };
    var S = [{ t: "Conjuros", L: p.conj.filter(function (c) { return c.d; }).map(function (c) { return { n: OF.enHoja(c.n), r: ref(c.n), m: c.m + (deDote(p, c) ? " · de la dote Iniciado en la magia" + (c.lv ? ": una vez por descanso largo sin gastar espacio; después, con espacio" : "") : ""), d: c.d }; }) },
      { t: "Rasgos de clase", L: p.ras.map(function (x) {
        var extra = /^Maestría con armas/.test(x.n) ? mae.map(function (n) { var a = arma(n), q = a && (p.o.maestrias || {})[a.m]; return q ? "\n" + n + " (" + a.m + "). " + q : ""; }).join("") : "";
        return { n: nombreRasgo(x), r: ref(x.n), m: llevaUsos(x, p), d: txt(x.d) + extra }; }) },
      { t: "Atributos de especie", L: p.esp.map(function (x) { var n = x.n ? OF.enHoja(x.n, true) : ""; return { n: n || txt(p.id.esp), r: x.n ? ref(n === "Habilidoso" ? "Habilidoso (especie)" : n) : "", m: "", d: x.d }; }) },
      { t: "Dotes", L: p.dot.map(function (x) { return { n: x.n, r: ref(x.n, x.n.replace(/\s*\(.*$/, "")), m: "", d: x.d }; }) },
      { t: "Más ataques", L: lista(p.sobran).map(function (a) { return { n: a.n, r: "", m: a.b + " · " + a.d, d: a.o }; }) },
      { t: "Más conjuros", L: p.conj.slice(FILAS).filter(function (c) { return !c.d; }).map(function (c) { return { n: c.n, r: "", m: "", d: "" }; }) },
      { t: "Estado", L: [p.R.cans ? "Cansancio: nivel " + p.R.cans : ""].concat(lista(p.o.estado).map(txt)).filter(Boolean).map(function (n) { return { n: n, r: "", m: "", d: "" }; }) }];
    [["Aspecto", X.asp, 69, 6], ["Historia y personalidad", X.his || p.o.historia, 143, 6], ["Equipo", equipo(p), 174, 6]].forEach(function (c) { if (B.cabe(txt(c[1]), 176, c[2], 9, c[3]).corta) S.push({ t: c[0], L: [{ n: "", r: "", m: "", d: txt(c[1]) }] }); });
    return S.filter(function (s) { return s.L.length; });
  }

  /* o: { h: la hoja publicada, rec: su progreso (rec.ofi: lo que solo sale aquí), sabe: conjuros, rasgos y dotes con su texto, especie: [{n,d}],
     tam, trasfondo: {h}, armas, maestrias, jugador, mesa, historia, cast, estado, equipo, nota }. */
  function datos(o, H, SKL) {
    var p = prepara(o, H, SKL);
    return { paginas: [arriba(p).concat(caracteristicas(p), cajas(p)), magia(p).concat(derecha(p))], textos: entradas(p), titulo: [txt(o.h.n), [txt(p.id.cls), o.h.niv].filter(Boolean).join(" ")].filter(Boolean).join(" · "), nota: o.nota || "" };
  }

  /* ---- el dibujo ---- */

  function caja(D, x, y, w, h, t, e) {
    e = e || {};
    var k = e.k || 6;
    D.forma([[x + k, y], [x + w - k, y], [x + w, y + k], [x + w, y + h - k], [x + w - k, y + h], [x + k, y + h], [x, y + h - k], [x, y + k]], 1.4);
    lista(t).forEach(function (l, i) { D.texto(l, x + w / 2, y + (e.ty || 11) + i * 7, e.ts || 6.6, { b: 1, c: 1, w: w - 8 }); });
    if (e.raya) D.linea(x + 5, y + e.raya, x + w - 5, y + e.raya, .8, 0);
  }
  function pie(D, t, x, y, x2, c) { D.linea(x, y, x2, y, .5, .7); D.texto(t, c ? (x + x2) / 2 : x, y + 6.6, 5.4, { c: c, g: .15 }); }

  function dibuja1() {
    var D = B.hoja(ANCHO, ALTO);
    caja(D, 12, 12, 238, 72, [], { k: 8 });
    pie(D, "NOMBRE DEL PERSONAJE", 24, 30, 242); pie(D, "TRASFONDO", 24, 51.5, 143); pie(D, "CLASE", 148, 51.5, 244); pie(D, "ESPECIE", 24, 73, 143); pie(D, "SUBCLASE", 148, 73, 244);
    D.ovalo(276, 48, 31, 36); pie(D, "NIVEL", 263, 46.5, 289, 1); pie(D, "PX", 259, 68, 293, 1);
    D.forma([[313, 12], [366, 12], [366, 62], [339.5, 85], [313, 62]], 1.4);
    D.texto("CLASE DE", 339.5, 22, 6.4, { b: 1, c: 1 }); D.texto("ARMADURA", 339.5, 29, 6.4, { b: 1, c: 1 }); D.texto("ESCUDO", 339.5, 68, 5.4, { c: 1, g: .15 });
    caja(D, 373, 12, 219, 72, []); D.texto("PUNTOS DE GOLPE", 430, 22, 6.6, { b: 1, c: 1 }); D.linea(432.5, 27, 432.5, 78, .8); D.linea(486.5, 12, 486.5, 84, .8, 0); D.linea(535, 12, 535, 84, .8, 0);
    D.texto("DADOS", 491, 22, 6.4, { b: 1 }); D.texto("DE GOLPE", 491, 29, 6.4, { b: 1 }); ["SALVACIONES", "CONTRA", "MUERTE"].forEach(function (t, i) { D.texto(t, 539, 20.5 + i * 7, 6.2, { b: 1 }); });
    pie(D, "ACTUALES", 379, 71, 427); pie(D, "TEMP.", 438, 49.5, 481); pie(D, "MÁX.", 438, 71, 481); pie(D, "GASTADOS", 491, 49.5, 529); pie(D, "MÁX.", 491, 71, 529); D.texto("ÉXITOS", 540, 56.5, 5.4, { g: .15 }); D.texto("FALLOS", 540, 78, 5.4, { g: .15 });
    [["Jugador", 14], ["Historia", 200], ["Perspicacia pasiva", 422], ["Investig. pasiva", 514]].forEach(function (r) { D.texto(r[0], r[1], 98.8, 7, { b: 1, g: .15 }); });
    D.linea(12, 105, 591, 105, .8);

    caja(D, 12, 112, 92, 66, ["BONIFICADOR POR", "COMPETENCIA"], { ty: 10, raya: 20 });
    [["INICIATIVA", 222, 81], ["VELOCIDAD", 313, 87], ["TAMAÑO", 410, 82], ["PERCEPCIÓN PASIVA", 502, 89]].forEach(function (c) { caja(D, c[1], 112, c[2], 41, [c[0]], { ty: 10, raya: 14.5 }); });
    CAR.forEach(function (c) { caracteristica(D, c); });
    caja(D, 12, 551, 92, 58, ["INSPIRACIÓN", "HEROICA"], { ty: 11, raya: 23 });

    caja(D, 12, 619, 200, 144, ["ENTRENAMIENTO Y COMPETENCIAS CON EQUIPO"], { raya: 18 });
    ["ENTRENA-", "MIENTO CON", "ARMADURAS"].forEach(function (t, i) { D.texto(t, 16, 644 + i * 6, 5.4, { g: .15 }); });
    [["Ligeras", 75], ["Medias", 110], ["Pesadas", 145.5], ["Escudos", 183.5]].forEach(function (t) { D.texto(t[0], t[1], 651, 6.4, { w: 26 }); });
    D.linea(17, 658.5, 207, 658.5, .8, 0); D.texto("ARMAS", 16, 665, 5.4, { g: .15 }); D.linea(17, 718, 207, 718, .8, 0); D.texto("HERRAMIENTAS", 16, 725, 5.4, { g: .15 });

    caja(D, 222, 163, 369, 155, ["ARMAS Y TRUCOS DE DAÑO"], { raya: 18 });
    [["Nombre", 228], ["Bonif. atq./CD", 336], ["Daño y tipo", 384], ["Notas", 462]].forEach(function (t) { D.texto(t[0], t[1], 194.5, 6.6, { g: .3 }); });
    [334, 382, 459.5].forEach(function (x) { D.linea(x, 188, x, 310, .5, .75); });
    for (var i = 0; i < ARMAS; i++) [[228, 332], [336, 380], [384, 457], [462, 586]].forEach(function (r) { D.linea(r[0], 212.5 + i * 19.5, r[1], 212.5 + i * 19.5, .5, .75); });
    caja(D, 222, 328, 369, 231, ["RASGOS DE CLASE"], { raya: 18 }); D.linea(406.5, 353, 406.5, 552, .5);
    caja(D, 222, 569, 174, 194, ["ATRIBUTOS DE ESPECIE"], { raya: 18 }); caja(D, 407, 569, 184, 194, ["DOTES"], { raya: 18 });
    return D;
  }

  function caracteristica(D, c) {
    var x = c[1], y = c[2], n = c[3].length;
    caja(D, x, y, 92, n ? 107 + (n - 1) * 14 : 88, [{ fue: "FUERZA", des: "DESTREZA", con: "CONSTITUCIÓN", int: "INTELIGENCIA", sab: "SABIDURÍA", car: "CARISMA" }[c[0]]]);
    D.ovalo(x + 31.5, y + 35, 19, 19, 1.4); D.forma([[x + 51.5, y + 27], [x + 82, y + 27], [x + 82, y + 46], [x + 51.5, y + 46]], .8);
    D.texto("PUNTUACIÓN", x + 67, y + 52, 5.2, { c: 1, g: .15 }); D.texto("MODIFICADOR", x + 31.5, y + 60, 5.2, { c: 1, g: .15 });
    D.linea(x, y + 66, x + 92, y + 66, .8); D.texto("Tirada de salvación", x + 36, y + 79.5, 6.5, { b: 1, w: 54 }); D.linea(x + 16, y + 83, x + 33, y + 83, .5);
    if (n) D.linea(x, y + 87.5, x + 92, y + 87.5, .8);
    c[3].forEach(function (h, i) { D.texto(HAB[h][1], x + 36, y + 99.5 + i * 14, 6.8, { w: 54 }); D.linea(x + 16, y + 103 + i * 14, x + 33, y + 103 + i * 14, .5); });
  }

  function dibuja2(titulo) {
    var D = B.hoja(ANCHO, ALTO), i;
    caja(D, 12, 12, 126, 116, []); pie(D, "APTITUD MÁGICA", 25, 33, 134); [44.5, 72, 99.5].forEach(function (y) { D.linea(12, y, 138, y, .8); }); D.linea(48, 44.5, 48, 128, 1.2);
    [["MODIFICADOR POR", "APTITUD MÁGICA"], ["CD DE SALVACIÓN", "DE CONJUROS"], ["BONIFICADOR DE", "ATAQUE DE CONJUROS"]].forEach(function (t, j) { D.texto(t[0], 54, 57 + j * 27.5, 6.6, { b: 1 }); D.texto(t[1], 54, 64 + j * 27.5, 6.6, { b: 1 }); });
    D.texto(titulo, 272.5, 34, 13, { b: 1, c: 1, w: 240 });
    caja(D, 148, 54, 249, 74, ["ESPACIOS DE CONJURO"], { raya: 18 });
    [155, 243, 321].forEach(function (x, c) {
      D.texto("Total", x + 34.5, 81.5, 6, { c: 1, g: .3 }); D.texto("Gastados", x + 44, 81.5, 6, { g: .3 });
      for (var j = 0; j < 3; j++) { D.texto("NIVEL " + (c * 3 + j + 1), x, 93 + j * 14, 6, {}); D.linea(x + 27, 96 + j * 14, x + 42, 96 + j * 14, .5); }
    });
    [239.5, 317.5].forEach(function (x) { D.linea(x, 80, x, 123, .5); });

    caja(D, 12, 138, 385, 626, ["TRUCOS Y CONJUROS PREPARADOS"], { raya: 18 });
    [["Nivel", 19], ["Nombre", 42], ["Alcance", 193], ["Notas", 304]].forEach(function (t) { D.texto(t[0], t[1], 174, 6.4, { g: .3 }); });
    [["Tiempo de", "lanzamiento", 154], ["Concentración, ritual", "y material necesario", 234]].forEach(function (t) { D.texto(t[0], t[2], 167, 6.2, { g: .3, w: 66 }); D.texto(t[1], t[2], 174, 6.2, { g: .3, w: t[2] > 200 ? 66 : 36 }); });
    [40, 152, 191.5, 231.5, 302].forEach(function (x) { D.linea(x, 162, x, 758, .5, .75); });
    for (i = 0; i < FILAS; i++) {
      var y = 192.6 + i * 19.45;
      [[17, 38], [42, 150], [154, 189.5], [193, 229.5], [304, 392]].forEach(function (r) { D.linea(r[0], y, r[1], y, .5, .75); });
      ["C", "R", "M"].forEach(function (t, j) { D.texto(t, [249, 271, 292.5][j], y - 5.2, 6.4, { g: .3 }); });
    }
    caja(D, 407, 12, 184, 95, ["ASPECTO"], { raya: 18 }); caja(D, 407, 117, 184, 194, ["HISTORIA Y PERSONALIDAD"], { raya: 18 }); D.texto("Alineamiento", 412, 285.5, 7, {}); D.linea(412, 302, 586, 302, .5);
    caja(D, 407, 321, 184, 58, ["IDIOMAS"], { raya: 18 }); caja(D, 407, 389, 184, 270, ["EQUIPO"], { raya: 18 }); D.texto("Sintonización con objetos mágicos", 412, 593, 7, {});
    [609.5, 629.5, 649.5].forEach(function (y) { D.linea(412, y, 586, y, .5); });
    caja(D, 407, 669, 184, 62, ["MONEDAS"], { raya: 18 });
    ["PC", "PP", "PE", "PO", "PPT"].forEach(function (t, j) { var x = 413 + j * 35.4; D.texto(t, x + 15.5, 699, 6.6, { c: 1, g: .3 }); D.forma([[x, 704], [x + 31, 704], [x + 31, 724], [x, 724]], .8); });
    return D;
  }

  /* Las explicaciones, a dos columnas. Un título de sección o de entrada nunca se queda solo al final de una columna. */
  function dibujaTextos(S, titulo, nota) {
    var P = [], D, col = 1, y = 1e9, W = 282, S1 = 7.8, PASO = S1 * B_ALTO, FIN = 744, x = function () { return 14 + col * 293; };
    function salta() { col++; if (col > 1) { D = B.hoja(ANCHO, ALTO); P.push(D); col = 0; D.texto(titulo, 14, 24, 9, { b: 1 }); D.linea(14, 29, 589, 29, .8); if (nota) D.texto(nota, 14, 764, 5.6, { g: .35 }); } y = 42; }
    function hueco(n) { if (y + n > FIN) salta(); }
    S.forEach(function (s) {
      hueco(58); D.texto(s.t.toUpperCase(), x(), y, 9, { b: 1 }); D.linea(x(), y + 3.5, x() + W, y + 3.5, .8, 0); y += 16;
      s.L.forEach(function (e) {
        var m = e.m ? B.lineas(e.m, W - 2, 6.8) : [], d = e.d ? B.lineas(txt(e.d), W - 2, S1) : [];
        hueco(11 + m.length * 8 + Math.min(2, d.length) * PASO);
        if (e.n) { D.texto(e.n, x(), y, 8.6, { b: 1, w: W - (e.r ? 74 : 0) }); if (e.r) D.texto(e.r, x() + W, y, 6.8, { d: 1, g: .3 }); y += 9.5; }
        m.forEach(function (l) { D.texto(l, x(), y, 6.8, { g: .3 }); y += 8; });
        if (m.length) y += 1.5;
        d.forEach(function (l) { hueco(0); if (l) D.texto(l, x(), y, S1); y += PASO; });
        y += 6;
      });
      y += 6;
    });
    return P;
  }
  var B_ALTO = 1.17;

  function crea(d) {
    var P = [{ dib: dibuja1().sale(), campos: d.paginas[0] }, { dib: dibuja2(d.titulo).sale(), campos: d.paginas[1] }];
    return B.crea({ ancho: ANCHO, alto: ALTO, paginas: P.concat(dibujaTextos(d.textos, d.titulo, d.nota).map(function (D) { return { dib: D.sale(), campos: [] }; })) });
  }

  function nombre(n, nivel) {
    var t = txt(n).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
    return (t || "personaje") + "-nivel-" + nivel + ".pdf";
  }

  g.FICHAPDF = { datos: datos, crea: crea, nombre: nombre };
})(typeof window !== "undefined" ? window : globalThis);
