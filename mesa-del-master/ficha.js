/* Crónicas D&D: verificación de una ficha hecha a mano contra las reglas de creación (SRD 5.2.1, reglas de 2024).
   No corrige nada: dice qué no cuadra. «err» es algo que las reglas no permiten; «warn» es algo que el máster debe mirar
   (suele haber una explicación: dados tirados, un objeto mágico, una dote).
   Las tablas de clase, trasfondo y especie las pasa la página (R), que ya las tiene para el creador guiado:
     R.cl[nombre] = { hd, sv:[2], n, sk:[...] , c:"int|sab|car" }   R.bg[nombre] = { ab:[3], sk:[2], d:"dote" }
     R.sp[nombre] = { v, sk:[...]|undefined, hp:1|undefined }       R.conj = [[nombre, nivel, escuela, [clases]], ...] o null
   Aquí viven solo las tablas por nivel: trucos, conjuros preparados y mejoras de característica.
   Sin dependencias y sin tocar la página: script normal (window.FICHA), probado con node --test. */
(function (g) {
  "use strict";

  var ABK = ["fue", "des", "con", "int", "sab", "car"];
  var ABL = { fue: "Fuerza", des: "Destreza", con: "Constitución", int: "Inteligencia", sab: "Sabiduría", car: "Carisma" };
  var COSTE = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 }, PUNTOS = 27;
  var T234 = [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4], T345 = T234.map(function (n) { return n + 1; });
  var PLENO = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];
  var MEDIO = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15];
  var TRUCOS = { bardo: T234, brujo: T234, druida: T234, clerigo: T345, mago: T345, hechicero: T234.map(function (n) { return n + 2; }) };
  var PREP = {
    bardo: PLENO, clerigo: PLENO, druida: PLENO, hechicero: [2, 4].concat(PLENO.slice(2)), paladin: MEDIO, explorador: MEDIO,
    brujo: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
    mago: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25]
  };
  var MEJORAS = { guerrero: [4, 6, 8, 12, 14, 16], picaro: [4, 8, 10, 12, 16] }, MEJORAS_BASE = [4, 8, 12, 16];
  var LINAJE = ["elfo", "gnomo", "tiefling"]; // especies cuyo linaje da un truco

  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : null; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function num(v, d) { v = typeof v === "number" ? v : parseFloat(v); return isFinite(v) ? v : d; }
  function plano(t) { return String(t == null ? "" : t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim(); }
  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function mod(v) { return Math.floor((v - 10) / 2); }
  function plural(n, uno, varios) { return n + " " + (n === 1 ? uno : varios); }
  function yLista(L) { var u = L[L.length - 1]; return L.length < 2 ? L.join("") : L.slice(0, -1).join(", ") + (/^h?i/i.test(u) ? " e " : " y ") + u; }
  function sobra(n, uno, varios) { return (n === 1 ? "Sobra " : "Sobran ") + plural(n, uno, varios); }

  /* El nombre de la tabla que corresponde a un texto libre («guerrero 3», «Mago evocador»). "" si no hay o hay dos. */
  function buscar(T, texto) {
    var k = plano(texto); if (!k || !obj(T)) return "";
    var H = Object.keys(T).filter(function (n) { var p = plano(n); return k === p || k.indexOf(p) >= 0; });
    if (H.length < 2) return H[0] || "";
    /* «Dracónido cromático» contiene también «Dracónido»: gana el nombre que contiene a todos los demás. */
    var largo = H.slice().sort(function (a, b) { return b.length - a.length; })[0];
    return H.every(function (n) { return plano(largo).indexOf(plano(n)) >= 0; }) ? largo : "";
  }
  function varias(T, texto) { var k = plano(texto); return !!obj(T) && Object.keys(T).filter(function (n) { return k.indexOf(plano(n)) >= 0; }).length > 1; }
  function nivel(p) { return Math.round(num(p && p.level, 0)); }
  function mejoras(clase, lv) { return (MEJORAS[plano(clase)] || MEJORAS_BASE).filter(function (n) { return n <= lv; }).length; }

  /* ¿Salen estas seis puntuaciones con compra de puntos, el aumento del trasfondo y las mejoras por nivel?
     Se prueban los repartos del trasfondo (+2 y +1, o +1 a tres) y las mejoras se gastan donde más abaratan. */
  function costeMinimo(base, puntos) {
    var b = base.slice(), i, total = 0;
    for (i = 0; i < b.length; i++) while (b[i] > 15) { b[i] -= 1; puntos -= 1; }
    if (puntos < 0 || b.some(function (v) { return v < 8; })) return Infinity;
    while (puntos > 0) {
      var mejor = -1, ahorro = 0;
      for (i = 0; i < b.length; i++) { var a = b[i] > 8 ? COSTE[b[i]] - COSTE[b[i] - 1] : 0; if (a > ahorro) { ahorro = a; mejor = i; } }
      if (mejor < 0) break;
      b[mejor] -= 1; puntos -= 1;
    }
    for (i = 0; i < b.length; i++) total += COSTE[b[i]];
    return total;
  }
  function repartos(abs) {
    var R = [], L = abs && abs.length === 3 ? abs : null, K = L || ABK;
    K.forEach(function (a) { K.forEach(function (b) { if (a !== b) { var o = {}; o[a] = 2; o[b] = 1; R.push(o); } }); });
    if (L) { var t = {}; L.forEach(function (k) { t[k] = 1; }); R.push(t); }
    else K.forEach(function (a, i) { K.forEach(function (b, j) { K.forEach(function (c, k) { if (i < j && j < k) { var o = {}; o[a] = 1; o[b] = 1; o[c] = 1; R.push(o); } }); }); });
    return R;
  }
  function cuadraCompra(ab, abs, nMejoras) {
    return repartos(abs).some(function (r) { return costeMinimo(ABK.map(function (k) { return ab[k] - (r[k] || 0); }), nMejoras * 2) <= PUNTOS; });
  }

  function revCaracteristicas(p, bg, cl, lv, I) {
    var ab = obj(p.ab) || {}, V = {}, fuera = [];
    ABK.forEach(function (k) { V[k] = Math.round(num(ab[k], 10)); if (V[k] > 20 || V[k] < 3) fuera.push(ABL[k] + " " + V[k]); });
    if (fuera.length) { I.push({ l: "err", k: "ab", t: "Características fuera de rango (" + fuera.join(", ") + "): sin objetos mágicos van de 3 a 20." }); return V; }
    if (!cuadraCompra(V, bg ? bg.ab : null, mejoras(cl, lv))) {
      I.push({ l: "warn", k: "ab", t: "Las características no salen con compra de puntos (27) ni con el conjunto 15, 14, 13, 12, 10, 8, contando el aumento del trasfondo" + (bg ? " (" + bg.ab.map(function (k) { return ABL[k]; }).join(", ") + ")" : "") + (lv >= 4 ? " y las mejoras de nivel" : "") + ". Solo valen si se tiraron dados." });
    }
    return V;
  }

  function revPG(p, c, sp, V, lv, I) {
    var con = mod(V.con), extra = sp && sp.hp ? lv : 0, max = Math.round(num(p.max, 0));
    var tope = lv * (c.hd + con) + extra, suelo = Math.max(lv, c.hd + con + (lv - 1) * (1 + con) + extra), fijo = Math.max(1, c.hd + con + (lv - 1) * (Math.floor(c.hd / 2) + 1 + con) + extra);
    if (max > tope) I.push({ l: "err", k: "pg", t: "PG máximos " + max + ": con d" + c.hd + ", Constitución " + V.con + " y nivel " + lv + " el tope es " + tope + " (lo habitual, " + fijo + ")." });
    else if (max < suelo) I.push({ l: "err", k: "pg", t: "PG máximos " + max + ": con d" + c.hd + ", Constitución " + V.con + " y nivel " + lv + " el mínimo es " + suelo + " (lo habitual, " + fijo + ")." });
    return fijo;
  }

  function revSalvaciones(p, c, nombre, I) {
    var sv = lista(p.sv).slice().sort().join(","), bien = c.sv.slice().sort().join(",");
    if (sv !== bien) I.push({ l: "err", k: "sv", t: "Salvaciones: un " + nombre.toLowerCase() + " es competente en " + c.sv.map(function (k) { return ABL[k]; }).join(" y ") + ", y la ficha marca " + (lista(p.sv).map(function (k) { return ABL[k] || k; }).join(", ") || "ninguna") + "." });
  }

  function revHabilidades(p, c, bg, sp, R, I) {
    var sk = lista(p.sk), fijas = bg ? bg.sk : [], faltan = fijas.filter(function (x) { return sk.indexOf(x) < 0; });
    if (faltan.length) I.push({ l: "err", k: "sk", t: "Faltan las habilidades del trasfondo: " + yLista(faltan) + "." });
    var resto = sk.filter(function (x) { return fijas.indexOf(x) < 0; }), deClase = c.sk || lista(R.skills);
    var ajenas = resto.filter(function (x) { return deClase.indexOf(x) < 0; }), extra = sp && sp.sk ? 1 : 0;
    var valeExtra = ajenas.filter(function (x) { return extra && sp.sk.indexOf(x) >= 0; }).slice(0, 1), malas = ajenas.filter(function (x) { return valeExtra.indexOf(x) < 0; });
    if (malas.length) I.push({ l: "err", k: "sk", t: "«" + malas.join("», «") + "» no " + (malas.length === 1 ? "está" : "están") + " en la lista de habilidades de la clase" + (bg ? " ni en el trasfondo" : "") + "." });
    var cupo = c.n + extra + (bg ? 0 : 2), n = resto.length - malas.length;
    if (n > cupo) I.push({ l: "err", k: "sk", t: sobra(n - cupo, "habilidad", "habilidades") + ": la clase da " + c.n + (extra ? ", la especie una más" : "") + (bg ? " y el trasfondo sus dos" : "") + "." });
    else if (n < cupo && !malas.length && !faltan.length) I.push({ l: "warn", k: "sk", t: (cupo - n === 1 ? "Queda " : "Quedan ") + plural(cupo - n, "habilidad", "habilidades") + " por elegir." });
  }

  function nivelMaxConjuro(clase, lv) { var k = plano(clase); return k === "paladin" || k === "explorador" ? Math.min(5, Math.ceil(lv / 4)) : Math.min(9, Math.ceil(lv / 2)); }
  function revConjuros(p, c, nombre, bg, raza, lv, R, I) {
    var S = lista(p.spells), k = plano(nombre), iniciado = !!(bg && /iniciado en la magia/i.test(bg.d || ""));
    if (!c.c) { if (S.length > (iniciado ? 3 : 0) + (LINAJE.indexOf(plano(raza)) >= 0 ? 3 : 0)) I.push({ l: "warn", k: "spells", t: "Un " + nombre.toLowerCase() + " no lanza conjuros por su clase y la ficha lleva " + S.length + ". Comprueba de qué dote o rasgo salen." }); return; }
    if (p.cast !== c.c) I.push({ l: "err", k: "cast", t: "La característica de conjuros de un " + nombre.toLowerCase() + " es " + ABL[c.c] + ", no " + (ABL[p.cast] || "ninguna") + "." });
    if (!Array.isArray(R.conj)) return;
    var F = {}; R.conj.forEach(function (s) { F[plano(s[0])] = s; });
    var tr = 0, cj = 0, ajenos = [], altos = [], raros = [], tope = nivelMaxConjuro(nombre, lv);
    // los que la clase o la subclase dan siempre preparados no cuentan para el total (dotacion.js)
    var fijos = g.DOTACION ? g.DOTACION.admite(nombre, lv, typeof p.sub === "string" ? p.sub : "").map(plano) : [];
    if (k === "brujo") fijos = fijos.concat("armadura de mago"); // la da la invocación Armadura de sombras, desde el nivel 1
    S.filter(function (x) { return fijos.indexOf(plano(x)) < 0; }).forEach(function (x) {
      var s = F[plano(x)]; if (!s) { raros.push(x); return; }
      if (s[1] === 0) tr += 1; else cj += 1;
      if (!lista(s[3]).some(function (y) { return plano(y) === k; })) ajenos.push(x);
      if (s[1] > tope) altos.push(x + " (nivel " + s[1] + ")");
    });
    if (altos.length) I.push({ l: "err", k: "spells", t: "Conjuros de un nivel que todavía no alcanza (máximo nivel " + tope + " a nivel " + lv + " de personaje): " + altos.join(", ") + "." });
    var holgura = (iniciado ? 3 : 0) + (LINAJE.indexOf(plano(raza)) >= 0 ? 3 : 0);
    if (ajenos.length > holgura) I.push({ l: "warn", k: "spells", t: "No están en la lista de " + nombre.toLowerCase() + ": " + ajenos.join(", ") + ". Comprueba de qué dote o rasgo salen." });
    var mt = (TRUCOS[k] ? TRUCOS[k][lv - 1] : 0) + (iniciado ? 2 : 0) + (LINAJE.indexOf(plano(raza)) >= 0 ? 1 : 0), mc = (PREP[k] ? PREP[k][lv - 1] : 0) + (iniciado ? 1 : 0) + (LINAJE.indexOf(plano(raza)) >= 0 && lv >= 3 ? 2 : 0);
    if (tr > mt) I.push({ l: "err", k: "spells", t: sobra(tr - mt, "truco", "trucos") + ": lleva " + tr + " y a nivel " + lv + " le corresponden " + mt + " como mucho." });
    if (cj > mc) I.push({ l: "err", k: "spells", t: sobra(cj - mc, "conjuro", "conjuros") + ": lleva " + cj + " y a nivel " + lv + " puede preparar " + mc + " como mucho." });
    if (raros.length) I.push({ l: "warn", k: "spells", t: "No están en la SRD y no se pueden comprobar: " + raros.join(", ") + "." });
  }

  function velocidad(sp, clase, lv) {
    var k = plano(clase), v = sp.v;
    if (k === "barbaro" && lv >= 5) v += 3;
    if (k === "monje" && lv >= 2) v += lv >= 18 ? 9 : lv >= 14 ? 7.5 : lv >= 10 ? 6 : lv >= 6 ? 4.5 : 3;
    return v;
  }

  /* Lo que no cuadra en la ficha p. Devuelve { I: avisos, clase, trasfondo, especie, fijo } con los nombres reconocidos. */
  /* opciones de otros manuales: si el panel sabe de qué libro son, se dice; si no, se avisa de que no se reconocen */
  function fuera(R, k, que, n, sinLibro) {
    var lb = obj(R.otros) ? R.otros[plano(n)] || "" : "";
    return lb ? { l: "err", k: k, libro: lb, t: que + " es de " + lb + ", que este personaje no usa." } : { l: "warn", k: k, t: sinLibro };
  }
  function revManuales(p, R, cl, fuente, I) {
    var sub = String(p.sub || "").trim();
    if (sub && cl && obj(R.subs) && !lista(R.subs[cl]).some(function (x) { return plano(x) === plano(sub); }))
      I.push(fuera(R, "sub", "La subclase «" + sub + "»", sub, "«" + sub + "» no es una subclase de " + cl.toLowerCase() + " de " + fuente + "."));
    if (!Array.isArray(R.dotes)) return;
    var D = R.dotes.map(plano);
    lista(p.feats).forEach(function (f) {
      var n = String(f || "").replace(/\s*\(.*$/, "").trim();
      if (n && D.indexOf(plano(n)) < 0) I.push(fuera(R, "feats", "La dote «" + n + "»", n, "La dote «" + n + "» no es de " + fuente + "."));
    });
  }
  function revisar(p, R) {
    p = obj(p) || {}; R = obj(R) || {};
    var I = [], lv = nivel(p), cl = buscar(R.cl, p.cls), bn = buscar(R.bg, p.bg), sn = buscar(R.sp, p.race), c = cl ? R.cl[cl] : null, bg = bn ? R.bg[bn] : null, sp = sn ? R.sp[sn] : null, fijo = 0;
    if (!String(p.name || "").trim()) I.push({ l: "warn", k: "name", t: "Falta el nombre." });
    if (!(lv >= 1 && lv <= 20)) { I.push({ l: "err", k: "level", t: "El nivel tiene que estar entre 1 y 20." }); lv = Math.max(1, Math.min(20, lv || 1)); }
    if (!String(p.cls || "").trim()) I.push({ l: "err", k: "cls", t: "Falta la clase." });
    else if (varias(R.cl, p.cls)) I.push({ l: "warn", k: "cls", t: "Parece multiclase: salvaciones, habilidades, puntos de golpe y conjuros no se comprueban." });
    else if (!c) I.push({ l: "warn", k: "cls", t: "«" + p.cls + "» no es una clase de la SRD 5.2.1: salvaciones, habilidades, puntos de golpe y conjuros no se comprueban." });
    var fuente = String(R.fuente || "la SRD 5.2.1");
    if (!String(p.race || "").trim()) I.push({ l: "err", k: "race", t: "Falta la especie." });
    else if (!sp) I.push(fuera(R, "race", "La especie «" + p.race + "»", p.race, "«" + p.race + "» no es una especie de " + fuente + ": su velocidad y sus rasgos no se comprueban."));
    if (!String(p.bg || "").trim()) I.push({ l: "warn", k: "bg", t: "Falta el trasfondo: de él salen dos habilidades, una dote y el aumento de características." });
    else if (!bg) I.push(fuera(R, "bg", "El trasfondo «" + p.bg + "»", p.bg, "«" + p.bg + "» no es un trasfondo de " + fuente + ": sus habilidades y su aumento no se comprueban."));
    revManuales(p, R, cl, fuente, I);
    var V = revCaracteristicas(p, bg, cl, lv, I);
    if (c) {
      fijo = revPG(p, c, sp, V, lv, I);
      revSalvaciones(p, c, cl, I);
      revHabilidades(p, c, bg, sp, R, I);
      revConjuros(p, c, cl, bg, sn, lv, R, I);
    }
    var ca = Math.round(num(p.ac, 10)), des = mod(V.des);
    if (ca > 21) I.push({ l: "warn", k: "ac", t: "CA " + ca + ": sin objetos mágicos, placas con escudo y estilo de defensa se quedan en 21." });
    else if (des >= 0 && ca < 10 + des) I.push({ l: "warn", k: "ac", t: "CA " + ca + ": sin armadura ya sería " + (10 + des) + " (10 más Destreza)." });
    if (sp && c) { var v = velocidad(sp, cl, lv), tiene_v = num(p.speed, sp.v); if (Math.abs(tiene_v - v) > 0.01) I.push({ l: "warn", k: "speed", t: "Velocidad " + tiene_v + " m: a un " + sn.toLowerCase() + " " + cl.toLowerCase() + " de nivel " + lv + " le corresponden " + v + " m" + (plano(cl) === "barbaro" && lv >= 5 ? ", salvo que lleve armadura pesada (" + sp.v + " m)" : "") + "." }); }
    return { I: I, clase: cl, trasfondo: bn, especie: sn, fijo: fijo };
  }

  /* La parte de la ficha que deciden las reglas. Si cambia después de aprobarla, la aprobación deja de valer. */
  function firma(p) {
    p = obj(p) || {}; var ab = obj(p.ab) || {};
    return JSON.stringify([plano(p.race), plano(p.cls), plano(p.bg), nivel(p), Math.round(num(p.max, 0)), Math.round(num(p.ac, 0)), num(p.speed, 0), String(p.cast || ""),
      ABK.map(function (k) { return Math.round(num(ab[k], 10)); }), lista(p.sv).slice().sort(), lista(p.sk).slice().sort(), lista(p.spells).slice().sort()]);
  }
  function aprobada(p) { return !!(obj(p) && typeof p.okf === "string" && p.okf === firma(p)); }

  /* ---- ajuste con IA ---- */
  function prompt(p, rev, R) {
    p = obj(p) || {}; R = obj(R) || {};
    var c = rev.clase ? R.cl[rev.clase] : null, bg = rev.trasfondo ? R.bg[rev.trasfondo] : null, sp = rev.especie ? R.sp[rev.especie] : null, lv = Math.max(1, Math.min(20, nivel(p) || 1)), k = plano(rev.clase);
    var ficha = { nombre: String(p.name || "").slice(0, 60), especie: p.race || "", clase: p.cls || "", trasfondo: p.bg || "", nivel: lv, caracteristicas: obj(p.ab) || {}, pg_max: p.max, ca: p.ac, velocidad: p.speed, salvaciones: lista(p.sv), habilidades: lista(p.sk), caracteristica_conjuros: p.cast || "", conjuros: lista(p.spells) };
    var reglas = ["Compra de puntos: 27 puntos, cada puntuación base entre 8 y 15 (cuestan 8:0, 9:1, 10:2, 11:3, 12:4, 13:5, 14:7, 15:9), o el conjunto 15, 14, 13, 12, 10, 8. Ninguna puntuación final pasa de 20."];
    if (bg) reglas.push("Trasfondo " + rev.trasfondo + ": +2 y +1, o +1 a las tres, entre " + bg.ab.join(", ") + ". Habilidades obligatorias: " + bg.sk.join(" y ") + ".");
    if (c) {
      reglas.push("Clase " + rev.clase + ": dado de golpe d" + c.hd + " (PG a nivel 1: " + c.hd + " más el modificador de Constitución; cada nivel siguiente, " + (Math.floor(c.hd / 2) + 1) + " más el modificador). Salvaciones: " + c.sv.join(" y ") + ". Elige " + c.n + " habilidades de: " + (c.sk || lista(R.skills)).join(", ") + "." + (c.c ? " Característica de conjuros: " + c.c + "." : " No lanza conjuros por su clase."));
      reglas.push("Mejoras de característica ganadas a nivel " + lv + ": " + mejoras(rev.clase, lv) + " (cada una, +2 a una o +1 a dos).");
      if (c.c && PREP[k]) reglas.push("A nivel " + lv + ": " + (TRUCOS[k] ? TRUCOS[k][lv - 1] + " trucos y " : "") + PREP[k][lv - 1] + " conjuros preparados, de nivel " + nivelMaxConjuro(rev.clase, lv) + " como máximo." + (Array.isArray(R.conj) ? " Lista de la clase hasta ese nivel: " + R.conj.filter(function (s) { return s[1] <= nivelMaxConjuro(rev.clase, lv) && lista(s[3]).some(function (y) { return plano(y) === k; }); }).map(function (s) { return s[0] + " (" + s[1] + ")"; }).join(", ").slice(0, 2600) + "." : ""));
    }
    if (sp) reglas.push("Especie " + rev.especie + ": velocidad " + (c ? velocidad(sp, rev.clase, lv) : sp.v) + " m" + (sp.sk ? "; una habilidad más" + (sp.sk.length < 10 ? " entre " + sp.sk.join(", ") : " a elegir") : "") + (sp.hp ? "; +1 PG por nivel" : "") + ".");
    return "Eres un árbitro de Dungeons & Dragons 5.5 (reglas de 2024, SRD 5.2.1). Esta ficha, hecha a mano, no cumple las reglas de creación. Corrígela cambiando lo mínimo: respeta la idea del personaje, su especie, su clase, su trasfondo y su nivel, conserva lo que ya es válido y toca solo lo que causa cada problema.\n\n" +
      "FICHA:\n" + JSON.stringify(ficha) + "\n\nPROBLEMAS DETECTADOS:\n" + rev.I.map(function (x) { return "- " + x.t; }).join("\n") + "\n\nREGLAS QUE APLICAN:\n" + reglas.map(function (x) { return "- " + x; }).join("\n") +
      "\n\nResponde SOLO con JSON, sin texto alrededor, con los campos que cambies y ninguno más: {\"caracteristicas\":{\"fue\":0,\"des\":0,\"con\":0,\"int\":0,\"sab\":0,\"car\":0},\"pg_max\":0,\"ca\":0,\"velocidad\":0,\"salvaciones\":[\"fue\"],\"habilidades\":[\"...\"],\"caracteristica_conjuros\":\"int|sab|car\",\"conjuros\":[\"...\"],\"por_que\":\"dos frases, en español de España, explicando qué has cambiado\"}. Usa los nombres exactos de habilidades y conjuros.";
  }

  /* Lo que la IA propone, reducido a campos válidos de la ficha. Lo que no se reconoce se descarta. */
  function leer(j, R) {
    j = obj(j) || {}; j = obj(j.cambios) || j; R = obj(R) || {};
    var c = {}, ab = obj(j.caracteristicas), SK = lista(R.skills), F = {};
    lista(R.conj).forEach(function (s) { F[plano(s[0])] = s[0]; });
    var uno = function (L, x) { var k = plano(x); return L.filter(function (y) { return plano(y) === k; })[0] || ""; }, sinRepetir = function (x, i, A) { return x && A.indexOf(x) === i; };
    if (ab) { var o = {}, n = 0; ABK.forEach(function (k) { if (tiene(ab, k) && isFinite(num(ab[k], NaN))) { o[k] = Math.max(1, Math.min(30, Math.round(num(ab[k], 10)))); n += 1; } }); if (n) c.ab = o; }
    if (isFinite(num(j.pg_max, NaN))) c.max = Math.max(1, Math.min(999, Math.round(num(j.pg_max, 1))));
    if (isFinite(num(j.ca, NaN))) c.ac = Math.max(1, Math.min(40, Math.round(num(j.ca, 10))));
    if (isFinite(num(j.velocidad, NaN))) c.speed = Math.max(0, Math.min(60, Math.round(num(j.velocidad, 9) * 2) / 2));
    if (Array.isArray(j.salvaciones)) c.sv = j.salvaciones.map(function (x) { return plano(x).slice(0, 3); }).filter(function (x) { return ABK.indexOf(x) >= 0; }).filter(sinRepetir).slice(0, 6);
    if (Array.isArray(j.habilidades)) c.sk = j.habilidades.map(function (x) { return uno(SK, x); }).filter(sinRepetir).slice(0, 18);
    if (typeof j.caracteristica_conjuros === "string" && ["int", "sab", "car", ""].indexOf(plano(j.caracteristica_conjuros).slice(0, 3)) >= 0) c.cast = plano(j.caracteristica_conjuros).slice(0, 3);
    if (Array.isArray(j.conjuros)) c.spells = j.conjuros.map(function (x) { return F[plano(x)] || (Array.isArray(R.conj) ? "" : String(x || "").trim().slice(0, 60)); }).filter(sinRepetir).slice(0, 60);
    return { c: c, por: String(j.por_que || "").replace(/\s+/g, " ").trim().slice(0, 400) };
  }

  /* Una ficha nueva con los cambios puestos. La que entra no se toca. */
  function aplicar(p, c) {
    var r = {}, k; p = obj(p) || {}; c = obj(c) || {};
    for (k in p) if (tiene(p, k)) r[k] = p[k];
    for (k in c) if (tiene(c, k) && k !== "ab") r[k] = Array.isArray(c[k]) ? c[k].slice() : c[k];
    if (obj(c.ab)) { var ab = {}; ABK.forEach(function (x) { ab[x] = tiene(c.ab, x) ? c.ab[x] : num(obj(p.ab) && p.ab[x], 10); }); r.ab = ab; }
    if (tiene(r, "max") && num(r.hp, 0) > r.max) r.hp = r.max;
    return r;
  }

  /* Los cambios, en frases para enseñarlos antes de aplicarlos. */
  function cambios(p, c) {
    var D = [], ab = obj(p && p.ab) || {}; c = obj(c) || {};
    var listas = function (antes, ahora) { var q = ahora.filter(function (x) { return antes.indexOf(x) < 0; }), s = antes.filter(function (x) { return ahora.indexOf(x) < 0; }); return [s.length ? "quita " + s.join(", ") : "", q.length ? "añade " + q.join(", ") : ""].filter(Boolean).join("; "); };
    if (obj(c.ab)) ABK.forEach(function (k) { if (tiene(c.ab, k) && c.ab[k] !== Math.round(num(ab[k], 10))) D.push(ABL[k] + ": " + Math.round(num(ab[k], 10)) + " → " + c.ab[k]); });
    [["max", "PG máximos"], ["ac", "CA"], ["speed", "Velocidad"]].forEach(function (x) { if (tiene(c, x[0]) && c[x[0]] !== num(p[x[0]], NaN)) D.push(x[1] + ": " + (p[x[0]] == null ? "sin dato" : p[x[0]]) + " → " + c[x[0]]); });
    if (tiene(c, "cast") && c.cast !== String(p.cast || "")) D.push("Característica de conjuros: " + (ABL[p.cast] || "ninguna") + " → " + (ABL[c.cast] || "ninguna"));
    [["sv", "Salvaciones"], ["sk", "Habilidades"], ["spells", "Conjuros"]].forEach(function (x) { if (!tiene(c, x[0])) return; var t = listas(lista(p[x[0]]), c[x[0]]); if (t) D.push(x[1] + ": " + (x[0] === "sv" ? t.replace(/\b(fue|des|con|int|sab|car)\b/g, function (m) { return ABL[m]; }) : t)); });
    return D;
  }

  g.FICHA = { revisar: revisar, firma: firma, aprobada: aprobada, prompt: prompt, leer: leer, aplicar: aplicar, cambios: cambios, cuadraCompra: cuadraCompra, TRUCOS: TRUCOS, PREP: PREP,
    revConjuros: function (p, c, nombre, bg, raza, lv, R) { var I = []; revConjuros(p, c, nombre, bg, raza, lv, R, I); return I; } };
})(typeof window !== "undefined" ? window : globalThis);
