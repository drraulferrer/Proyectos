import { test } from "node:test";
import assert from "node:assert/strict";
import { trapezoedro, caras, numerar, vertices, piezas, valida, rotulo, rejilla, bote, freno, MAX_DADOS } from "../dados-calc.js";

test("el d10 tiene diez caras planas de cuatro vértices, opuestas dos a dos", () => {
  const f = caras(trapezoedro());
  assert.equal(f.length, 10);
  for (const c of f) {
    assert.equal(c.v.length, 4);
    for (const p of c.v) {
      const d = (p[0] - c.c[0]) * c.n[0] + (p[1] - c.c[1]) * c.n[1] + (p[2] - c.c[2]) * c.n[2];
      assert.ok(Math.abs(d) < 1e-9, "vértice fuera del plano de su cara");
    }
    assert.ok(c.n[0] * c.c[0] + c.n[1] * c.c[1] + c.n[2] * c.c[2] > 0, "la normal mira hacia fuera");
    assert.ok(f.some((o) => o.n[0] * c.n[0] + o.n[1] * c.n[1] + o.n[2] * c.n[2] < -0.999), "sin cara opuesta");
  }
});

test("en el d10 el número se lee con la punta del dado arriba", () => {
  for (const c of caras(trapezoedro())) {
    const punta = c.v.find((p) => Math.abs(Math.abs(p[2]) - 1) < 1e-9);
    const haciaPunta = [punta[0] - c.c[0], punta[1] - c.c[1], punta[2] - c.c[2]];
    const l = Math.hypot(...haciaPunta);
    assert.ok((haciaPunta[0] * c.arriba[0] + haciaPunta[1] * c.arriba[1] + haciaPunta[2] * c.arriba[2]) / l > 0.999);
  }
});

test("las caras opuestas suman n+1 y no se repite ningún valor", () => {
  const f = caras(trapezoedro()), v = numerar(f);
  assert.deepEqual([...v].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  f.forEach((c, i) => {
    const j = f.findIndex((o) => o.n[0] * c.n[0] + o.n[1] * c.n[1] + o.n[2] * c.n[2] < -0.999);
    assert.equal(v[i] + v[j], 11);
  });
});

test("un cubo en triángulos da seis caras de cuatro vértices", () => {
  const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], pos = [];
  for (const eje of [0, 1, 2]) for (const s of [-1, 1]) {
    const p = q.map(([a, b]) => { const v = [0, 0, 0]; v[eje] = s; v[(eje + 1) % 3] = a * s; v[(eje + 2) % 3] = b; return v; });
    for (const t of [[0, 1, 2], [0, 2, 3]]) for (const k of t) pos.push(...p[k]);
  }
  const f = caras(pos);
  assert.equal(f.length, 6);
  assert.ok(f.every((c) => c.v.length === 4 && Math.abs(c.fondo - 1) < 1e-9));
  assert.equal(vertices(pos).length, 8);
  for (const c of f) {
    const eje = c.arriba.map((x) => Math.abs(x)).sort((x, y) => y - x);
    assert.ok(eje[0] > 0.999 && eje[1] < 1e-9, "en el cubo el número mira a un lado de la cara, no a una esquina");
  }
});

test("el d100 se parte en decenas y unidades, y 100 es 00 y 0", () => {
  const p = piezas([{ s: 100, v: 100 }, { s: 100, v: 7 }, { s: 100, v: 40 }, { s: 6, v: 3 }]);
  assert.deepEqual(p.map((x) => rotulo(x.s, x.v, x.tipo)), ["00", "0", "00", "7", "40", "0", "3"]);
  assert.equal(rotulo(10, 10, ""), "10");
});

test("solo se aceptan dados conocidos, valores posibles y un máximo de piezas", () => {
  assert.ok(valida([{ s: 20, v: 20 }, { s: 4, v: 1 }]));
  assert.ok(!valida([]));
  assert.ok(!valida([{ s: 7, v: 3 }]));
  assert.ok(!valida([{ s: 6, v: 7 }]));
  assert.ok(!valida([{ s: 6, v: 2.5 }]));
  assert.ok(!valida("2d6"));
  assert.ok(valida(Array.from({ length: MAX_DADOS }, () => ({ s: 6, v: 1 }))));
  assert.ok(!valida(Array.from({ length: MAX_DADOS + 1 }, () => ({ s: 6, v: 1 }))));
  assert.ok(!valida(Array.from({ length: MAX_DADOS / 2 + 1 }, () => ({ s: 100, v: 1 }))));
});

test("la rejilla cabe en pantalla y no solapa dados, en escritorio y en teléfono", () => {
  for (const [w, h] of [[1440, 900], [375, 812], [812, 375]]) for (const n of [1, 2, 5, 12, 20]) {
    const { r, puntos } = rejilla(n, w, h);
    assert.equal(puntos.length, n);
    for (const [x, y] of puntos) assert.ok(Math.abs(x) + r <= w / 2 && Math.abs(y) + r <= h / 2, `fuera: ${n} en ${w}x${h}`);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++)
      assert.ok(Math.hypot(puntos[i][0] - puntos[j][0], puntos[i][1] - puntos[j][1]) >= 2 * r, `solape: ${n} en ${w}x${h}`);
  }
});

test("el bote baja de altura en cada rebote y termina en el suelo", () => {
  const pico = (a, b) => Math.max(...Array.from({ length: 50 }, (_, i) => bote(a + ((b - a) * i) / 50)));
  const p = [pico(0, 0.3), pico(0.3, 0.55), pico(0.55, 0.72), pico(0.72, 0.83)];
  assert.ok(p[0] > p[1] && p[1] > p[2] && p[2] > p[3] && p[3] > 0);
  assert.equal(bote(0.9), 0);
  assert.equal(bote(1), 0);
  assert.equal(freno(0), 0);
  assert.equal(freno(1), 1);
  assert.ok(freno(0.3) > 0.3);
});
