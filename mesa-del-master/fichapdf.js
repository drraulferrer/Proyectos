/* Crónicas D&D: la ficha del personaje en un PDF con campos que se pueden rellenar, hecha en el móvil del jugador.
   Los campos se llaman como los del PDF que exporta D&D Beyond (CharacterName, STR, MaxHP…), así que «Importar de
   D&D Beyond» la vuelve a leer y otros programas que leen ese PDF tienen los mismos nombres. El diseño es propio.
     datos(o, HOJA, SKL): qué va en cada campo.  crea(datos): los bytes del PDF.  nombre(n, nivel): el del fichero.
   Sin dependencias y sin tocar la página: script normal (window.FICHAPDF), probado con node --test. */
(function (g) {
  "use strict";

  var ANCHO = 595, ALTO = 842, MARGEN = 36, UTIL = ANCHO - 2 * MARGEN, PIE = 40;
  var EN = { fue: ["STR", "Strength"], des: ["DEX", "Dexterity"], con: ["CON", "Constitution"], int: ["INT", "Intelligence"], sab: ["WIS", "Wisdom"], car: ["CHA", "Charisma"] };
  /* En el mismo orden que la tabla de habilidades de la página. */
  var HAB = ["Acrobatics", "Athletics", "Arcana", "Deception", "History", "Performance", "Intimidation", "Investigation", "Sleight of Hand",
    "Medicine", "Nature", "Perception", "Insight", "Persuasion", "Religion", "Stealth", "Survival", "Animal Handling"];
  /* Ancho de cada letra de Helvetica, del espacio a la virgulilla, en milésimas del cuerpo. */
  var LETRAS = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  var WIN = { "€": 0x80, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97 };

  function txt(v) { return typeof v === "string" || typeof v === "number" ? String(v).replace(/\u2212/g, "-").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim() : ""; }
  function num(v) { return typeof v === "number" && isFinite(v) ? String(v).replace(".", ",") : ""; }
  function signo(v) { return typeof v === "number" && isFinite(v) ? (v < 0 ? "-" : "+") + Math.abs(v) : ""; }
  function lista(v) { return Array.isArray(v) ? v : []; }

  /* ---- qué lleva la ficha ---- */

  /* Especie, clase, subclase y trasfondo. Una hoja publicada antes de llevarlos sueltos solo trae «Enano, Clérigo (Vida), nivel 5». */
  function identidad(h) {
    if (h.id) return h.id;
    var P = txt(h.sub).replace(/,? ?nivel \d+$/, "").split(", "), c = /^(.*?)(?: \((.*)\))?$/.exec(P.length > 1 ? P[P.length - 1] : h.cls || "") || [];
    return { esp: P.length > 1 || !h.cls ? P[0] : "", cls: c[1] || "", sub: c[2] || "", bg: "" };
  }

  function usos(u) { return u && u.max ? u.q + " de " + u.max + " usos, vuelven con un descanso " + (u.d === "c" ? "corto" : "largo") : ""; }
  function entrada(x) {
    var cab = [txt(x.n), txt(x.m), usos(x.u)].filter(Boolean).join(" · "), d = txt(x.d);
    return cab + (d ? "\n" + d : "");
  }
  function secciones(o, h) {
    var R = o.rec || {}, S = lista(o.sabe), magia = function (x) { return /^(Conjuro|Truco)/.test(x.m || ""); };
    var esp = lista(R.esp).map(function (e, i) { return e[1] ? "Nivel " + (i + 1) + ": " + e[0] + " de " + e[1] : ""; }).filter(Boolean).join("   ");
    var conj = S.filter(magia).sort(function (a, b) { return (a.lv || 0) - (b.lv || 0); });
    var moch = lista(R.moch).length ? R.moch : lista(o.equipo);
    return [
      { t: "Espacios de conjuro que quedan", n: "SpellSlots", x: esp },
      { t: "Conjuros", n: "Spells", x: (conj.length ? conj.map(entrada) : lista(h.conj).map(txt)).join("\n\n") },
      { t: "Rasgos y dotes", n: "FeaturesTraits", x: S.filter(function (x) { return !magia(x); }).map(entrada).join("\n\n") },
      { t: "Equipo", n: "Equipment", x: moch.map(function (m) { return txt(m.n) + (m.c != null ? " ×" + m.c : "") + (m.u ? ": " + txt(m.u) : ""); }).join("\n") },
      { t: "Historia", n: "CharacterBackstory", x: txt(o.historia) }
    ].filter(function (s) { return s.x; });
  }

  function campo(n, v, l, x, y, w, alto, extra) {
    return Object.assign({ n: n, v: v, l: l, x: x, y: y, w: w, h: alto, s: 10 }, extra || {});
  }

  function cabecera(o, h, id, niv) {
    var px = o.rec && o.rec.px, m = MARGEN;
    return [
      campo("CharacterName", txt(h.n), "Nombre", m, 40, 323, 28, { s: 17 }), campo("PLAYERNAME", txt(o.jugador), "Jugador", m + 333, 40, 190, 28, { s: 12 }),
      campo("CLASSLEVEL", (txt(id.cls) + " " + niv).trim(), "Clase y nivel", m, 88, 124, 18), campo("Subclass", txt(id.sub), "Subclase", m + 133, 88, 124, 18),
      campo("RACE", txt(id.esp), "Especie", m + 266, 88, 124, 18), campo("BACKGROUND", txt(id.bg), "Trasfondo", m + 399, 88, 124, 18),
      campo("EXPERIENCEPOINTS", px ? String(px.px) : "", "Puntos de experiencia", m, 126, 124, 18), campo("CampaignName", txt(o.mesa), "Historia que juega", m + 133, 126, 390, 18)
    ];
  }

  function vida(h, R) {
    var pg = lista(R.pg), dg = lista(R.dg), F = [
      ["AC", num(h.ca), "CA"], ["Init", signo(h.ini), "Iniciativa"], ["Speed", num(h.vel) ? num(h.vel) + " m" : "", "Velocidad"], ["MaxHP", num(pg.length ? pg[1] : h.pg), "PG máximos"],
      ["CurrentHP", num(pg[0]), "PG actuales"], ["TempHP", "", "PG temporales"], ["ProfBonus", signo(h.bono), "Competencia"], ["Passive1", num(h.pp), "Perc. pasiva"]], w = (UTIL - 7 * 7) / 8;
    return F.map(function (f, i) { return campo(f[0], f[1], f[2], MARGEN + i * (w + 7), 168, w, 30, { s: 14, c: 1 }); })
      .concat(campo("Total", dg.length ? dg[0] + " de " + dg[1] + " (d" + dg[2] + ")" : "", "Dados de golpe que quedan", MARGEN + 353, 222, 170, 18));
  }

  function fila(n, x, lado, y) { return campo(n, x ? signo(x.m) : "", "", MARGEN + 112, y, 30, 15, { s: 9, c: 1, lado: lado, punto: x ? !!x.c : null }); }
  function numeros(h, T, H, SKL) {
    var L = HAB.map(function (n, i) { return fila(n, T && T.hab[i], SKL[i][0], 346 + i * 17); });
    Object.keys(EN).forEach(function (k, i) {
      var y = 222 + i * 58, car = T && T.car[i];
      L.push(campo(EN[k][0] + "mod", car ? signo(car.m) : "", H.ABL[k], MARGEN, y, 42, 32, { s: 16, c: 1 }), campo(EN[k][0], T ? String(h.ab[k]) : "", "Puntuación", MARGEN + 50, y, 42, 32, { s: 12, c: 1 }));
      L.push(fila("ST " + EN[k][1], T && T.sal[i], H.ABL[k], 222 + i * 17));
    });
    return L;
  }

  function ataque(o, h, H) {
    var x = MARGEN + 353, magia = h.sdc != null, R = o.rec || {}, estado = [R.cans ? "Cansancio: nivel " + R.cans : ""].concat(lista(o.estado).map(txt)).filter(Boolean).join("\n");
    return [
      campo("Wpn Name", h.dmg ? "Arma principal" : "", "Ataque", x, 262, 80, 18, { s: 9 }), campo("Wpn1 AtkBonus", signo(h.atk), "Bonif.", x + 85, 262, 32, 18, { c: 1 }), campo("Wpn1 Damage", txt(h.dmg), "Daño", x + 122, 262, 48, 18, { s: 9, c: 1 }),
      campo("Wpn Name 2", "", "", x, 283, 80, 18, { s: 9 }), campo("Wpn2 AtkBonus", "", "", x + 85, 283, 32, 18, { c: 1 }), campo("Wpn2 Damage", "", "", x + 122, 283, 48, 18, { s: 9, c: 1 }),
      campo("spellCastingAbility0", magia && H.ABL[o.cast] || "", "Conjuros con", x, 325, 80, 18, { s: 9 }), campo("spellAtkBonus0", signo(h.satk), "Ataque", x + 85, 325, 32, 18, { c: 1 }), campo("spellSaveDC0", num(h.sdc), "CD", x + 122, 325, 48, 18, { c: 1 }),
      campo("Conditions", estado, "Estado", x, 367, 170, 74, { multi: 1, s: 9 }), campo("ProficienciesLang", "", "Otras competencias e idiomas", x, 465, 170, 88, { multi: 1, s: 9 })
    ].concat(lista(h.conj).length ? campo("SpellNames", h.conj.map(txt).join("\n"), "Lista de conjuros", x, 577, 170, 213, { multi: 1, s: h.conj.length > 20 ? 5.5 : 9 }) : []);
  }

  /* o: { h: la hoja publicada, rec: lo que lleva gastado, sabe: conjuros, rasgos y dotes con su texto, jugador, mesa, historia, cast, estado, equipo }.
     Lo que no se sabe queda en blanco: nunca un número supuesto. */
  function datos(o, H, SKL) {
    var h = o.h, R = o.rec || {}, id = identidad(h), T = h.bas ? null : H.tiradas(h, SKL);
    var L = cabecera(o, h, id, h.niv).concat(vida(h, R), numeros(h, T, H, SKL), ataque(o, h, H));
    return { campos: L, secciones: secciones(o, h), nota: o.nota || "" };
  }

  /* ---- el fichero ---- */

  /* A la codificación de las letras del PDF; lo que no existe en ella pierde la tilde o sale como interrogación. */
  function codigo(ch) {
    var c = ch.codePointAt(0);
    if (c < 0x7f || c >= 0xa0 && c <= 0xff) return c;
    if (WIN[ch]) return WIN[ch];
    var b = ch.normalize("NFD").codePointAt(0);
    return b < 0x7f ? b : 63;
  }
  function hex(n, d) { return n.toString(16).toUpperCase().padStart(d, "0"); }
  function pinta(t) { return "<" + Array.from(t).map(function (ch) { return hex(codigo(ch), 2); }).join("") + ">"; }
  function guarda(t) { var s = "FEFF"; for (var i = 0; i < t.length; i++) s += hex(t.charCodeAt(i), 4); return "<" + s + ">"; }
  function ancho(t, s) {
    return Array.from(t).reduce(function (a, ch) { var b = ch.normalize("NFD").codePointAt(0); return a + (b >= 32 && b < 127 ? LETRAS[b - 32] : 600); }, 0) * s / 1000;
  }

  /* Un párrafo en líneas de w puntos como mucho; una palabra más ancha que la línea se parte. */
  function parte(t, w, s) {
    var L = [], cur = "";
    t.split(" ").forEach(function (p) {
      var q = cur ? cur + " " + p : p;
      if (ancho(q, s) <= w) { cur = q; return; }
      if (cur) L.push(cur);
      cur = "";
      Array.from(p).forEach(function (ch) { if (cur && ancho(cur + ch, s) > w) { L.push(cur); cur = ""; } cur += ch; });
    });
    return L.concat(cur);
  }
  function lineas(t, w, s) { return t.split("\n").reduce(function (L, p) { return L.concat(parte(p, w, s)); }, []); }

  function letra(t, x, y, s, negra, gris) { return "BT " + (gris ? "0.38 g" : "0 g") + " /" + (negra ? "HeBo" : "Helv") + " " + s + " Tf " + x.toFixed(1) + " " + y.toFixed(1) + " Td " + pinta(t) + " Tj ET\n"; }

  /* Lo que se dibuja alrededor de un campo: recuadro, rótulo y, en salvaciones y habilidades, la marca de competencia. */
  function marco(c) {
    var y = ALTO - c.y - c.h, o = "0.62 G 0.6 w " + c.x.toFixed(1) + " " + y.toFixed(1) + " " + c.w.toFixed(1) + " " + c.h + " re S\n";
    if (c.l) { var s = Math.min(7, 7 * (c.w + 4) / ancho(c.l, 7)); o += letra(c.l, c.x, y + c.h + 3, s, 0, 1); }
    if (c.lado) o += letra(c.lado, c.x + c.w + 7, y + 4, 9, c.punto);
    if (c.punto != null) o += "0 G 0 g " + (c.x - 12) + " " + (y + 4) + " 6 6 re " + (c.punto ? "B" : "S") + "\n";
    return o;
  }

  /* La apariencia de un campo: sin ella, los visores que no la calculan (el del iPhone, por ejemplo) lo enseñarían vacío. */
  function apariencia(c) {
    var s = c.s, L = c.multi ? c.lineas || lineas(c.v, c.w - 6, s) : [c.v.replace(/\n/g, " ")];
    if (!c.multi && L[0]) s = Math.max(5, Math.min(s, s * (c.w - 5) / ancho(L[0], s)));
    var y0 = c.multi ? c.h - 3 - s * .8 : (c.h - s * .72) / 2;
    return "/Tx BMC q 1 1 " + (c.w - 2).toFixed(1) + " " + (c.h - 2) + " re W n\n" + L.map(function (t, i) {
      var y = y0 - i * s * 1.15;
      return !t || y < 0 ? "" : letra(t, c.c ? Math.max(2, (c.w - ancho(t, s)) / 2) : 3, y, +s.toFixed(2));
    }).join("") + "Q EMC";
  }

  /* Las secciones de texto, una detrás de otra; lo que no cabe en una página sigue en la siguiente. */
  function reparte(secs) {
    var S = 9, PASO = S * 1.15, P = [[]], y = 44;
    secs.forEach(function (s) {
      var L = lineas(s.x, UTIL - 8, S), n = 0;
      while (L.length) {
        if (ALTO - PIE - y < 18 + PASO * 3) { P.push([]); y = 44; }
        var caben = Math.floor((ALTO - PIE - y - 20) / PASO), T = L.slice(0, caben), alto = Math.ceil(T.length * PASO + 8);
        L = L.slice(caben);
        P[P.length - 1].push(campo(s.n + (++n > 1 ? n : ""), T.join("\n"), "", MARGEN, y + 12, UTIL, alto, { multi: 1, s: S, lineas: T, titulo: s.t + (n > 1 ? " (sigue)" : "") }));
        y += alto + 34;
      }
    });
    return P.filter(function (p) { return p.length; });
  }

  function contenido(campos, pie, primera) {
    var o = campos.map(function (c) { return (c.titulo ? letra(c.titulo, c.x, ALTO - c.y + 4, 11, 1) : "") + marco(c); }).join("");
    if (primera) o += letra("Salvaciones", MARGEN + 112, ALTO - 215, 7, 0, 1) + letra("Habilidades", MARGEN + 112, ALTO - 339, 7, 0, 1);
    return o + letra(pie, MARGEN, 20, 7, 0, 1);
  }

  function flujo(dic, s) { return "<< " + dic + " /Length " + s.length + " >>\nstream\n" + s + "\nendstream"; }

  function objetos(d) {
    var O = [null, null, null], pon = function (s) { O.push(s); return O.length; };
    var LET = "/Type /Font /Subtype /Type1 /Encoding /WinAnsiEncoding /BaseFont /Helvetica", he = pon("<< " + LET + " >>"), hb = pon("<< " + LET + "-Bold >>");
    var fuentes = "/Font << /Helv " + he + " 0 R /HeBo " + hb + " 0 R >>", hojas = [d.campos].concat(reparte(d.secciones)), todos = [], pags = [];
    hojas.forEach(function (C, i) {
      var pag = O.length + 1; O.push(null);
      var A = C.map(function (c) {
        var ap = pon(flujo("/Type /XObject /Subtype /Form /BBox [0 0 " + c.w.toFixed(1) + " " + c.h + "] /Resources << " + fuentes + " >>", apariencia(c)));
        var caja = [c.x, ALTO - c.y - c.h, c.x + c.w, ALTO - c.y].map(function (n) { return n.toFixed(1); }).join(" ");
        return pon("<< /Type /Annot /Subtype /Widget /FT /Tx /F 4 /T (" + c.n + ") /TU " + guarda(c.l || c.lado || c.titulo || c.n) + " /V " + guarda(c.v) + " /DA (/Helv " + (c.multi ? c.s : 0) + " Tf 0 g) /Q " + (c.c ? 1 : 0) +
          " /Ff " + (c.multi ? 4096 : 0) + " /Rect [" + caja + "] /P " + pag + " 0 R /AP << /N " + ap + " 0 R >> >>");
      });
      var pie = (i + 1) + " de " + hojas.length + (d.nota ? "   " + d.nota : ""), cont = pon(flujo("", contenido(C, pie, !i)));
      O[pag - 1] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + ANCHO + " " + ALTO + "] /Resources << " + fuentes + " >> /Contents " + cont + " 0 R /Annots [" + A.map(function (n) { return n + " 0 R"; }).join(" ") + "] >>";
      todos = todos.concat(A); pags.push(pag);
    });
    O[0] = "<< /Type /Catalog /Pages 2 0 R /AcroForm 3 0 R /Lang (es-ES) >>";
    O[1] = "<< /Type /Pages /Count " + pags.length + " /Kids [" + pags.map(function (n) { return n + " 0 R"; }).join(" ") + "] >>";
    O[2] = "<< /Fields [" + todos.map(function (n) { return n + " 0 R"; }).join(" ") + "] /DA (/Helv 0 Tf 0 g) /DR << " + fuentes + " >> >>";
    return O;
  }

  /* Todo el fichero es ASCII (los textos van en hexadecimal), así que una letra es un byte y las posiciones salen de contar letras. */
  function crea(d) {
    var s = "%PDF-1.7\n", pos = [], O = objetos(d);
    O.forEach(function (x, i) { pos.push(s.length); s += (i + 1) + " 0 obj\n" + x + "\nendobj\n"; });
    var xref = s.length;
    s += "xref\n0 " + (O.length + 1) + "\n0000000000 65535 f \n" + pos.map(function (p) { return String(p).padStart(10, "0") + " 00000 n \n"; }).join("") +
      "trailer\n<< /Size " + (O.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    var b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }

  function nombre(n, nivel) {
    var t = txt(n).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
    return (t || "personaje") + "-nivel-" + nivel + ".pdf";
  }

  g.FICHAPDF = { datos: datos, crea: crea, nombre: nombre };
})(typeof window !== "undefined" ? window : globalThis);
