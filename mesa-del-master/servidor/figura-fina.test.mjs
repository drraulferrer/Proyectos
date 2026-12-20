import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { soldar, reducirFino, haceFalta } from "../figura-fina.js";
import { reducir, empaquetar, desempaquetar, deSopa, MAX_TRIS, MAX_VERTS } from "../figura3d.js";
import { MeshoptSimplifier } from "../terceros/meshoptimizer/meshopt_simplifier.js";

await MeshoptSimplifier.ready;

/* Esfera de radio 1 con bultos, para que haya detalle que perder. */
const radio = (a, b) => 1 + 0.03 * Math.sin(14 * a) * Math.sin(14 * b);
function bultos(n) {
  const p = (i, j) => {
    const a = (Math.PI * i) / n, b = (2 * Math.PI * (j % n)) / n, r = radio(a, b);
    return [r * Math.sin(a) * Math.cos(b), r * Math.cos(a), r * Math.sin(a) * Math.sin(b)];
  };
  const v = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) v.push(...p(i, j), ...p(i + 1, j), ...p(i + 1, j + 1), ...p(i, j), ...p(i + 1, j + 1), ...p(i, j + 1));
  return Float32Array.from(v);
}
/* Cuánto se aparta de la forma original el centro de cada triángulo. */
function desvio(m) {
  let s = 0;
  for (let t = 0; t < m.idx.length; t += 3) {
    const c = [0, 1, 2].map((k) => (m.pos[m.idx[t] * 3 + k] + m.pos[m.idx[t + 1] * 3 + k] + m.pos[m.idx[t + 2] * 3 + k]) / 3);
    const r = Math.hypot(...c), a = Math.acos(c[1] / r), b = Math.atan2(c[2], c[0]);
    s += Math.abs(r - radio(a, b));
  }
  return s / (m.idx.length / 3);
}
const GRANDE = bultos(400); // 320.000 triángulos

test("soldar junta los vértices iguales, también el cero negativo, y quita los triángulos sin área", () => {
  const m = soldar(Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0, -0, 0, 0, 0, 1, 0, 0, 0, 1, 5, 5, 5, 5, 5, 5, 1, 0, 0]));
  assert.deepEqual([...m.idx], [0, 1, 2, 0, 2, 3]);
  assert.deepEqual([...m.pos].slice(0, 12), [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]);
});

test("solo hace falta la reducción fina cuando la figura no cabe entera", () => {
  assert.equal(haceFalta(new Float32Array(MAX_TRIS * 9)), false);
  assert.equal(haceFalta(new Float32Array((MAX_TRIS + 1) * 9)), true);
});

test("la reducción fina cabe en los límites y se parece más al original", () => {
  const m = reducirFino(GRANDE, MeshoptSimplifier);
  assert.ok(m.idx.length / 3 <= MAX_TRIS && m.idx.length / 3 > MAX_TRIS * 0.8, "triángulos: " + m.idx.length / 3);
  assert.ok(m.pos.length / 3 <= MAX_VERTS);
  assert.ok(m.idx instanceof Uint16Array && m.pos instanceof Float32Array);
  assert.ok(desvio(m) < desvio(reducir(GRANDE)) / 2);
  const v = desempaquetar(empaquetar(m));
  assert.equal(v.idx.length, m.idx.length);
});

test("si no llega al límite o falla devuelve null, y la figura se reduce como siempre", () => {
  const terco = { ...MeshoptSimplifier, simplify: (i) => [i, 0] };
  const roto = { ...MeshoptSimplifier, simplify: () => { throw new Error("sin memoria"); } };
  assert.equal(reducirFino(GRANDE, terco), null);
  assert.equal(reducirFino(GRANDE, roto), null);
  assert.equal(reducirFino(GRANDE, null), null);
  const r = deSopa(GRANDE, null);
  assert.equal(r.antes, 320000);
  assert.ok(r.tris <= MAX_TRIS);
});

test("deSopa guarda la malla fina si se le da", () => {
  const m = reducirFino(GRANDE, MeshoptSimplifier);
  const r = deSopa(GRANDE, m);
  assert.equal(r.tris, m.idx.length / 3);
  assert.equal(r.antes, 320000);
  assert.ok(r.datos.length <= 900000);
});

test("la librería lleva su licencia y solo se carga al importar", () => {
  assert.match(readFileSync(new URL("../terceros/meshoptimizer/LICENSE.md", import.meta.url), "utf8"), /MIT License/);
  const v = readFileSync(new URL("../vista3d.js", import.meta.url), "utf8");
  assert.ok(v.includes('import("./terceros/meshoptimizer/meshopt_simplifier.js'));
  assert.ok(!/^import .*meshopt/m.test(v));
});
