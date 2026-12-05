import { test } from "node:test";
import assert from "node:assert/strict";
import { leerStl, reducir, empaquetar, desempaquetar, deSopa, MAX_TRIS, MAX_VERTS } from "../figura3d.js";

/* Un tetraedro en .stl binario: 4 triángulos. */
function stlBin(tris) {
  const buf = new ArrayBuffer(84 + tris.length * 50);
  const dv = new DataView(buf);
  dv.setUint32(80, tris.length, true);
  tris.forEach((t, i) => t.forEach((v, k) => dv.setFloat32(84 + i * 50 + 12 + k * 4, v, true)));
  return buf;
}
const A = [0, 0, 0], B = [10, 0, 0], C = [0, 10, 0], D = [0, 0, 20];
const TETRA = [[...A, ...B, ...C], [...A, ...B, ...D], [...B, ...C, ...D], [...A, ...C, ...D]];

/* Una esfera muy teselada, para obligar a reducir. */
function esfera(n) {
  const p = (i, j) => {
    const a = (Math.PI * i) / n, b = (2 * Math.PI * j) / n;
    return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
  };
  const v = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    v.push(...p(i, j), ...p(i + 1, j), ...p(i + 1, j + 1), ...p(i, j), ...p(i + 1, j + 1), ...p(i, j + 1));
  }
  return Float32Array.from(v);
}

test("lee un .stl binario y pone el eje vertical en Y", () => {
  const s = leerStl(stlBin(TETRA));
  assert.equal(s.length, 36);
  let alto = -Infinity;
  for (let i = 1; i < s.length; i += 3) alto = Math.max(alto, s[i]);
  assert.equal(alto, 20);
});

test("lee un .stl de texto", () => {
  const txt = "solid t\n" + TETRA.map((t) => "facet normal 0 0 0\nouter loop\n" + [0, 3, 6].map((k) => `vertex ${t[k]} ${t[k + 1]} ${t[k + 2]}`).join("\n") + "\nendloop\nendfacet").join("\n") + "\nendsolid t";
  const s = leerStl(new TextEncoder().encode(txt).buffer);
  assert.equal(s.length, 36);
});

test("rechaza un archivo que no es .stl", () => {
  assert.throws(() => leerStl(new TextEncoder().encode("hola, esto no es una figura").buffer), /legible/);
  assert.throws(() => leerStl(new ArrayBuffer(10)), /legible/);
});

test("una figura pequeña conserva sus triángulos y funde los vértices repetidos", () => {
  const m = reducir(leerStl(stlBin(TETRA)));
  assert.equal(m.idx.length / 3, 4);
  assert.equal(m.pos.length / 3, 4);
});

test("una figura grande queda dentro de los límites", () => {
  const sopa = esfera(400); // 320.000 triángulos
  const r = deSopa(sopa);
  assert.equal(r.antes, 320000);
  assert.ok(r.tris <= MAX_TRIS && r.tris > 2000, "triángulos: " + r.tris);
  assert.ok(r.verts <= MAX_VERTS);
  assert.ok(r.datos.length <= 900000, "tamaño: " + r.datos.length);
});

test("empaquetar y desempaquetar conserva la forma", () => {
  const m = reducir(leerStl(stlBin(TETRA)));
  const v = desempaquetar(empaquetar(m));
  assert.deepEqual(Array.from(v.idx), Array.from(m.idx));
  const max = [0, 0, 0];
  for (let i = 0; i < v.pos.length; i++) max[i % 3] = Math.max(max[i % 3], v.pos[i]);
  assert.deepEqual(max.map((x) => Math.round(x)), [10, 20, 10]);
});

test("desempaquetar rechaza datos manipulados", () => {
  const ok = empaquetar(reducir(leerStl(stlBin(TETRA))));
  assert.throws(() => desempaquetar("no es base64 !!"), /válida/);
  assert.throws(() => desempaquetar("A".repeat(80)), /válida/);
  assert.throws(() => desempaquetar(ok.slice(0, -8)), /válida/);
  const b = Uint8Array.from(atob(ok), (c) => c.charCodeAt(0));
  b[b.length - 2] = 200; // un índice que apunta fuera de los vértices
  assert.throws(() => desempaquetar(btoa(String.fromCharCode(...b))), /válida/);
  assert.throws(() => desempaquetar(null), /válida/);
});
