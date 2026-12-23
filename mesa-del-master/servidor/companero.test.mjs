import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const lee = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const V = {};
for (const f of ["hoja.js", "companero.js"]) vm.runInNewContext(lee(f), { window: V });
const { COMPANERO: K, HOJA: H } = V;
const plano = (x) => JSON.parse(JSON.stringify(x));
const LVX = [0, 300, 900, 2700];
const html = lee("index.html");
const zyra = { name: "Zyra", info: "Tiefling, Bruja, nivel 2", cu: "z1-123", px: 450, f: { n: "Zyra", niv: 2, ab: { fue: 8, des: 14, con: 13, int: 10, sab: 12, car: 17 } } };

test("encuentra al personaje sin distinguir mayúsculas y solo si está en el grupo", () => {
  assert.equal(K.busca([null, zyra], "zyra").name, "Zyra");
  assert.equal(K.busca([zyra], "Otra"), null);
  assert.equal(K.busca([zyra], ""), null);
  assert.equal(K.busca(null, "Zyra"), null);
});

test("da las seis características con su bonificador, el nivel y la experiencia", () => {
  const d = plano(K.datos(zyra, H, LVX));
  assert.deepEqual(d.car.map((x) => [x.k, x.v, x.m]), [["fue", 8, -1], ["des", 14, 2], ["con", 13, 1], ["int", 10, 0], ["sab", 12, 1], ["car", 17, 3]]);
  assert.equal(d.niv, 2); assert.equal(d.px, 450); assert.equal(d.sig, 900); assert.equal(d.cu, "z1-123");
});

test("con el nivel máximo no hay siguiente; sin experiencia publicada no se inventa", () => {
  assert.equal(K.datos({ ...zyra, f: { ...zyra.f, niv: 4 } }, H, LVX).sig, 0);
  assert.equal(K.datos({ ...zyra, px: undefined }, H, LVX).px, null);
  assert.equal(K.datos({ ...zyra, px: -5 }, H, LVX).px, 0);
});

test("si el máster no ha rellenado las características no salen dieces falsos", () => {
  assert.equal(K.datos({ ...zyra, f: { ...zyra.f, bas: 1 } }, H, LVX).car, null);
  assert.equal(K.datos({ name: "Nim" }, H, LVX).car, null);
});

test("lo que llega de fuera se limpia", () => {
  const d = K.datos({ name: "x".repeat(200), cu: "../../otro", f: { niv: 99, ab: { fue: "<b>" } } }, H, LVX);
  assert.equal(d.n.length, 60); assert.equal(d.cu, ""); assert.equal(d.niv, 20); assert.equal(d.car[0].v, 10);
});

test("la página publica la experiencia y abre la ficha desde la lista", () => {
  assert.match(html, /<script src="companero\.js\?v=\d+"><\/script>/);
  assert.ok(html.includes("o.px=") && html.includes("data-ps-comp") && html.includes('d.id="ps-comp"'));
});

test("de quien no está en el grupo publicado se sabe el nombre y quién lo lleva", () => {
  const J = [null, { id: "a1", nombre: "Marta", pj: "Tello Saltabalcones" }, { id: "b2", nombre: "Luis", pj: "" }];
  assert.deepEqual(plano(K.falta(" tello saltabalcones ", J, "b2")), { n: "tello saltabalcones", lleva: "Marta", mio: false });
  assert.equal(K.falta("Tello Saltabalcones", J, "a1").mio, true);
  assert.deepEqual(plano(K.falta("Nadie", J, "a1")), { n: "Nadie", lleva: "", mio: false });
  assert.equal(K.falta("", J, "a1"), null);
  assert.equal(K.falta("x".repeat(80), "no es una lista", "").n.length, 60);
});

test("en la lista del grupo todo personaje con nombre abre su tarjeta, esté o no publicado", () => {
  const f = /function psCompB\(n,t\)\{([^\n]*)\}\n/.exec(html)[1];
  const psCompB = new Function("psStr", "esc", "n", "t", f);
  const psStr = (v, n) => (typeof v === "string" ? v.slice(0, n) : ""), esc = (x) => String(x).replace(/"/g, "&quot;");
  assert.match(psCompB(psStr, esc, "Tello Saltabalcones", "<b>Tello</b>"), /^<button type="button" class="ps-comp-b" aria-haspopup="dialog" data-ps-comp="Tello Saltabalcones"><b>Tello<\/b><\/button>$/);
  assert.equal(psCompB(psStr, esc, "", "<b>Luis</b>"), "<div><b>Luis</b></div>");
  assert.ok(html.includes("COMPANERO.falta(") && /todavía no ha añadido '\+\(F\.mio\?"tu":"su"\)\+' ficha al grupo/.test(html));
});
