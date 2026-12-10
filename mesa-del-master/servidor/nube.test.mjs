/* Pruebas de nube.js: qué imágenes se guardan en la cuenta del máster y cómo se reconocen. */
import { test } from "node:test";
import assert from "node:assert/strict";
import "../nube.js";

const N = globalThis.NUBE;

test("la clave de una imagen es la del navegador si es segura", () => {
  assert.equal(N.clave("monf-ab12cd34"), "monf-ab12cd34");
  assert.equal(N.clave("x9k2m1p0"), "x9k2m1p0");
  assert.equal(N.clave("amb-x_1"), "amb-x_1");
  for (const k of ["", "../panel", "a b", "a/b", "ñu", "a".repeat(101), null, 12, undefined]) assert.equal(N.clave(k), "");
});

test("el tipo sale de los primeros bytes, no de lo que diga quien sube", () => {
  const b = (...x) => new Uint8Array([...x, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(N.tipo(b(0xff, 0xd8, 0xff, 0xe0)), "image/jpeg");
  assert.equal(N.tipo(b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), "image/png");
  assert.equal(N.tipo(b(0x47, 0x49, 0x46, 0x38, 0x39, 0x61)), "image/gif");
  assert.equal(N.tipo(b(0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50)), "image/webp");
  assert.equal(N.tipo(b(0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x41, 0x56, 0x49, 0x20)), "");
  assert.equal(N.tipo(new TextEncoder().encode("<svg onload=alert(1)>")), "");
  assert.equal(N.tipo(new Uint8Array(0)), "");
  assert.equal(N.tipo(null), "");
});

test("solo cuentan como imagen los blobs de imagen con contenido", () => {
  assert.equal(N.esImagen({ size: 10, type: "image/jpeg" }), true);
  assert.equal(N.esImagen({ size: 0, type: "image/jpeg" }), false);
  assert.equal(N.esImagen({ size: 10, type: "application/json" }), false);
  assert.equal(N.esImagen({ glos: [], mons: [] }), false);
  assert.equal(N.esImagen([1, 2]), false);
  assert.equal(N.esImagen(null), false);
});

test("faltan: las claves válidas de aquí que el servidor no tiene, sin repetir", () => {
  const r = N.faltan(["mon-a", "mon-b", "lists", "mon-a", "../x", "obj-c"], [{ k: "mon-b", n: 3 }, { k: "otra", n: 1 }]);
  assert.deepEqual(r, ["mon-a", "lists", "obj-c"]);
  assert.deepEqual(N.faltan([], []), []);
  assert.deepEqual(N.faltan(["a"], null), ["a"]);
});
