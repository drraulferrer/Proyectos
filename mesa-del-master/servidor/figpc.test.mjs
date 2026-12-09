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
