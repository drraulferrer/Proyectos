/* Pruebas de mochila.js y de data/srd-magicos.json: monedas, equipo habitual y objetos mágicos en la mochila de un personaje. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../tienda.js";
import "../recursos.js";
import "../mochila.js";

const M = globalThis.MOCHILA, T = globalThis.TIENDA, R = globalThis.RECURSOS;
const lee = (f) => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf8"));
const crudo = lee("srd-magicos.json"), cat = T.limpia(lee("srd-equipo.json")), mag = M.limpia(crudo);
const pagina = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const de = (n) => mag.find((o) => o.n === n);
const oro = (c) => ({ n: "Monedas de oro", c, u: "" });

test("el catálogo de objetos mágicos llega entero, sin repetidos y con todos sus datos", () => {
  assert.equal(mag.length, crudo.obj.length);
  assert.equal(new Set(mag.map((o) => o.n)).size, mag.length);
  assert.ok(mag.length > 300);
  mag.forEach((o) => {
    assert.ok(M.TIPOS[o.k], o.n + ": tipo");
    assert.ok(M.RAREZAS[o.r], o.n + ": rareza");
    assert.ok(o.u && !/:$|\u00ad/.test(o.u), o.n + ": resumen");
  });
  assert.match(crudo.fuente, /SRD 5\.2\.1.*CC-BY-4\.0/);
});

test("limpia descarta lo que no tiene la forma esperada", () => {
  assert.deepEqual(M.limpia(null), []);
  assert.deepEqual(M.limpia({ obj: [null, { n: "x" }, { n: "x", k: "constructor", r: 0, u: "a" }, { n: "x", k: "anillo", r: 9, u: "a" }] }), []);
  assert.deepEqual(M.limpia({ obj: [{ n: "<b>Anillo", k: "anillo", r: 1, u: "Brilla.", b: "nada" }] }), [{ n: "bAnillo", k: "anillo", r: 1, u: "Brilla." }]);
});

test("cada objeto con base ofrece armas o armaduras que existen en el equipo", () => {
  mag.filter((o) => o.b).forEach((o) => {
    const B = M.bases(o, cat);
    assert.ok(B.length > 1, o.n);
    B.forEach((b) => assert.ok(T.articulo(cat, b), o.n + ": " + b));
  });
  const arma = M.bases(de("Arma +1"), cat);
  assert.ok(arma.includes("Espada larga") && arma.includes("Arco corto") && !arma.includes("Escudo"));
  assert.ok(!M.bases(de("Lengua de fuego"), cat).includes("Arco largo"), "solo cuerpo a cuerpo");
  assert.ok(!M.bases(de("Armadura de mithral"), cat).includes("Armadura de pieles"));
  assert.ok(M.bases(de("Munición +1"), cat).includes("Flechas"));
  assert.deepEqual(M.bases(de("Capa élfica"), cat), []);
});

test("un objeto mágico con base toma su nombre y sus datos", () => {
  const e = M.magico(de("Arma +1"), "Espada larga", cat, 1);
  assert.equal(e.n, "Espada larga +1");
  assert.equal(e.c, null);
  assert.match(e.u, /1d8 cortante/);
  assert.match(e.u, /\+1 a las tiradas de ataque/);
  assert.equal(M.magico(de("Vengadora sagrada"), "Espada larga", cat, 1).n, "Vengadora sagrada (espada larga)");
  assert.equal(M.magico(de("Arma +1"), "Escudo", cat, 1).n, "Arma +1", "una base que no toca se descarta");
});

test("la sintonización queda apuntada", () => {
  assert.match(M.magico(de("Anillo de protección"), "", cat, 1).u, /^Requiere sintonización\. /);
  assert.match(M.magico(de("Vengadora sagrada"), "Espada larga", cat, 1).u, /Requiere sintonización por parte de un paladín\./);
  assert.doesNotMatch(M.magico(de("Bolsa de contención"), "", cat, 1).u, /sintonización/);
});

test("lo que se gasta se cuenta y lo demás no", () => {
  assert.equal(M.magico(de("Poción de curación (mayor)"), "", cat, 3).c, 3);
  assert.equal(M.magico(de("Pergamino de conjuro (nivel 3)"), "", cat, 1).c, 1);
  assert.equal(M.magico(de("Munición +1"), "Flechas", cat, 5).c, 5);
  assert.equal(M.magico(de("Capa élfica"), "", cat, 1).c, null);
  assert.equal(M.magico(de("Capa élfica"), "", cat, 2).c, 2);
});

test("ningún objeto pierde texto al pasar por recursos.js", () => {
  mag.forEach((o) => [""].concat(M.bases(o, cat)).forEach((b) => {
    const x = M.magico(o, b, cat, 1);
    assert.deepEqual(R.objeto(x), x, x.n);
  }));
});

test("el equipo corriente entra con su lote y sin cobrarlo", () => {
  assert.deepEqual(M.comun(T.articulo(cat, "Flechas"), 2).c, 40);
  assert.equal(M.comun(T.articulo(cat, "Raciones"), 3).c, 3);
  const L = M.mete([oro(5)], M.comun(T.articulo(cat, "Antorcha"), 1), 1);
  assert.deepEqual(L[0], oro(5));
  assert.equal(L[1].n, "Antorcha");
});

test("lo habitual existe en el catálogo", () => {
  assert.ok(M.HABITUAL.length >= 10);
  assert.deepEqual(M.HABITUAL.filter((n) => !T.articulo(cat, n)), []);
});

test("mete suma si ya lo lleva, no cambia la mochila de entrada y respeta el tope", () => {
  const antes = Object.freeze([Object.freeze({ n: "raciones", c: 2, u: "mías" }), Object.freeze({ n: "Capa élfica", c: null, u: "" })]);
  const L = M.mete(antes, { n: "Raciones", c: 3, u: "otra" }, 3);
  assert.deepEqual(L[0], { n: "raciones", c: 5, u: "mías" });
  assert.equal(M.mete(antes, { n: "Capa élfica", c: null, u: "x" }, 1)[1].c, 2);
  assert.equal(M.mete([{ n: "Flechas", c: 9990, u: "" }], { n: "Flechas", c: 20, u: "" }, 20)[0].c, 9999);
  assert.equal(M.mete(undefined, { n: "Red", c: 1, u: "" }, 1).length, 1);
});

test("las monedas se suman y se quitan por su clase", () => {
  let r = M.monedas([], "po", 15);
  assert.deepEqual(r, { ok: true, mochila: [oro(15)] });
  r = M.monedas(r.mochila, "pp", 3);
  assert.deepEqual(T.monedas(r.mochila), { pc: 0, pp: 3, pe: 0, po: 15, ppt: 0 });
  r = M.monedas(r.mochila, "po", -15);
  assert.deepEqual(r.mochila, [{ n: "Monedas de plata", c: 3, u: "" }]);
});

test("si no hay de esa clase pero sí dinero, se cambia; si no llega, se dice", () => {
  const r = M.monedas([oro(1)], "pp", -4);
  assert.equal(r.ok, true);
  assert.equal(T.bolsa(r.mochila), 60);
  assert.deepEqual(M.monedas([oro(1)], "po", -2), { ok: false, por: "falta" });
  assert.deepEqual(M.monedas([oro(9999)], "po", 1), { ok: false, por: "tope" });
  ["", "xx", "constructor"].forEach((k) => assert.equal(M.monedas([], k, 1).ok, false));
  [0, 1.5, NaN, null].forEach((n) => assert.equal(M.monedas([], "po", n).ok, false));
});

test("dinero dice lo que lleva, de mayor a menor, y separa las monedas del resto", () => {
  const m = [{ n: "Red", c: 1, u: "" }, { n: "Monedas de cobre", c: 2, u: "" }, oro(15)];
  assert.equal(M.dinero(m), "15 po y 2 pc");
  assert.equal(M.dinero([]), "");
  assert.deepEqual(m.map(M.esMoneda), [false, true, true]);
});

test("busca por nombre, por arma, por tipo y por rareza", () => {
  const n = (f) => M.busca(mag, f, cat).map((o) => o.n);
  assert.equal(n({ q: "" }).length, mag.length);
  assert.ok(n({ q: "ELFICA" }).includes("Capa élfica"));
  assert.ok(n({ q: "espada larga +1" }).includes("Arma +1"));
  assert.ok(n({ k: "anillo" }).every((x) => /^Anillo/.test(x)));
  assert.ok(n({ r: "4" }).includes("Capa de invisibilidad") && !n({ r: "4" }).includes("Capa élfica"));
  assert.equal(n({ q: "daga de la" })[0], "Daga de la ponzoña", "primero lo que coincide en el nombre");
  assert.deepEqual(n({ q: "zzz" }), []);
});

test("la base que encaja con lo buscado sale elegida", () => {
  assert.equal(M.baseDe(de("Arma +1"), "espada larga", cat), "Espada larga");
  assert.equal(M.baseDe(de("Arma +1"), "arma", cat), "");
  assert.equal(M.baseDe(de("Capa élfica"), "capa", cat), "");
});

test("los objetos de la historia se ofrecen con la misma forma", () => {
  const L = M.deHistoria([{ n: "Llave de Oreval", k: "llave", r: "poco común", sint: true, q: "Abre la cripta." }, { n: "Raro", k: "??", r: "", q: "" }, null, { n: "" }]);
  assert.equal(L.length, 2);
  assert.deepEqual(L[0], { n: "Llave de Oreval", k: "llave", r: 1, s: 1, u: "Abre la cripta." });
  assert.equal(L[1].k, "otro");
  assert.equal(M.magico(L[0], "", cat, 1).u, "Requiere sintonización. Abre la cripta.");
});

test("la página carga el módulo y ofrece dinero, equipo y objetos mágicos en la mochila", () => {
  assert.match(pagina, /<script src="mochila\.js\?v=\d+"><\/script>/);
  assert.match(pagina, /data-moch-din=/);
  assert.match(pagina, /data-mo-abre="equipo"/);
  assert.match(pagina, /data-mo-abre="magia"/);
  assert.match(pagina, /data\/srd-magicos\.json/);
});

test("los identificadores del diálogo no chocan con otros de la página", () => {
  const ids = [...pagina.matchAll(/id="(mch-[a-z]+)"/g)].map((m) => m[1]);
  assert.ok(ids.includes("mch-msg") && ids.includes("mch-l"));
  assert.equal(new Set(ids).size, ids.length);
  assert.doesNotMatch(pagina.slice(pagina.indexOf("/* ---- añadir a la mochila"), pagina.indexOf("/* ---- la tienda (tienda.js)")), /["'#]mo-/);
});
