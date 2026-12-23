import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import "../conjuros-fx.js";

const F = globalThis.CONJUROSFX;
const ficha = { h1: "tA", h2: "tB", oculta: "" };
const de = (id) => ficha[id] || "";

test("cada conjuro tiene su forma y su color por el nombre", () => {
  assert.deepEqual(F.clase("Bola de fuego"), { f: "area", c: "fuego" });
  assert.deepEqual(F.clase("Rayo de escarcha"), { f: "rayo", c: "frio" });
  assert.deepEqual(F.clase("Relámpago"), { f: "rayo", c: "trueno" });
  assert.deepEqual(F.clase("Curar heridas", "heal"), { f: "cura", c: "vida" });
  assert.deepEqual(F.clase("un conjuro"), { f: "bola", c: "magia" });
  assert.deepEqual(F.clase("Onda atronadora"), { f: "area", c: "trueno" });
});

test("del combate solo salen los conjuros entre fichas que se ven", () => {
  const C = { id: "c1", fx: [
    { s: 1, a: "h1", t: "h2", k: "hit" }, { s: 2, a: "h1", t: "h2", k: "miss", sp: "Descarga de fuego" },
    { s: 3, a: "h1", t: "oculta", k: "dmg", sp: "Bola de fuego" }, { s: 4, a: "h2", t: "h2", k: "heal", sp: "Curar heridas" }] };
  assert.deepEqual(F.deCombate(C, de), { c: "c1", L: [{ i: 2, d: "tA", a: "tB", f: "bola", c: "fuego", no: true }, { i: 4, d: "tB", a: "tB", f: "cura", c: "vida" }] });
  assert.equal(F.deCombate({ id: "c1", fx: [] }, de), null);
  assert.equal(F.deCombate(null, de), null);
  const doce = { id: "c", fx: Array.from({ length: 12 }, (_, i) => ({ s: i + 1, a: "h1", t: "h2", k: "hit", sp: "x" })) };
  assert.equal(F.deCombate(doce, de).L.length, 6);
});

test("lo que llega de fuera se limpia", () => {
  const r = F.limpia({ c: "c1", L: [{ i: 2, d: "a", a: "b", f: "<b>", c: "nada", no: 1 }, { i: "x" }, null] });
  assert.deepEqual(r, { c: "c1", L: [{ i: 2, d: "a", a: "b", f: "bola", c: "magia" }] });
  assert.equal(F.limpia("x"), null);
});

test("cada efecto se ve una vez y al abrir la vista no se repiten los de antes", () => {
  const e = (i) => ({ i, d: "a", a: "b", f: "bola", c: "magia" });
  let r = F.nuevos({ c: "c1", L: [e(1), e(2)] }, null);
  assert.deepEqual([r.L.length, r.v], [0, { c: "c1", i: 2 }]);
  r = F.nuevos({ c: "c1", L: [e(2), e(3)] }, r.v);
  assert.deepEqual([r.L.map((x) => x.i), r.v], [[3], { c: "c1", i: 3 }]);
  r = F.nuevos(null, r.v);
  assert.deepEqual([r.L, r.v], [[], { c: "c1", i: 3 }]);
  r = F.nuevos({ c: "c2", L: [e(1)] }, r.v);
  assert.deepEqual([r.L.length, r.v], [1, { c: "c2", i: 1 }]);
  assert.deepEqual(F.nuevos({ c: "c1", L: [e(1)] }, F.nuevos(null, null).v).L.length, 1, "abierta antes del primer conjuro");
});

test("la vista 3D y la página los usan y respetan a quien pide menos movimiento", () => {
  const v = fs.readFileSync(new URL("../vista3d.js", import.meta.url), "utf8"), c = fs.readFileSync(new URL("../conjuros3d.js", import.meta.url), "utf8");
  assert.match(v, /conjuros3d\.js\?v=1/);
  assert.match(c, /prefers-reduced-motion/);
  const h = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(h, /<script src="conjuros-fx\.js\?v=1">/);
});
