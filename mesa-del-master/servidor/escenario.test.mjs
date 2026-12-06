import { test } from "node:test";
import assert from "node:assert/strict";
import { nuevo, limpio, celda, alto, techo, pintar, visible, semilla, MAX_LADO, MAX_NIVEL, PASO, SUELOS, PIEZAS } from "../escenario-calc.js";

test("un escenario nuevo nace liso, con el suelo de base y los muros del plano", () => {
  const b = nuevo(4, 3, "g", { "1,0": "w", "2,2": "c", "3,1": "d" });
  assert.deepEqual(b.f, ["gggg", "gggg", "gggg"]);
  assert.deepEqual(b.l, ["0000", "0000", "0000"]);
  assert.deepEqual(b.p, [".w..", "....", "..c."]);
  assert.equal(nuevo(MAX_LADO + 1, 3, "g"), null);
  assert.equal(nuevo(0, 3, "g"), null);
  assert.equal(nuevo(2, 2, "?").f[0], "ss");
});

test("pintar no toca el original y cada herramienta hace lo suyo", () => {
  const a = nuevo(3, 2, "s");
  const b = pintar(a, 1, 0, { t: "suelo", v: "u" });
  assert.equal(a.f[0], "sss");
  assert.equal(b.f[0], "sus");
  assert.equal(pintar(b, 1, 0, { t: "suelo", v: "u" }), b, "repetir el mismo suelo no crea copia");
  let c = pintar(b, 2, 1, { t: "sube" });
  c = pintar(c, 2, 1, { t: "sube" });
  assert.equal(celda(c, 2, 1).l, 2);
  assert.equal(alto(c, 2.7, 1.2), 2 * PASO);
  assert.equal(celda(pintar(c, 2, 1, { t: "baja" }), 2, 1).l, 1);
  assert.equal(pintar(a, 0, 0, { t: "baja" }), a, "no baja de cero");
  let d = pintar(c, 0, 0, { t: "pieza", v: "d" });
  d = pintar(d, 0, 0, { t: "gira" });
  assert.deepEqual(celda(d, 0, 0), { f: "s", l: 0, p: "d", r: 1 });
  assert.equal(celda(pintar(d, 0, 0, { t: "quita" }), 0, 0).p, ".");
  assert.equal(pintar(a, 0, 0, { t: "gira" }), a, "sin pieza no hay nada que girar");
  assert.equal(pintar(a, 9, 9, { t: "sube" }), a, "fuera del mapa no pasa nada");
  assert.equal(pintar(a, 0, 0, { t: "pieza", v: "?" }), a);
});

test("la altura tiene tope y el vacío se lleva la altura y la pieza", () => {
  let b = nuevo(2, 1, "s");
  for (let i = 0; i < MAX_NIVEL + 3; i++) b = pintar(b, 0, 0, { t: "sube" });
  assert.equal(celda(b, 0, 0).l, MAX_NIVEL);
  b = pintar(b, 0, 0, { t: "pieza", v: "t" });
  b = pintar(b, 0, 0, { t: "suelo", v: " " });
  assert.deepEqual(celda(b, 0, 0), { f: " ", l: 0, p: ".", r: 0 });
  assert.equal(pintar(b, 0, 0, { t: "sube" }), b);
  assert.equal(pintar(b, 0, 0, { t: "pieza", v: "w" }), b);
  assert.equal(alto(b, 0, 0), 0);
});

test("limpio recorta, rellena y descarta letras que no existen", () => {
  const sucio = { v: 1, w: 2, h: 2, f: ["s<", "g"], l: ["09", 7], p: ["wZ"], r: ["35"] };
  const b = limpio(sucio, 3, 2);
  assert.deepEqual(b, { v: 1, w: 3, h: 2, f: ["s  ", "g  "], l: ["000", "000"], p: ["w..", "..."], r: ["300", "000"] });
  assert.equal(limpio(null, 3, 2), null);
  assert.equal(limpio(sucio, 300, 2), null);
  assert.deepEqual(limpio(nuevo(5, 4, "g"), 5, 4), nuevo(5, 4, "g"));
});

test("con niebla, lo tapado del todo viaja vacío y lo entrevisto se conserva", () => {
  let b = nuevo(3, 1, "g");
  b = pintar(b, 0, 0, { t: "pieza", v: "t" });
  b = pintar(b, 2, 0, { t: "sube" });
  const v = visible(b, ["012"]);
  assert.deepEqual([v.f[0], v.l[0], v.p[0]], [" gg", "001", "..."]);
  assert.equal(visible(b, null), b);
  assert.equal(visible(b, [""]).f[0], "   ", "sin dato de niebla para una casilla, se tapa");
});

test("el techo sube con el nivel más alto y la semilla es estable y variada", () => {
  let b = nuevo(2, 2, "s");
  const t0 = techo(b);
  b = pintar(pintar(b, 1, 1, { t: "sube" }), 1, 1, { t: "sube" });
  assert.equal(techo(b), t0 + 2 * PASO);
  assert.equal(semilla(3, 7), semilla(3, 7));
  const vistos = new Set();
  for (let x = 0; x < 10; x++) for (let y = 0; y < 10; y++) { const s = semilla(x, y); assert.ok(s >= 0 && s <= 1); vistos.add(Math.round(s * 20)); }
  assert.ok(vistos.size > 10);
  assert.equal(new Set(SUELOS.map((s) => s.id)).size, SUELOS.length);
  assert.equal(new Set(PIEZAS.map((p) => p.id)).size, PIEZAS.length);
});
