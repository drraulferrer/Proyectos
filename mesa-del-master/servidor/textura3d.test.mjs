/* La imagen del mapa en la vista 3D se descomprime fuera del hilo de la página, sale derecha y se suelta al dejar de usarla. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const v = readFileSync(new URL("../vista3d.js", import.meta.url), "utf8");
const ini = v.indexOf("async function descomprimir("), fin = v.indexOf("function soltar(o)");

function monta(crear) {
  assert.ok(ini >= 0 && fin > ini, "falta descomprimir");
  class Texture {
    constructor(i) { this.image = i; this.flipY = true; this.o = {}; this.repeat = { set: (x, y) => { this.r = [x, y]; } }; this.offset = { set: (x, y) => { this.d = [x, y]; } }; }
    addEventListener(n, f) { this.o[n] = f; }
    dispose() { this.o.dispose && this.o.dispose(); }
  }
  const pedidas = [];
  const pide = async (u) => { pedidas.push(u); return { blob: async () => "datos" }; };
  const f = new Function("THREE", "createImageBitmap", "fetch", v.slice(ini, fin) + "\nreturn { descomprimir, texturaDe };")({ Texture }, crear, pide);
  return { ...f, pedidas };
}

test("solo se descomprimen aparte las imágenes guardadas; las de otro sitio van como siempre", async () => {
  const a = monta(async () => ({ close() {} }));
  assert.ok(await a.descomprimir("blob:x"));
  assert.equal(await a.descomprimir("https://otro.sitio/mapa.png"), null);
  assert.deepEqual(a.pedidas, ["blob:x"]);
});

test("si no se puede descomprimir, sale null y se usa el camino de siempre", async () => {
  assert.equal(await monta(async () => { throw new Error("mala"); }).descomprimir("blob:x"), null);
  assert.equal(await monta(undefined).descomprimir("blob:x"), null);
});

test("la textura sale derecha y suelta la imagen al dejar de usarse", () => {
  let cerradas = 0;
  const t = monta(async () => null).texturaDe({ close() { cerradas++; } });
  /* v pasa a 1 - v, que es lo que hacía flipY */
  assert.deepEqual([t.flipY, t.r, t.d, t.needsUpdate], [false, [1, -1], [0, 1], true]);
  t.dispose();
  assert.equal(cerradas, 1);
});
