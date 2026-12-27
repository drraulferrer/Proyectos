/* Crónicas D&D: la tienda. El catálogo es el capítulo «Equipo» de la SRD 5.2.1 (data/srd-equipo.json, CC BY 4.0), con el
   precio en piezas de cobre y el peso en gramos. El dinero de un personaje son las monedas de su mochila («Monedas de oro»,
   «de plata»…), así que comprar y vender es cambiar esa mochila: aquí se calcula la nueva y la página la guarda.
   Reglas de la SRD: los precios son fijos y el equipo se revende a la mitad. El reparto del catálogo en tiendas es de este
   proyecto; de la SRD solo sale qué conjuros de pago hay según el tamaño de la población.
   Artículo: { n, g (grupo), p (precio en pc), w (gramos), u (resumen), d (descripción de la SRD), l (unidades por lote),
   m (población mínima: 0 aldea, 1 pueblo, 2 ciudad), pone }.
   Sin dependencias y sin tocar la página: script normal (window.TIENDA), probado con node --test. */
(function (g) {
  "use strict";

  /* nombre en la mochila, valor en piezas de cobre y abreviatura, de menor a mayor */
  var MONEDAS = [["Monedas de cobre", 1, "pc"], ["Monedas de plata", 10, "pp"], ["Monedas de electro", 50, "pe"], ["Monedas de oro", 100, "po"], ["Monedas de platino", 1000, "ppt"]];
  var CAMBIO = [3, 1, 0]; // el cambio y lo que se cobra se dan en oro, plata y cobre
  var TAM = [["aldea", "Aldea", "en una aldea"], ["pueblo", "Pueblo", "en un pueblo"], ["ciudad", "Ciudad", "en una ciudad"]];
  var GRUPOS = { "arma-s": "Armas sencillas", "arma-m": "Armas marciales", "arm-l": "Armaduras ligeras", "arm-m": "Armaduras medias", "arm-p": "Armaduras pesadas", "escudo": "Escudos",
    "herr": "Herramientas de artesano", "herr-o": "Otras herramientas", "instr": "Instrumentos musicales", "juego": "Juegos", "avent": "Equipo de aventureros", "canal": "Canalizadores",
    "munic": "Munición", "paquete": "Paquetes", "mont": "Monturas y otros animales", "arreo": "Arreos y vehículos de tiro", "vehic": "Barcos y aeronaves", "comida": "Comida y bebida",
    "posada": "Alojamiento", "asal": "Asalariados", "conj": "Lanzamiento de conjuros" };
  /* k: clave; n: cómo sale en la lista; c: cómo se dice en una frase; g: grupos enteros; s: artículos sueltos por nombre */
  var TIENDAS = [
    { k: "todo", n: "Todo el catálogo", c: "mercado" },
    { k: "general", n: "Tienda general", c: "tienda general", g: ["avent", "paquete", "canal", "munic"] },
    { k: "armeria", n: "Herrería y armería", c: "herrería y armería", g: ["arma-s", "arma-m", "arm-l", "arm-m", "arm-p", "escudo", "munic"] },
    { k: "taller", n: "Taller de artesanos", c: "taller de artesanos", g: ["herr", "herr-o", "instr", "juego"] },
    { k: "botica", n: "Botica", c: "botica", s: ["Ácido", "Antitoxina", "Fuego de alquimista", "Poción de curación", "Veneno básico", "Perfume", "Vial", "Frasco", "Botella de cristal", "Saquito de componentes",
      "Suministros de alquimista", "Útiles de herborista", "Útiles de sanador", "Útiles de envenenador", "Canalizador druídico (bastón de madera)", "Canalizador druídico (rama de muérdago)", "Canalizador druídico (varita de tejo)"] },
    { k: "templo", n: "Templo", c: "templo", g: ["conj"], s: ["Agua bendita", "Útiles de sanador", "Poción de curación", "Antitoxina", "Vela", "Túnica", "Símbolo sagrado (amuleto)", "Símbolo sagrado (emblema)", "Símbolo sagrado (relicario)"] },
    { k: "libreria", n: "Librería", c: "librería", s: ["Libro", "Papel", "Pergamino", "Pergamino de conjuro (truco)", "Pergamino de conjuro (nivel 1)", "Tinta", "Pluma", "Mapa", "Estuche para mapas o pergaminos", "Lupa",
      "Suministros de calígrafo", "Herramientas de cartógrafo", "Saquito de componentes", "Canalizador arcano (bastón)", "Canalizador arcano (cristal)", "Canalizador arcano (orbe)", "Canalizador arcano (vara)", "Canalizador arcano (varita)"] },
    { k: "establo", n: "Establo", c: "establo", g: ["mont", "arreo"] },
    { k: "posada", n: "Posada", c: "posada", g: ["comida", "posada"] },
    { k: "astillero", n: "Astillero", c: "astillero", g: ["vehic"] },
    { k: "gremio", n: "Casa de contratación", c: "casa de contratación", g: ["asal"] }
  ];
  var MAX = 99, CTX = 2600, TOPE = 9999; // TOPE: lo más que admite una línea de la mochila (recursos.js)

  function flat(v) { return String(v == null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
  function ent(v) { v = typeof v === "string" && /^\d+$/.test(v) ? +v : v; return typeof v === "number" && isFinite(v) && Math.floor(v) === v ? v : null; }
  function txt(v, n) { return typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n) : ""; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function deTam(t) { for (var i = 0; i < TAM.length; i++) if (TAM[i][0] === t) return i; return 0; }
  function deTienda(k) { for (var i = 0; i < TIENDAS.length; i++) if (TIENDAS[i].k === k) return TIENDAS[i]; return null; }
  function cuantos(n) { n = ent(n); return n == null || n < 1 ? 1 : Math.min(MAX, n); }

  /* Lo que llega del fichero no se da por bueno: solo pasan los campos conocidos y con su tipo. */
  function limpia(datos) {
    return lista(datos && datos.art).reduce(function (L, a) {
      var n = txt(a && a.n, 80), p = ent(a && a.p);
      if (!n || !Object.prototype.hasOwnProperty.call(GRUPOS, a.g) || p == null || p < 1) return L;
      var o = { n: n, g: a.g, p: p }, w = ent(a.w), l = ent(a.l), m = ent(a.m), u = txt(a.u, 300), d = txt(a.d, 2400), pone = txt(a.pone, 120);
      if (w != null && w > 0) o.w = w;
      if (u) o.u = u;
      if (d) o.d = d;
      if (l != null && l > 1 && l <= 1000) o.l = l;
      if (m === 0 || m === 1 || m === 2) o.m = m;
      if (pone) o.pone = pone;
      return L.concat([o]);
    }, []);
  }

  function miles(n) { return n >= 10000 ? String(n).replace(/\B(?=(\d{3})+$)/g, "\u00a0") : String(n); }
  function junta(P) { return P.length < 2 ? P.join("") : P.slice(0, -1).join(", ") + " y " + P[P.length - 1]; }
  /* [[cuántas, índice en MONEDAS]…] en oro, plata y cobre */
  function reparte(pc) {
    return CAMBIO.reduce(function (r, i) { var k = Math.floor(r.q / MONEDAS[i][1]); return { q: r.q - k * MONEDAS[i][1], L: k ? r.L.concat([[k, i]]) : r.L }; }, { q: Math.max(0, ent(pc) || 0), L: [] }).L;
  }
  function precio(pc) {
    var L = reparte(pc);
    return L.length ? junta(L.map(function (x) { return miles(x[0]) + " " + MONEDAS[x[1]][2]; })) : "0 pc";
  }
  function peso(gr) {
    gr = ent(gr);
    if (gr == null || gr <= 0) return "";
    return gr < 500 ? gr + " g" : String(Math.round(gr / 10) / 100).replace(".", ",") + " kg";
  }

  function esMoneda(o) { var k = flat(o && o.n); for (var i = 0; i < MONEDAS.length; i++) if (flat(MONEDAS[i][0]) === k) return i; return -1; }
  function cuenta(o) { var c = ent(o && o.c); return c != null && c > 0 ? c : 0; }
  /* cuántas monedas de cada clase hay en la mochila, en el orden de MONEDAS */
  function cuentas(mochila) {
    return lista(mochila).reduce(function (C, o) { var i = esMoneda(o); return i < 0 ? C : C.map(function (c, j) { return j === i ? c + cuenta(o) : c; }); }, MONEDAS.map(function () { return 0; }));
  }
  function total(C) { return C.reduce(function (s, c, i) { return s + c * MONEDAS[i][1]; }, 0); }
  function bolsa(mochila) { return total(cuentas(mochila)); }
  function monedas(mochila) { return cuentas(mochila).reduce(function (o, c, i) { o[MONEDAS[i][2]] = c; return o; }, {}); }

  /* Paga con las monedas más grandes que no se pasan; si no llega justo, cambia la más pequeña que sobre. */
  function paga(C, pc) {
    var r = MONEDAS.reduceRight(function (r, m, i) { var k = Math.min(r.C[i], Math.floor(r.q / m[1])); return { q: r.q - k * m[1], C: r.C.map(function (c, j) { return j === i ? c - k : c; }) }; }, { q: pc, C: C });
    if (!r.q) return r.C;
    var rota = -1;
    r.C.forEach(function (c, i) { if (rota < 0 && c > 0 && MONEDAS[i][1] > r.q) rota = i; });
    return cobra(r.C.map(function (c, i) { return i === rota ? c - 1 : c; }), MONEDAS[rota][1] - r.q);
  }
  function cobra(C, pc) { return holgado(reparte(pc).reduce(function (C, x) { return C.map(function (c, i) { return i === x[1] ? c + x[0] : c; }); }, C)); }
  /* El oro que no cabe en su línea pasa a platino, de diez en diez. */
  function holgado(C) {
    var k = C[3] > TOPE ? Math.ceil((C[3] - TOPE) / 10) : 0;
    return k ? C.map(function (c, i) { return i === 3 ? c - k * 10 : i === 4 ? c + k : c; }) : C;
  }
  /* La mochila con las monedas de C: cada clase queda en su sitio, las que se agotan salen y las nuevas van al final. */
  function conMonedas(mochila, C) {
    var visto = MONEDAS.map(function () { return false; });
    var L = lista(mochila).reduce(function (L, o) {
      var i = esMoneda(o);
      if (i < 0) return L.concat([o]);
      if (visto[i] || !C[i]) { visto[i] = true; return L; }
      visto[i] = true;
      return L.concat([{ n: o.n, c: C[i], u: o.u || "" }]);
    }, []);
    return MONEDAS.reduce(function (L, m, i) { return visto[i] || !C[i] ? L : L.concat([{ n: m[0], c: C[i], u: "" }]); }, L);
  }

  function servicio(a) {
    return !!a && (a.g === "posada" || a.g === "asal" || a.g === "conj" || /^Comida /.test(a.n) || a.n === "Estabulado por día" || a.n === "Jarra de cerveza");
  }
  function lote(a) { return a && a.l > 1 ? a.l : 1; }
  /* Lo que se apunta en la mochila como «cuándo y cómo se usa»: el resumen o las primeras frases de la descripción. */
  function uso(a) {
    if (!a) return "";
    if (a.u) return a.u.slice(0, 300);
    return String(a.d || "").split(/(?<=\.)\s+/).reduce(function (r, f) { return r.fin || (r.t + " " + f).trim().length > 300 ? { t: r.t, fin: true } : { t: (r.t + " " + f).trim(), fin: false }; }, { t: "", fin: false }).t;
  }
  function donde(mochila, a) { var k = flat(a && a.n), L = lista(mochila); for (var i = 0; i < L.length; i++) if (L[i] && flat(L[i].n) === k) return i; return -1; }
  /* cuántos lotes de ese artículo lleva: lo que no se cuenta vale por uno */
  function lleva(mochila, a) {
    var i = donde(mochila, a);
    if (i < 0) return 0;
    var o = lista(mochila)[i];
    return o.c == null ? 1 : Math.floor(cuenta(o) / lote(a));
  }

  function compra(mochila, a, n) {
    if (!a || !(a.p > 0)) return { ok: false, por: "no" };
    n = cuantos(n);
    var C = cuentas(mochila), debe = a.p * n, hay = total(C);
    if (hay < debe) return { ok: false, por: "falta", falta: debe - hay };
    var L = conMonedas(mochila, paga(C, debe)), i = donde(L, a), mas = n * lote(a);
    if (!servicio(a) && i >= 0 && (L[i].c == null ? 1 : cuenta(L[i])) + mas > TOPE) return { ok: false, por: "tope" };
    if (!servicio(a)) {
      L = i < 0 ? L.concat([{ n: a.n, c: mas, u: uso(a) }]) : L.map(function (o, j) { return j === i ? { n: o.n, c: (o.c == null ? 1 : cuenta(o)) + mas, u: o.u || uso(a) } : o; });
    }
    return { ok: true, mochila: L, paga: debe, queda: hay - debe };
  }

  function vende(mochila, a, n) {
    if (!a || servicio(a)) return { ok: false, por: "no" };
    n = cuantos(n);
    if (lleva(mochila, a) < n) return { ok: false, por: "no" };
    var gana = Math.floor(a.p * n / 2);
    if (!gana) return { ok: false, por: "nada" };
    var i = donde(mochila, a), menos = n * lote(a);
    var L = lista(mochila).reduce(function (L, o, j) {
      if (j !== i) return L.concat([o]);
      var q = o.c == null ? 0 : cuenta(o) - menos;
      return q > 0 ? L.concat([{ n: o.n, c: q, u: o.u || "" }]) : L;
    }, []);
    var C = cobra(cuentas(L), gana);
    return { ok: true, mochila: conMonedas(L, C), cobra: gana, queda: total(C) };
  }

  function surtido(cat, k, tam) {
    var t = deTienda(k), nivel = deTam(tam);
    if (!t) return [];
    return lista(cat).filter(function (a) {
      if ((a.m || 0) > nivel) return false;
      return t.k === "todo" || (t.g || []).indexOf(a.g) >= 0 || (t.s || []).indexOf(a.n) >= 0;
    });
  }
  function busca(L, q) { q = flat(q); return q ? lista(L).filter(function (a) { return flat(a.n).indexOf(q) >= 0; }) : lista(L); }

  /* La tienda abierta en la escena, tal como se guarda en la historia: { k, t, n (nombre que le da el máster) } */
  function estado(v) {
    if (!v || typeof v !== "object" || !deTienda(v.k)) return null;
    return { k: v.k, t: TAM[deTam(v.t === undefined ? "pueblo" : v.t)][0], n: txt(v.n, 60) };
  }
  function ctx(cat, v) {
    var e = estado(v), L = e ? surtido(cat, e.k, e.t) : [];
    if (!L.length) return "";
    var t = deTienda(e.k), cab = "TIENDA ABIERTA EN LA ESCENA: " + (e.n ? e.n + " (" + t.c + ", " + TAM[deTam(e.t)][2] + ")" : t.c + " " + TAM[deTam(e.t)][2]) + ". Precios de la SRD, fijos; el equipo se revende a mitad de precio. No inventes otros precios ni artículos que no estén aquí: ";
    var fin = ". El máster apunta las compras en la mochila de cada personaje.";
    var r = L.reduce(function (r, a) { var x = a.n + " " + precio(a.p); return r.corta || cab.length + r.t.length + x.length + fin.length + 70 > CTX ? { t: r.t, corta: true } : { t: r.t ? r.t + "; " + x : x, corta: false }; }, { t: "", corta: false });
    return cab + r.t + (r.corta ? "; y más artículos con su precio en el catálogo del máster" : "") + fin;
  }

  g.TIENDA = { MONEDAS: MONEDAS, TAM: TAM, GRUPOS: GRUPOS, TIENDAS: TIENDAS, limpia: limpia, precio: precio, peso: peso, bolsa: bolsa, monedas: monedas, servicio: servicio, uso: uso, lleva: lleva,
    compra: compra, vende: vende, surtido: surtido, busca: busca, estado: estado, ctx: ctx };
})(typeof window !== "undefined" ? window : globalThis);
