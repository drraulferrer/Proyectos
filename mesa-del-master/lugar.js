/* La escena que está en pantalla: el lugar, su gente y su combate previsto. El combate se guarda en el lugar
   (enc: [{ n, q }], encT: cuándo se jugó); si no hay ninguno guardado, se propone el que el texto sitúa allí.
   Solo lee la historia: quien guarda es la página, que pinta escapado lo que sale de aquí. */
(function (g) {
  "use strict";
  var MAX_TIPOS = 6, MAX_IGUALES = 12;
  var CIFRA = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
  function arr(v) { return Array.isArray(v) ? v : []; }
  function txt(v) { return typeof v === "string" ? v : v == null ? "" : String(v); }
  function clave(t) { return txt(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^\S\n]+/g, " ").trim(); }
  function patron(k) {
    var p = k.split(" ").map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:e?s)?"; }).join(" ");
    return new RegExp("(^|[^a-z0-9])" + p + "(?![a-z0-9])", "g");
  }
  function nombra(texto, nombre) { var k = clave(nombre); return k.length >= 3 && patron(k).test(clave(texto)); }
  function tope(q) { return Math.max(1, Math.min(MAX_IGUALES, Math.floor(Number(q)) || 1)); }

  function limpia(v) {
    return arr(v).reduce(function (L, x) {
      var n = x ? txt(x.n).trim().slice(0, 80) : "";
      if (!n) return L;
      if (L.some(function (y) { return y.n === n; })) return L.map(function (y) { return y.n === n ? { n: n, q: tope(y.q + tope(x.q)) } : y; });
      return L.concat([{ n: n, q: tope(x.q) }]);
    }, []).slice(0, MAX_TIPOS);
  }

  /* { k: "p" o "c", o: el lugar o el capítulo }. Un mapa que no es de ningún lugar deja el capítulo en curso. */
  function ahora(s, mapId, cap) {
    if (!s) return null;
    var p = mapId ? arr(s.places).filter(function (x) { return x && x.map === mapId; })[0] : null, c = arr(s.chapters)[cap];
    return p ? { k: "p", o: p } : c ? { k: "c", o: c } : null;
  }

  /* Las criaturas de la lista que nombra un texto, con su cantidad y en el orden en que salen. */
  function enTexto(texto, nombres) {
    var t = clave(texto), L = [];
    if (!t) return L;
    arr(nombres).map(function (n) { return { n: n, k: clave(n) }; })
      .filter(function (x, i, T) { return x.k.length >= 3 && T.findIndex(function (y) { return y.k === x.k; }) === i; })
      .sort(function (a, b) { return b.k.length - a.k.length; })
      .forEach(function (x) {
        t = t.replace(patron(x.k), function (m, pre, i) {
          var antes = t.slice(0, i) + pre, c = /(?:^|[^a-z0-9])([a-z]+|\d+)(?: [a-z]+)? $/.exec(antes), d = /(?:^|[^a-z0-9])([a-z]+|\d+) $/.exec(antes);
          if (!/(?:^|[^a-z])(?:no|sin|ni|ningun|ninguna)(?: [a-z]+){0,3} $/.test(antes)) {
            var q = (d && (CIFRA[d[1]] || parseInt(d[1], 10))) || (c && (CIFRA[c[1]] || parseInt(c[1], 10))) || 1;
            L.push({ n: x.n, q: tope(q), i: i });
          }
          return pre + "#".repeat(m.length - pre.length);
        });
      });
    return L.sort(function (a, b) { return a.i - b.i; }).reduce(function (R, x) {
      return R.some(function (y) { return y.n === x.n; }) ? R.map(function (y) { return y.n === x.n ? { n: y.n, q: Math.max(y.q, x.q) } : y; }) : R.concat([{ n: x.n, q: x.q }]);
    }, []).slice(0, MAX_TIPOS);
  }

  /* El texto que habla de esta escena: el del propio lugar y las frases del capítulo que lo nombran. En la escena
     del capítulo, las frases que no nombran ningún lugar. */
  function textoDe(s, a, cap) {
    var c = arr(s.chapters)[cap] || {}, F = (txt(c.foes) + "\n" + txt(c.note)).split(/(?<=[.!?;\n])/), P = arr(s.places).filter(Boolean);
    if (a.k === "p") return [txt(a.o.note), txt(a.o.read), txt(a.o.mapHint)].concat(F.filter(function (f) { return nombra(f, a.o.title); })).join("\n");
    return F.filter(function (f) { return !P.some(function (p) { return nombra(f, p.title); }); }).join("\n");
  }

  /* { L, de: "guardado" o "texto", hecho, faltan? }. faltan: criaturas guardadas que ya no están en la lista. */
  function combate(s, a, cap, nombres) {
    if (!s || !a) return { L: [], de: "texto", hecho: false };
    if (a.k === "p" && Array.isArray(a.o.enc)) {
      var G = limpia(a.o.enc), hay = function (x) { return arr(nombres).indexOf(x.n) >= 0; }, F = G.filter(function (x) { return !hay(x); });
      var r = { L: G.filter(hay), de: "guardado", hecho: !!a.o.encT };
      return F.length ? Object.assign(r, { faltan: F.map(function (x) { return x.n; }) }) : r;
    }
    return { L: enTexto(textoDe(s, a, cap), nombres), de: "texto", hecho: false };
  }

  /* cap: ids de los PNJ del capítulo; enMapa: ids de los que tienen figura en el mapa. */
  function gente(s, a, cap, enMapa) {
    var vivos = arr(s && s.npcs).filter(function (n) { return n && n.st !== "muerto"; });
    if (!a || a.k === "c") return { aqui: vivos.filter(function (n) { return arr(cap).indexOf(n.id) >= 0; }).map(function (n) { return n.id; }), resto: [] };
    var t = [a.o.note, a.o.read, a.o.mapHint].map(txt).join("\n");
    var aqui = vivos.filter(function (n) { return arr(enMapa).indexOf(n.id) >= 0 || nombra(t, n.name) || nombra(n.where, a.o.title); }).map(function (n) { return n.id; });
    return { aqui: aqui, resto: vivos.filter(function (n) { return arr(cap).indexOf(n.id) >= 0 && aqui.indexOf(n.id) < 0; }).map(function (n) { return n.id; }) };
  }

  function resumen(L) { return arr(L).map(function (x) { return x.q > 1 ? x.q + " × " + x.n : x.n; }).join(", "); }

  g.LUGAR = { ahora: ahora, combate: combate, enTexto: enTexto, gente: gente, limpia: limpia, resumen: resumen };
})(typeof window !== "undefined" ? window : globalThis);
