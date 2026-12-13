import { test } from "node:test";
import assert from "node:assert/strict";
import "../cuadricula.js";
import "../saneo.js";

const Q = globalThis.CUADRICULA;
const hex = { cell: 60, w: 600, h: 500, ox: 7, oy: 3, hex: true };
const cua = { cell: 60, w: 600, h: 500, ox: 7, oy: 3 };

test("el centro de cada casilla cae en esa misma casilla, con cuadrados y con hexágonos", () => {
  for (const m of [hex, cua]) for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) {
    const c = Q.centro(m, x, y);
    assert.deepEqual(Q.celda(m, c.x, c.y), { x, y });
  }
});

test("un hexágono tiene seis vecinas y todas están a un paso", () => {
  for (const y of [2, 3]) {
    const v = Q.vecinas(hex, 4, y);
    assert.equal(v.length, 6);
    for (const [a, b] of v) {
      assert.equal(Q.pasos(hex, 4, y, a, b), 1);
      const p = Q.centro(hex, 4, y), q = Q.centro(hex, a, b);
      assert.ok(Math.abs(Math.hypot(p.x - q.x, p.y - q.y) - 60) < 1e-6);
    }
  }
  assert.equal(Q.vecinas(cua, 4, 2).length, 8);
});

test("las distancias son simétricas y con cuadrados no cambian", () => {
  assert.equal(Q.pasos(hex, 0, 0, 0, 4), 4);
  assert.equal(Q.pasos(hex, 0, 0, 5, 0), 5);
  assert.equal(Q.pasos(hex, 1, 2, 6, 5), Q.pasos(hex, 6, 5, 1, 2));
  assert.equal(Q.pasos(cua, 0, 0, 3, 4), 4);
  assert.equal(Q.dist(hex, { x: 0, y: 0, size: 2 }, { x: 2, y: 0 }), 1);
});

test("la línea entre dos hexágonos va de vecina en vecina y es la misma de ida y de vuelta", () => {
  const L = Q.linea(hex, 1, 1, 6, 6);
  assert.deepEqual(L[0], [1, 1]);
  assert.deepEqual(L.at(-1), [6, 6]);
  for (let i = 1; i < L.length; i++) assert.equal(Q.pasos(hex, ...L[i - 1], ...L[i]), 1);
  assert.deepEqual(Q.linea(hex, 6, 6, 1, 1).reverse(), L);
});

test("el radio abarca 1, 7 y 19 hexágonos", () => {
  assert.deepEqual([0, 1, 2].map((r) => Q.enRadio(hex, 5, 4, r).length), [1, 7, 19]);
});

test("filas y alto van y vuelven", () => {
  for (const v of [2, 7, 20]) assert.equal(Q.filas({ ...hex, h: Q.alto(hex, v) }), v);
  assert.equal(Q.filas(cua), 9);
  assert.equal(Q.columnas(hex), 10);
});

test("cambiar de forma deja cada figura donde estaba, sin dos en la misma casilla", () => {
  const m = { ...cua, tokens: [{ id: "a", x: 4, y: 5 }, { id: "b", x: 4, y: 6 }, { id: "c", x: 0, y: 0 }], ter: { "3,3": "w" }, fog: { on: true, r: ["1000000000"] } };
  const n = Q.convertir(m, true);
  assert.equal(n.hex, true);
  assert.equal(m.hex, undefined, "no toca el mapa de partida");
  for (const [i, t] of n.tokens.entries()) {
    const p = Q.centro(cua, m.tokens[i].x, m.tokens[i].y), q = Q.centro(n, t.x, t.y);
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) <= 62, t.id);
  }
  assert.equal(new Set(n.tokens.map((t) => t.x + "," + t.y)).size, 3);
  assert.ok(Object.values(n.ter).includes("w"));
  assert.equal(n.fog.r.length, Q.filas(n));
  assert.equal(n.fog.r[0][0], "1");
  assert.equal(Q.convertir(n, true), n);
});

test("el grosor se limita y un mapa antiguo recibe uno visible", () => {
  assert.equal(Q.grosor({}), 3);
  assert.equal(Q.grosor({ gw: 0 }), 0);
  assert.equal(Q.grosor({ gw: 99 }), 8);
  assert.equal(Q.grosor({ gw: '"><script>' }), 3);
  assert.equal(Q.patron({ ...hex, gw: 0 }, "g"), "");
  assert.match(Q.patron(hex, "g"), /<pattern id="g"/);
});

test("el saneo conserva forma y grosor, y solo como número y sí o no", () => {
  const m = globalThis.SANEO.mapa({ id: "mapa1", cell: 60, w: 600, h: 500, hex: '"><x>', gw: '"><x>' });
  assert.equal(m.hex, false);
  assert.equal(typeof m.gw, "number");
  assert.equal(globalThis.SANEO.mapa({ id: "mapa1", cell: 60, w: 600, h: 500, hex: true, gw: 5 }).gw, 5);
  assert.equal("gw" in globalThis.SANEO.mapa({ id: "mapa1", cell: 60, w: 600, h: 500 }), false);
});

test("la niebla de los bordes sigue a la casilla de al lado: no queda ningún hueco", () => {
  const d = Q.niebla(hex, () => 0);
  const n = (d.oscura.match(/M/g) || []).length;
  assert.equal(n, (Q.columnas(hex) + 2) * (Q.filas(hex) + 2));
  assert.equal(d.tenue, "");
});
