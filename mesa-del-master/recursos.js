/* Lo que el personaje puede gastar o perder durante la partida (experiencia, cansancio, dados de golpe,
   espacios de conjuro, usos de rasgos y la mochila), con la misma forma en la app del máster, en el
   servidor y en el móvil del jugador. */
(function (g) {
  "use strict";
  var LIM = { nombre: 60, uso: 300, moch: 40, ras: 16, pas: 12, pjs: 12, nota: 500 };

  function txt(v, n) { return typeof v === "string" ? v.replace(/[<>&"`]/g, "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").trim().slice(0, n).trim() : ""; }
  function ent(v, a, b, d) { v = Math.round(Number(v)); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }
  function esObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function metros(n) { return String(n).replace(".", ","); }

  /* SRD 5.2.1: las pruebas con d20 bajan 2 por nivel y la velocidad 1,5 m por nivel; con 6 niveles, la muerte. */
  function cansancio(n) {
    n = ent(n, 0, 6, 0);
    if (!n) return "";
    if (n >= 6) return "Nivel 6: el personaje muere.";
    return "Nivel " + n + ": −" + 2 * n + " a las pruebas con d20 y " + metros(1.5 * n) + " m menos de velocidad. Un descanso largo quita un nivel.";
  }

  /* En qué momento del turno se usa algo, por su tiempo de lanzamiento o por el texto que lo explica. */
  function cuando(t) {
    t = String(t || "").toLowerCase();
    if (/reacci[oó]n/.test(t)) return "reaccion";
    if (/acci[oó]n adicional/.test(t)) return "adicional";
    if (/\bacci[oó]n\b/.test(t)) return "accion";
    if (/minuto|hora|ritual/.test(t)) return "fuera";
    return "siempre";
  }

  function objeto(x) {
    x = esObj(x) ? x : {};
    return { n: txt(x.n, LIM.nombre), c: x.c == null || x.c === "" ? null : ent(x.c, 0, 9999, 0), u: txt(x.u, LIM.uso) };
  }

  function largo(v, n) { return String(typeof v === "string" ? v : "").split("\n").map(function (l) { return txt(l, n); }).filter(Boolean).join("\n").slice(0, n).trim(); }
  function numeros(m, tope, max) {
    var o = {};
    if (esObj(m)) Object.keys(m).slice(0, tope).forEach(function (k) { var v = Number(m[k]); if (/^[a-z0-9ñ |]{1,70}$/.test(k) && isFinite(v) && v > 0 && v <= max) o[k] = v; });
    return o;
  }
  /* Lo que solo sale en la ficha en PDF (oficial.js). Viaja con los recursos porque es de su jugador y no lo ve el resto de la mesa. */
  function oficial(x) {
    if (!esObj(x)) return null;
    var o = {}, pag = numeros(x.pag, 90, 999), peso = numeros(x.peso, LIM.moch, 999), mae = (Array.isArray(x.mae) ? x.mae : []).map(function (n) { return txt(n, LIM.nombre); }).filter(Boolean).slice(0, 8);
    [["tam", 30], ["alin", 40], ["idi", 200], ["herr", 200], ["asp", 600], ["his", 2400]].forEach(function (c) { var v = largo(x[c[0]], c[1]); if (v) o[c[0]] = v; });
    if (x.hito === true) o.hito = true;
    if (mae.length) o.mae = mae;
    if (Object.keys(pag).length) o.pag = pag;
    if (Object.keys(peso).length) o.peso = peso;
    return Object.keys(o).length ? o : null;
  }

  /* La tienda que el máster tiene abierta en la escena (tienda.js): viaja con los recursos para que el jugador compre desde el móvil. */
  function propios(x) {
    return (Array.isArray(x) ? x : []).slice(0, 4).map(function (a) { a = esObj(a) ? a : {}; return { n: txt(a.n, LIM.nombre), p: ent(a.p, 0, 1000000, 0), u: txt(a.u, 200) }; }).filter(function (a) { return a.n && a.p > 0; });
  }
  function tipoDe(x) { return esObj(x) && typeof x.k === "string" && /^[a-z]{2,12}$/.test(x.k); }
  /* La tienda abierta y, en «o», las demás de la escena (tienda.js): una por tipo y seis como mucho contando la primera. */
  function tienda(x) {
    if (!tipoDe(x)) return null;
    var o = { k: x.k, t: x.t === "aldea" || x.t === "ciudad" ? x.t : "pueblo", n: txt(x.n, LIM.nombre) }, L = propios(x.x);
    var O = (Array.isArray(x.o) ? x.o : []).filter(tipoDe).filter(function (p, i, T) { return p.k !== x.k && T.findIndex(function (z) { return z.k === p.k; }) === i; }).slice(0, 5)
      .map(function (p) { var X = propios(p.x); return X.length ? { k: p.k, n: txt(p.n, LIM.nombre), x: X } : { k: p.k, n: txt(p.n, LIM.nombre) }; });
    return Object.assign(o, L.length ? { x: L } : null, O.length ? { o: O } : null);
  }

  function limpia(r) {
    if (!esObj(r)) return null;
    var o = {}, ofi = oficial(r.ofi);
    if (ofi) o.ofi = ofi;
    if (esObj(r.px)) o.px = { niv: ent(r.px.niv, 1, 20, 1), px: ent(r.px.px, 0, 1e7, 0), sig: ent(r.px.sig, 0, 1e7, 0) };
    o.cans = ent(r.cans, 0, 6, 0);
    if (Array.isArray(r.pg)) o.pg = [ent(r.pg[0], -999, 9999, 0), ent(r.pg[1], 0, 9999, 0)];
    if (Array.isArray(r.dg)) o.dg = [ent(r.dg[0], 0, 20, 0), ent(r.dg[1], 0, 20, 0), ent(r.dg[2], 4, 12, 8)];
    if (Array.isArray(r.esp)) o.esp = r.esp.slice(0, 9).map(function (x) {
      x = Array.isArray(x) ? x : [];
      var m = ent(x[1], 0, 9, 0);
      return [Math.min(m, ent(x[0], 0, 9, 0)), m];
    });
    o.ras = (Array.isArray(r.ras) ? r.ras : []).slice(0, LIM.ras).map(function (x) {
      x = esObj(x) ? x : {};
      var m = ent(x.max, 0, 99, 0);
      return { n: txt(x.n, LIM.nombre), q: Math.min(m, ent(x.q, 0, 99, 0)), max: m, d: x.d === "c" ? "c" : "l", t: txt(x.t, LIM.uso) };
    }).filter(function (x) { return x.n; });
    o.pas = (Array.isArray(r.pas) ? r.pas : []).map(function (x) { return txt(x, LIM.uso); }).filter(Boolean).slice(0, LIM.pas);
    o.moch = (Array.isArray(r.moch) ? r.moch : []).slice(0, LIM.moch).map(objeto).filter(function (x) { return x.n; });
    // la versión del retrato de cuerpo entero, para que el móvil lo cambie sin esperar a «Publicar cambios»
    if (typeof r.cu === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(r.cu)) o.cu = r.cu;
    // su figura 3D en la mesa: cuál es, cuartos de vuelta, qué eje mira arriba y si el retrato es de cuerpo entero, con el que el arcade la colorea
    if (esObj(r.f3) && typeof r.f3.m === "string" && /^[A-Za-z0-9_-]{4,40}$/.test(r.f3.m)) o.f3 = { m: r.f3.m, g: ent(r.f3.g, 0, 3, 0), e: ent(r.f3.e, 0, 2, 0), c: r.f3.c ? 1 : 0 };
    // y la de la portada propia de la historia, que la cabecera del móvil usa en vez de la genérica
    if (typeof r.po === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(r.po)) o.po = r.po;
    // el objetivo que el jugador tiene siempre a la vista (objetivo.js)
    if (typeof r.ob === "string" && txt(r.ob, 140)) o.ob = txt(r.ob, 140);
    // cómo se presenta y de qué conoce a los demás (lazos.js): solo los suyos
    if (txt(r.pre, 240)) o.pre = txt(r.pre, 240);
    var laz = (Array.isArray(r.laz) ? r.laz : []).slice(0, LIM.pjs).map(function (x) { x = esObj(x) ? x : {}; return { n: txt(x.n, LIM.nombre), t: txt(x.t, 240) }; }).filter(function (x) { return x.n && x.t; });
    if (laz.length) o.laz = laz;
    var td = tienda(r.td);
    if (td) o.td = td;
    return o;
  }

  /* Los de toda la mesa, por nombre del personaje en minúsculas, que es como lo apunta el jugador. */
  function todos(m) {
    var o = {};
    if (!esObj(m)) return o;
    Object.keys(m).slice(0, LIM.pjs).forEach(function (k) {
      var n = txt(k, LIM.nombre).toLowerCase(), r = limpia(m[k]);
      if (n && r) o[n] = r;
    });
    return o;
  }

  /* Gastar uno de un objeto de la mochila: devuelve una copia con uno menos, o null si no se puede. */
  function gasta(rec, nombre) {
    if (!esObj(rec) || !Array.isArray(rec.moch)) return null;
    var k = txt(nombre, LIM.nombre).toLowerCase(), i = -1;
    rec.moch.forEach(function (x, j) { if (i < 0 && x && String(x.n).toLowerCase() === k) i = j; });
    if (i < 0 || rec.moch[i].c == null || rec.moch[i].c < 1) return null;
    var obj = { n: rec.moch[i].n, c: rec.moch[i].c - 1, u: rec.moch[i].u || "" };
    var moch = rec.moch.map(function (x, j) { return j === i ? obj : x; });
    var copia = {};
    Object.keys(rec).forEach(function (key) { copia[key] = rec[key]; });
    copia.moch = moch;
    return { rec: copia, obj: obj };
  }

  function copia(rec, campo, lista) {
    var o = {};
    Object.keys(rec).forEach(function (key) { o[key] = rec[key]; });
    o[campo] = lista;
    return o;
  }

  /* Lanzar un conjuro con un espacio de ese nivel: copia con uno menos, o null si no queda. */
  function lanza(rec, nivel) {
    var n = Math.round(Number(nivel));
    if (!esObj(rec) || !Array.isArray(rec.esp) || !(n >= 1 && n <= rec.esp.length)) return null;
    var e = rec.esp[n - 1];
    if (!Array.isArray(e) || !(e[0] >= 1)) return null;
    var esp = rec.esp.map(function (x, i) { return i === n - 1 ? [x[0] - 1, x[1]] : x; });
    return { rec: copia(rec, "esp", esp), nivel: n, q: e[0] - 1 };
  }

  /* Gastar un uso de un rasgo de clase (Furia, Canalizar divinidad…), por su nombre. */
  function usaRasgo(rec, nombre) {
    if (!esObj(rec) || !Array.isArray(rec.ras)) return null;
    var k = txt(nombre, LIM.nombre).toLowerCase(), i = -1;
    rec.ras.forEach(function (x, j) { if (i < 0 && x && String(x.n).toLowerCase() === k) i = j; });
    if (i < 0 || !(rec.ras[i].q >= 1)) return null;
    var ras = {};
    Object.keys(rec.ras[i]).forEach(function (key) { ras[key] = rec.ras[i][key]; });
    ras.q -= 1;
    return { rec: copia(rec, "ras", rec.ras.map(function (x, j) { return j === i ? ras : x; })), ras: ras };
  }

  /* Una anotación del diario del personaje: «auto» la saca la app del máster de lo narrado, «dm» la escribe el máster
     y «mano», el jugador. */
  function nota(x) {
    x = esObj(x) ? x : {};
    var t = txt(x.x, LIM.nota);
    if (!t) return null;
    var o = { id: ent(x.id, 0, 1e12, 0), pj: txt(x.pj, LIM.nombre), x: t, o: x.o === "auto" || x.o === "dm" ? x.o : "mano", t: ent(x.t, 0, 1e14, 0) };
    if (x.mia) o.mia = true;
    return o;
  }

  /* Las [NOTA: personaje | lo que debe recordar] que el narrador deja al final de su respuesta. «grupo» es para todos. */
  function notasDe(t) {
    var re = /\[NOTA\s*:\s*([^\]|]*)\|([^\]]+)\]/gi, m, L = [];
    t = String(t || "");
    while ((m = re.exec(t)) && L.length < 12) {
      var x = txt(m[2], LIM.nota), pj = txt(m[1], LIM.nombre);
      if (!x) continue;
      if (/^(el |todo el )?grupo$|^todos$/i.test(pj)) pj = "";
      L.push({ pj: pj, x: x });
    }
    return L;
  }

  g.RECURSOS = { LIM: LIM, cansancio: cansancio, cuando: cuando, limpia: limpia, oficial: oficial, todos: todos, gasta: gasta, objeto: objeto, lanza: lanza, usaRasgo: usaRasgo, nota: nota, notasDe: notasDe };
})(typeof window !== "undefined" ? window : globalThis);
