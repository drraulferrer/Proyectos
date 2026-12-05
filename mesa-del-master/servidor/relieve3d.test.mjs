import { test } from "node:test";
import assert from "node:assert/strict";
import { alturasDe, muestra, rejillaPara } from "../relieve3d.js";

/* Una mazmorra de juguete: sala clara en el centro y muro oscuro alrededor. */
function mazmorra(nx, ny) {
  const p = new Uint8ClampedArray(nx * ny * 4);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const sala = x > nx * 0.25 && x < nx * 0.75 && y > ny * 0.25 && y < ny * 0.75;
    const v = sala ? 200 : 30;
    p.set([v, v, v, 255], (y * nx + x) * 4);
  }
  return p;
}

test("lo oscuro sube y lo claro queda abajo", () => {
  const a = alturasDe(mazmorra(60, 40), 60, 40, false);
  assert.ok(a && a.d.length === 2400);
  assert.ok(muestra(a, 0.5, 0.5) < 0.1, "suelo: " + muestra(a, 0.5, 0.5));
  assert.ok(muestra(a, 0.05, 0.05) > 0.85, "muro: " + muestra(a, 0.05, 0.05));
  for (const v of a.d) assert.ok(v >= 0 && v <= 1);
});

test("«claro alto» invierte el relieve", () => {
  const a = alturasDe(mazmorra(60, 40), 60, 40, true);
  assert.ok(muestra(a, 0.5, 0.5) > 0.85);
  assert.ok(muestra(a, 0.05, 0.05) < 0.1);
});

test("una imagen lisa no tiene relieve que leer", () => {
  const p = new Uint8ClampedArray(20 * 20 * 4).fill(128);
  assert.equal(alturasDe(p, 20, 20, false), null);
  assert.equal(alturasDe(null, 20, 20, false), null);
  assert.equal(alturasDe(p, 1, 20, false), null);
  assert.equal(muestra(null, 0.5, 0.5), 0);
});

test("la muestra interpola y no se sale de los bordes", () => {
  const a = { nx: 2, ny: 2, d: Float32Array.from([0, 1, 0, 1]) };
  assert.equal(muestra(a, 0.5, 0.5), 0.5);
  assert.equal(muestra(a, -3, 9), 0);
  assert.equal(muestra(a, 7, 0), 1);
});

test("la rejilla se ajusta al tamaño del mapa sin pasar de 320 muestras", () => {
  assert.deepEqual(rejillaPara(30, 20), { nx: 180, ny: 120 });
  const g = rejillaPara(200, 100);
  assert.ok(g.nx <= 320 && g.ny <= 320 && g.nx === 320);
});
