import { test } from "node:test";
import assert from "node:assert/strict";
import "../aventura.js";

const A = globalThis.AVENTURA;

test("los capítulos se reparten de izquierda a derecha sin salirse del mapa", () => {
  const P = A.trazado(["a", "b", "c", "d", "e", "f"]);
  assert.equal(P.length, 6);
  P.forEach((p) => { assert.ok(p.x >= 8 && p.x <= 92 && p.y >= 16 && p.y <= 80, JSON.stringify(p)); });
  for (let i = 1; i < P.length; i++) assert.ok(P[i].x > P[i - 1].x);
});

test("el trazado sube y baja, y no cambia al volver a pintarlo", () => {
  const ids = ["a", "b", "c", "d"], P = A.trazado(ids);
  assert.deepEqual(P, A.trazado(ids));
  assert.ok(P.some((p, i) => i && Math.abs(p.y - P[i - 1].y) >= 12));
  assert.deepEqual(A.trazado([]), []);
  assert.deepEqual(A.trazado(["solo"]).map((p) => p.x), [50]);
});

test("con muchos capítulos el mapa se hace más ancho en vez de amontonarlos", () => {
  assert.equal(A.ancho(4), 100);
  assert.ok(A.ancho(14) > 100);
  const P = A.trazado(Array.from({ length: 14 }, (_, i) => "c" + i));
  for (let i = 1; i < P.length; i++) assert.ok(P[i].x - P[i - 1].x >= 5);
});

test("el camino une los puntos con curvas y separa lo recorrido de lo que falta", () => {
  const P = [{ x: 10, y: 50 }, { x: 50, y: 30 }, { x: 90, y: 60 }];
  const c = A.camino(P, 1);
  assert.match(c.hecho, /^M10 50 C/);
  assert.equal((c.hecho.match(/C/g) || []).length, 1);
  assert.equal((c.falta.match(/C/g) || []).length, 1);
  assert.match(c.falta, /^M50 30 C/);
  assert.deepEqual(A.camino(P, -1), { hecho: "", falta: A.camino(P, 0).falta });
});

test("el estado de cada parada: hecho, en curso y pendiente, con el siguiente marcado", () => {
  const E = A.paradas([{ st: "hecho" }, { st: "curso" }, { st: "pend" }, { st: "pend" }]);
  assert.deepEqual(E.map((e) => e.st), ["hecho", "curso", "pend", "pend"]);
  assert.deepEqual(E.map((e) => e.sig), [false, false, true, false]);
  assert.equal(A.actual([{ st: "hecho" }, { st: "curso" }]), 1);
  assert.equal(A.actual([{ st: "hecho" }, { st: "pend" }]), 1);
  assert.equal(A.actual([{ st: "hecho" }]), 0);
  assert.equal(A.actual([]), -1);
});
