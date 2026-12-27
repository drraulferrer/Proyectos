/* Crónicas D&D: lo que llega en inglés de una hoja de D&D Beyond, con los nombres que usa el panel.
   El panel busca la clase, la especie y el trasfondo por su nombre en español: en inglés no calcula conjuros ni revisa la ficha.
   Lo que no conoce lo deja como está. Sin dependencias: script normal (window.BEYOND), probado con node --test. */
(function (g) {
  "use strict";
  var CLASES = { barbarian: "Bárbaro", bard: "Bardo", warlock: "Brujo", cleric: "Clérigo", druid: "Druida", ranger: "Explorador", fighter: "Guerrero",
    sorcerer: "Hechicero", wizard: "Mago", monk: "Monje", paladin: "Paladín", rogue: "Pícaro", artificer: "Artífice" };
  var ESPECIES = { dragonborn: "Dracónido", "chromatic dragonborn": "Dracónido cromático", "metallic dragonborn": "Dracónido metálico", "gem dragonborn": "Dracónido de gema", elf: "Elfo", "high elf": "Elfo alto", "wood elf": "Elfo de los bosques", drow: "Elfo oscuro (drow)", "dark elf": "Elfo oscuro (drow)", "dark elf (drow)": "Elfo oscuro (drow)",
    dwarf: "Enano", "hill dwarf": "Enano de las colinas", "mountain dwarf": "Enano de las montañas", gnome: "Gnomo", "forest gnome": "Gnomo de los bosques", "rock gnome": "Gnomo de las rocas",
    goliath: "Goliat", human: "Humano", "variant human": "Humano variante", halfling: "Mediano", "lightfoot halfling": "Mediano piesligeros", "stout halfling": "Mediano fornido",
    orc: "Orco", "half-orc": "Semiorco", "half-elf": "Semielfo" };
  var TRASFONDOS = { acolyte: "Acólito", criminal: "Criminal", sage: "Erudito", soldier: "Soldado", artisan: "Artesano", "guild artisan": "Artesano gremial", charlatan: "Charlatán", entertainer: "Artista",
    farmer: "Granjero", guard: "Guardia", guide: "Guía", hermit: "Ermitaño", merchant: "Mercader", noble: "Noble", sailor: "Marinero", scribe: "Escriba", "folk hero": "Héroe del pueblo" };
  /* Los rasgos físicos de la hoja, para el retrato y la figura. */
  var ASPECTO = [["gender", ""], ["age", "edad"], ["height", "altura"], ["hair", "pelo"], ["eyes", "ojos"], ["skin", "piel"]];
  var MAX_ASPECTO = 400, MAX_HISTORIA = 3000;

  function txt(v) { return typeof v === "string" || typeof v === "number" ? String(v).replace(/\s+/g, " ").trim() : ""; }
  function de(tabla, v) { var t = txt(v), k = t.toLowerCase(); return Object.prototype.hasOwnProperty.call(tabla, k) ? tabla[k] : t; }

  /* «Fighter / Wizard» es multiclase: se traduce cada una. */
  function clase(v) { return txt(v).split(/\s*\/\s*/).map(function (x) { return de(CLASES, x); }).filter(Boolean).join(" / "); }
  /* Lo que queda tras quitar la especie, sin las palabras de su propio nombre en español: «Elfo oscuro (drow)» lleva dentro «drow» y no
     se puede tomar por una variante, porque el panel repasa los nombres en cada repintado. La última palabra puede venir cortada. */
  function apellido(resto, nombre) {
    var N = nombre.toLowerCase().replace(/[()]/g, " ").trim().split(/\s+/), P = resto.replace(/[(),\s]+/g, " ").trim().split(" ");
    return P.filter(function (x, i) {
      var m = x.toLowerCase();
      return m && N.indexOf(m) < 0 && !(i > 0 && i === P.length - 1 && m.length < 6 && N.indexOf(P[i - 1].toLowerCase()) >= 0 && N.some(function (n) { return n.indexOf(m) === 0; }));
    }).join(" ");
  }
  /* Una variante que no está en la tabla («Blue Dragonborn») conserva su apellido: «Dracónido (Blue)». */
  var BASES = Object.keys(ESPECIES).sort(function (a, b) { return b.length - a.length; });
  function especie(v) {
    var t = txt(v), k = t.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(ESPECIES, k)) return ESPECIES[k];
    for (var i = 0; i < BASES.length; i++) {
      var at = (" " + k.replace(/[^a-z-]/g, " ") + " ").indexOf(" " + BASES[i] + " ");
      if (at < 0) continue;
      var resto = apellido(t.slice(0, at) + " " + t.slice(at + BASES[i].length), ESPECIES[BASES[i]]);
      return ESPECIES[BASES[i]] + (resto ? " (" + resto + ")" : "");
    }
    return t;
  }
  function trasfondo(v) { return de(TRASFONDOS, v); }

  function aspecto(F) {
    var L = ASPECTO.map(function (a) { var v = txt(F[a[0]]); return v && !/^(none|n\/a|-+)$/i.test(v) ? (a[1] ? a[1] + ": " : "") + v : ""; }).concat(txt(F.appearance));
    return L.filter(Boolean).join(", ").slice(0, MAX_ASPECTO);
  }
  function historia(F) { return txt(F.characterbackstory || F.backstory).slice(0, MAX_HISTORIA); }

  /* Un personaje importado antes: los campos que siguen en inglés, ya traducidos; null si no hay nada que cambiar. */
  function repasar(p) {
    var r = {}, hay = false;
    [["race", especie], ["cls", clase], ["bg", trasfondo]].forEach(function (c) {
      var v = p && p[c[0]];
      if (typeof v !== "string" || !v.trim()) return;
      var n = c[1](v);
      if (n !== txt(v)) { r[c[0]] = n; hay = true; }
    });
    return hay ? r : null;
  }

  g.BEYOND = { clase: clase, especie: especie, trasfondo: trasfondo, aspecto: aspecto, historia: historia, repasar: repasar };
})(typeof window !== "undefined" ? window : globalThis);
