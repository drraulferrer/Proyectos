import { test } from "node:test";
import assert from "node:assert/strict";
import "../figpc.js";

const F = globalThis.FIGPC;
function glb(json) {
  let s = JSON.stringify(json);
  while (s.length % 4) s += " ";
  const j = new TextEncoder().encode(s);
  const b = new ArrayBuffer(20 + j.length), v = new DataView(b);
  v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, b.byteLength, true);
  v.setUint32(12, j.length, true); v.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(b, 20).set(j);
  return b;
}

test("reconoce un .glb por su cabecera y no un .stl", () => {
  assert.equal(F.esGlb(glb({ asset: { version: "2.0" } })), true);
  assert.equal(F.esGlb(new ArrayBuffer(84)), false);
  assert.equal(F.esGlb(new ArrayBuffer(4)), false);
});

test("dice si el .glb trae textura de color", () => {
  const con = glb({ asset: { version: "2.0" }, images: [{ bufferView: 0 }], textures: [{ source: 0 }], materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }] });
  const sin = glb({ asset: { version: "2.0" }, materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1] } }] });
  assert.equal(F.conTextura(con), true);
  assert.equal(F.conTextura(sin), false);
  assert.equal(F.conTextura(new ArrayBuffer(84)), false);
});

test("qué figura enseña la tarjeta de un personaje", () => {
  const models = [{ id: "f1", n: "Lobo", tx: 1 }, { id: "f2", n: "Gris" }];
  assert.equal(F.dePersonaje({ "p:a": { m: "f1" } }, models, "a"), "f1");
  assert.equal(F.dePersonaje({ "p:a": { m: "f2" } }, models, "a"), "");
  assert.equal(F.dePersonaje({}, models, "a"), "");
  assert.equal(F.dePersonaje({ "p:a": { m: "f9" } }, models, "a"), "");
});

test("el fotograma de la vuelta se mide sobre la imagen, también si llega reducida", () => {
  assert.deepEqual(F.fotograma(2700, 3600, 9, 72), { w: 300, h: 450 });
  assert.deepEqual(F.fotograma(1350, 1800, 9, 72), { w: 150, h: 225 });
  assert.deepEqual(F.fotograma(1800, 2400, 9, 72), { w: 200, h: 300 });
  assert.equal(F.fotograma(0, 3600, 9, 72), null);
  assert.equal(F.fotograma(2700, 3600, 0, 72), null);
});

test("las escalas para que la vuelta quepa en la cuenta dejan fotogramas de píxeles enteros", () => {
  const k = F.escalasVuelta(300, 450);
  assert.ok(k.length >= 2);
  k.forEach((x) => { assert.ok(x > 0 && x < 1); assert.ok(Number.isInteger(300 * x) && Number.isInteger(450 * x)); });
  assert.deepEqual(k, [...k].sort((a, b) => b - a));
});

const M = [{ id: "f1", n: "Lobo", tx: 1 }, { id: "f2", n: "Gris" }, { id: "f3", n: "Ogro" }, { id: "f4", n: "Suelta" }];
const G = { "p:a": { m: "f1" }, "p:ido": { m: "f2" }, "n:ogro": { m: "f3" } };
const PJ = [{ id: "a", name: "Lía" }];

test("la figura de un personaje borrado deja de contar; las demás, no", () => {
  assert.deepEqual(F.sobrantes(M, G, PJ), ["f2"]);
  // si también la lleva alguien que sigue, o una criatura, no sobra
  assert.deepEqual(F.sobrantes(M, { ...G, "p:a": { m: "f2" } }, PJ), []);
  assert.deepEqual(F.sobrantes(M, { ...G, "n:ogro": { m: "f2" } }, PJ), []);
  assert.deepEqual(F.sobrantes(M, {}, PJ), [], "una figura importada sin asignar no se toca sola");
});

test("quién usa cada figura guardada", () => {
  assert.deepEqual(F.usos("f1", G, PJ), { pj: ["a"], otros: [], ido: false });
  assert.deepEqual(F.usos("f2", G, PJ), { pj: [], otros: [], ido: true });
  assert.deepEqual(F.usos("f3", G, PJ), { pj: [], otros: ["ogro"], ido: false });
  assert.deepEqual(F.usos("f4", G, PJ), { pj: [], otros: [], ido: false });
});

test("con el cupo lleno se puede rehacer la figura propia, porque la anterior se borra", () => {
  const L = Array.from({ length: F.CUPO }, (_, i) => ({ id: "f" + i, n: "x", tx: 1 })), f = { "p:a": { m: "f0" }, "n:ogro": { m: "f1" } };
  assert.equal(F.lleno(L, f, PJ), true);
  assert.equal(F.lleno(L, f, PJ, "p:a"), false);
  assert.equal(F.lleno(L, f, PJ, "p:nuevo"), true);
  assert.equal(F.lleno(L, { ...f, "p:b": { m: "f0" } }, [...PJ, { id: "b" }], "p:a"), true, "compartida: la anterior no se borraría");
  assert.equal(F.lleno(L, { ...f, "p:ido": { m: "f2" } }, PJ), false, "sobra una");
  assert.equal(F.lleno(L.slice(1), f, PJ), false);
});
