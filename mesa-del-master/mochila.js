/* Crónicas D&D: poner cosas en la mochila de un personaje sin escribirlas. Tres fuentes: las monedas, el equipo de la SRD
   (data/srd-equipo.json, el mismo catálogo de tienda.js, aquí sin cobrarlo) y los objetos mágicos de la SRD 5.2.1
   (data/srd-magicos.json, CC BY 4.0). Aquí se calcula la mochila nueva y la página la guarda; nada cambia lo que recibe.
   Un objeto mágico: { n nombre, k tipo, r rareza (0 a 5), s sintonización (1 o «un paladín»), b armas o armaduras que
   puede ser, u resumen, d descripción }. Usa tienda.js para las monedas. Probado con node --test (servidor/mochila.test.mjs). */
(function (g) {
  "use strict";

  var TIPOS = { arma: "Arma", armadura: "Armadura o escudo", anillo: "Anillo", varita: "Varita", vara: "Vara", baston: "Bastón", pocion: "Poción", pergamino: "Pergamino",
    maravilla: "Objeto maravilloso", reliquia: "Reliquia o artefacto", llave: "Llave o pieza de la trama", otro: "Objeto" };
  var RAREZAS = ["común", "infrecuente", "raro", "muy raro", "legendario", "artefacto"];
  var DE_HISTORIA = { "comun": 0, "poco comun": 1, "infrecuente": 1, "rara": 2, "raro": 2, "muy rara": 3, "muy raro": 3, "legendaria": 4, "legendario": 4, "artefacto": 5 };
  /* Lo que sale antes de buscar nada: lo que lleva casi cualquier grupo. */
  var HABITUAL = ["Raciones", "Antorcha", "Cuerda", "Poción de curación", "Flechas", "Virotes", "Petate", "Cantimplora", "Yesquero", "Aceite", "Útiles de sanador", "Antitoxina", "Agua bendita", "Garfio de escalada", "Palanqueta", "Daga"];
  var TOPE = 9999, MAX = 99, NOMBRE = 60, USO = 300;
  /* Las bases que son un grupo entero del catálogo de equipo */
  var GRUPO = {
    arma: function (a) { return a.g === "arma-s" || a.g === "arma-m"; },
    cac: function (a) { return GRUPO.arma(a) && !/munición/.test(a.u || "") && a.n !== "Dardo"; },
    munic: function (a) { return a.g === "munic"; },
    arm: function (a) { return /^arm-[lmp]$/.test(a.g); },
    armp: function (a) { return /^arm-[mp]$/.test(a.g) && a.n !== "Armadura de pieles"; }
  };

  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function flat(v) { return String(v == null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
  function txt(v, n) { return typeof v === "string" ? v.replace(/[<>&"`]/g, "").replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, n).trim() : ""; }
  function cuantos(n) { n = Math.floor(Number(n)); return n >= 1 ? Math.min(MAX, n) : 1; }

  /* Lo que llega del fichero no se da por bueno: solo pasan los campos conocidos y con su tipo. */
  function limpia(datos) {
    return lista(datos && datos.obj).reduce(function (L, o) {
      var n = txt(o && o.n, NOMBRE), u = txt(o && o.u, USO);
      if (!n || !u || !tiene(TIPOS, o.k) || !tiene(RAREZAS, o.r)) return L;
      var x = { n: n, k: o.k, r: o.r }, s = o.s === 1 ? 1 : txt(o.s, 120), d = txt(o.d, 2400);
      var b = Array.isArray(o.b) ? o.b.map(function (y) { return txt(y, NOMBRE); }).filter(Boolean) : tiene(GRUPO, o.b) ? o.b : null;
      if (s) x.s = s;
      if (b && b.length) x.b = b;
      x.u = u;
      if (d) x.d = d;
      return L.concat([x]);
    }, []);
  }

  /* Los objetos que el máster tiene en el registro de la historia (objetos.js), con la forma de los de aquí. */
  function deHistoria(items) {
    return lista(items).reduce(function (L, it) {
      var n = txt(it && it.n, NOMBRE);
      if (!n) return L;
      var r = flat(it.r), x = { n: n, k: tiene(TIPOS, it.k) ? it.k : "otro" };
      if (tiene(DE_HISTORIA, r)) x.r = DE_HISTORIA[r];
      if (it.sint) x.s = 1;
      x.u = txt(it.q, USO);
      return L.concat([x]);
    }, []);
  }

  /* De qué armas, armaduras o municiones puede ser un objeto: los nombres del catálogo de equipo. */
  function bases(o, cat) {
    if (!o || !o.b) return [];
    return Array.isArray(o.b) ? o.b : lista(cat).filter(GRUPO[o.b]).map(function (a) { return a.n; });
  }
  function articulo(cat, n) { return lista(cat).filter(function (a) { return a.n === n; })[0] || null; }

  /* Une frases sin pasarse de lo que admite una línea de la mochila; la que no cabe entera se queda fuera. */
  function cabe(P) {
    var t = P.filter(Boolean).join(" ");
    if (t.length <= USO) return t;
    var r = t.split(/(?<=\.)\s+/).reduce(function (r, f) { return r.fin || (r.t + " " + f).trim().length > USO ? { t: r.t, fin: true } : { t: (r.t + " " + f).trim(), fin: false }; }, { t: "", fin: false }).t;
    return r || t.slice(0, USO - 1).trim() + "…";
  }
  function sintoniza(o) { return !o.s ? "" : "Requiere sintonización" + (o.s === 1 ? "" : " por parte de " + o.s) + "."; }
  function nombre(o, base) {
    if (!base) return o.n;
    var m = /^(?:Arma|Armadura|Munición) (\+\d)$/.exec(o.n);
    return (m ? base + " " + m[1] : o.n + " (" + base.charAt(0).toLowerCase() + base.slice(1) + ")").slice(0, NOMBRE);
  }
  /* La línea de la mochila. Solo se cuenta lo que se gasta (pociones, pergaminos y munición) o lo que se lleva repetido. */
  function magico(o, base, cat, n) {
    n = cuantos(n);
    base = bases(o, cat).indexOf(base) >= 0 ? base : "";
    var a = base ? articulo(cat, base) : null, gasta = o.k === "pocion" || o.k === "pergamino" || o.b === "munic" || /^Ficha de pluma/.test(o.n);
    return { n: nombre(o, base), c: gasta || n > 1 ? n : null, u: cabe([sintoniza(o), a && a.u && o.b !== "munic" ? a.u.replace(/\.?$/, ".") : "", o.u]) };
  }
  function comun(a, n) { return { n: a.n, c: cuantos(n) * (a.l > 1 ? a.l : 1), u: g.TIENDA.uso(a) }; }

  /* La mochila con el objeto dentro: si ya lo lleva, suma q; lo que no se contaba vale por uno. */
  function mete(mochila, o, q) {
    var k = flat(o.n), L = lista(mochila), i = L.findIndex(function (x) { return x && flat(x.n) === k; });
    if (i < 0) return L.concat([o]);
    return L.map(function (x, j) { return j === i ? { n: x.n, c: Math.min(TOPE, (x.c == null ? 1 : x.c) + q), u: x.u || o.u || "" } : x; });
  }

  function esMoneda(o) { var k = flat(o && o.n); return g.TIENDA.MONEDAS.some(function (m) { return flat(m[0]) === k; }); }
  /* Suma n monedas de una clase (po, pp, pc, pe, ppt) o las quita si n es negativo. Si de esa clase no hay bastantes, cambia las demás. */
  function monedas(mochila, clase, n) {
    var T = g.TIENDA, m = T.MONEDAS.filter(function (x) { return x[2] === clase; })[0];
    if (!m || typeof n !== "number" || Math.floor(n) !== n || !n) return { ok: false, por: "no" };
    var C = T.monedas(mochila), hay = C[clase];
    if (hay + n > TOPE) return { ok: false, por: "tope" };
    if (hay + n >= 0) return { ok: true, mochila: T.conMonedas(mochila, T.MONEDAS.map(function (x) { return C[x[2]] + (x[2] === clase ? n : 0); })) };
    var r = T.gasta(mochila, -n * m[1]);
    return r ? { ok: true, mochila: r } : { ok: false, por: "falta" };
  }
  /* «15 po y 2 pc»: cada clase tal como la lleva, sin cambiarla. */
  function dinero(mochila) {
    var C = g.TIENDA.monedas(mochila);
    var P = g.TIENDA.MONEDAS.slice().reverse().filter(function (m) { return C[m[2]]; }).map(function (m) { return C[m[2]] + " " + m[2]; });
    return P.length < 2 ? P.join("") : P.slice(0, -1).join(", ") + " y " + P[P.length - 1];
  }

  function palabras(q) { return flat(q).split(/\s+/).filter(Boolean); }
  function todas(P, t) { return P.every(function (p) { return t.indexOf(p) >= 0; }); }
  /* f: { q texto, k tipo, r rareza }. Primero lo que coincide en el nombre; después lo que coincide por el arma que puede ser. */
  function busca(L, f, cat) {
    var P = palabras(f.q), M = lista(L).filter(function (o) { return (!f.k || o.k === f.k) && (f.r == null || f.r === "" || String(o.r) === String(f.r)); });
    if (!P.length) return M;
    var enNombre = M.filter(function (o) { return todas(P, flat(o.n)); });
    return enNombre.concat(M.filter(function (o) { return enNombre.indexOf(o) < 0 && bases(o, cat).some(function (b) { return todas(P, flat(o.n + " " + b)); }); }));
  }
  /* La base que se está buscando («espada larga +1»), para que ya salga elegida. */
  function baseDe(o, q, cat) {
    var P = palabras(q), n = flat(o.n), faltan = P.filter(function (p) { return n.indexOf(p) < 0; });
    return faltan.length ? bases(o, cat).filter(function (b) { return todas(faltan, flat(b)); })[0] || "" : "";
  }

  g.MOCHILA = { TIPOS: TIPOS, RAREZAS: RAREZAS, HABITUAL: HABITUAL, limpia: limpia, deHistoria: deHistoria, bases: bases, magico: magico, comun: comun, mete: mete,
    esMoneda: esMoneda, monedas: monedas, dinero: dinero, busca: busca, baseDe: baseDe };
})(typeof window !== "undefined" ? window : globalThis);
