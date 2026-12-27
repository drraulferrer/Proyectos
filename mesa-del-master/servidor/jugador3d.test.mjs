/* Lo que la vista 3D hace para el jugador (jugador3d.js): abrirse cerca de su figura y señalarla con la peana dorada. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { enfoque, colorPeana, CASILLA_PX } from "../jugador3d.js";
import { lejania } from "../escenario-calc.js";

const VER = 45, muelle = { w: 24 * 70, h: 17 * 70, c: 70, ox: 0, oy: 0 };
/* lado en píxeles de una casilla en el centro de la vista */
const lado = (e, alto) => alto / (2 * Math.hypot(0.7, 0.75) * e.d * Math.tan((VER / 2) * Math.PI / 180));

test("en el móvil la cámara se acerca hasta que la casilla se puede tocar", () => {
  const e = enfoque(muelle, 320, 488, { x: 9, y: 7, s: 1 });
  assert.ok(Math.abs(lado(e, 488) - CASILLA_PX) < 0.01);
  assert.ok(e.d < lejania(24, 320 / 488) / 2, "antes se abría a más del doble de distancia");
  assert.ok(Math.abs(e.x - 9.5) <= 1 && Math.abs(e.z - 8.5) <= 1, "la figura queda cerca del centro");
});

test("en una pantalla donde el mapa ya cabe grande no se recorta", () => {
  const e = enfoque(muelle, 1840, 1100, { x: 0, y: 0, s: 1 });
  assert.deepEqual(e, { x: 12, z: 8.5, d: 24 });
});

test("sin figura propia, o sin hueco medido, sale el mapa entero", () => {
  const todo = { x: 12, z: 8.5, d: lejania(24, 320 / 488) };
  assert.deepEqual(enfoque(muelle, 320, 488, null), todo);
  assert.deepEqual(enfoque(muelle, 0, 0, { x: 9, y: 7, s: 1 }), { x: 12, z: 8.5, d: lejania(24, 1) });
});

test("junto al borde no se enseña media pantalla vacía", () => {
  const a = enfoque(muelle, 320, 488, { x: 0, y: 0, s: 1 }), b = enfoque(muelle, 320, 488, { x: 23, y: 16, s: 1 });
  assert.ok(a.x > 4 && b.x < 20);
  assert.ok(Math.abs(a.x + b.x - 24) < 1e-9, "los dos lados igual");
});

test("la rejilla desplazada y las figuras grandes cuentan", () => {
  const m = { w: 4200, h: 4200, c: 70, ox: 35, oy: 70 }, e = enfoque(m, 320, 488, { x: 20, y: 20, s: 2 });
  assert.deepEqual([e.x, e.z], [21.5, 22]);
});

test("la peana que se puede mover es dorada, no azul con brillo", () => {
  const AZUL = 0x2f6fb5, oro = colorPeana(AZUL, true, false);
  const [r, g, b] = [oro.color >> 16, (oro.color >> 8) & 255, oro.color & 255];
  assert.ok(r > g && g > b && b < r / 2, "amarillo cálido");
  assert.equal(colorPeana(AZUL, false, false).color, AZUL);
  assert.equal(colorPeana(AZUL, false, false).brillo, 0);
  assert.equal(colorPeana(AZUL, true, true).color, oro.color, "al elegirla sigue siendo la tuya");
  assert.notEqual(colorPeana(AZUL, true, true).brillo, oro.brillo, "y se nota que está elegida");
});

test("la vista 3D del jugador lo usa y la del máster sigue abriendo el mapa entero", () => {
  const v = fs.readFileSync(new URL("../vista3d.js", import.meta.url), "utf8"), h = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(v, /jugador3d\.js\?v=1/);
  assert.match(h.match(/TB\.v3=M\.crear\([^\n]*/)[0], /mia:/);
  assert.doesNotMatch(h.match(/V3\.dm=M\.crear\([^\n]*/)[0], /mia:/);
});
