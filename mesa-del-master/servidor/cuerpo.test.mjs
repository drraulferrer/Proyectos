import { test } from "node:test";
import assert from "node:assert/strict";
import "../cuerpo.js";

const C = globalThis.CUERPO;

test("el recorte de la cabeza es un cuadrado centrado en la parte alta de una imagen vertical", () => {
  const r = C.recorte(800, 1200);
  assert.equal(r.s, 352);
  assert.equal(r.x, 224);
  assert.equal(r.y, 36);
  assert.ok(r.x + r.s <= 800 && r.y + r.s <= 1200);
});

test("una imagen cuadrada o apaisada se recorta entera por el centro", () => {
  assert.deepEqual(C.recorte(900, 900), { x: 0, y: 0, s: 900 });
  assert.deepEqual(C.recorte(1600, 900), { x: 350, y: 0, s: 900 });
});

test("medidas que no valen dan un recorte vacío", () => {
  assert.deepEqual(C.recorte(0, 100), { x: 0, y: 0, s: 0 });
  assert.deepEqual(C.recorte("a", NaN), { x: 0, y: 0, s: 0 });
});

test("el encargo pide cuerpo entero con la cabeza arriba y describe al personaje", () => {
  const t = C.encargo({ race: "Enana", cls: "Clériga", look: "trenzas rojas, maza" });
  assert.ok(t.startsWith(C.ESTILO));
  assert.ok(/full body/i.test(t) && /head/i.test(t));
  assert.ok(t.endsWith("Enana Clériga, trenzas rojas, maza"));
  assert.ok(C.encargo({}).endsWith("adventurer"));
  assert.ok(C.encargo({ race: "Elfo" }, "a tall elf ranger in a green cloak").endsWith("a tall elf ranger in a green cloak"));
});

test("las características salen con su modificador y marcan la más alta", () => {
  const A = C.caracteristicas({ fue: 15, des: 8, con: 14, int: 10, sab: 17, car: "x" });
  assert.deepEqual(A.map((a) => a.k), ["fue", "des", "con", "int", "sab", "car"]);
  assert.deepEqual(A.map((a) => a.mod), ["+2", "−1", "+2", "+0", "+3", "+0"]);
  assert.deepEqual(A.filter((a) => a.top).map((a) => a.k), ["sab"]);
  assert.equal(A[5].v, 10);
  assert.equal(A[0].pct, 50);
  assert.equal(C.caracteristicas(null).length, 6);
});

test("el encargo de una criatura pide su cuerpo entero, sola y en vertical", () => {
  const t = C.encargoCriatura("Lobo huargo", "lobo enorme de pelaje gris con cicatrices");
  assert.ok(/full body/i.test(t) && /creature/i.test(t) && /2:3/.test(t));
  assert.ok(t.endsWith("Lobo huargo, lobo enorme de pelaje gris con cicatrices"));
  assert.ok(C.encargoCriatura("Ghoul", "", "a gaunt grey ghoul with long claws").endsWith("a gaunt grey ghoul with long claws"));
  assert.ok(C.encargoCriatura("Ghoul").endsWith("Ghoul, a fantasy monster"));
});

test("con imagen de partida el encargo pide el mismo personaje y no inventa otro aspecto", () => {
  const t = C.encargoDesde({ race: "Dracónido", cls: "Pícaro", look: "capa negra" }, true);
  assert.ok(/same character as in the reference image/i.test(t) && /head to boots/i.test(t));
  assert.ok(t.endsWith("capa negra"));
  const r = C.encargoDesde({ look: "" }, false);
  assert.ok(/head and shoulders/i.test(r) && !/head to boots/i.test(r));
});

test("una criatura con imagen de partida sale entera y sin hablar de botas ni de ropa", () => {
  const t = C.encargoDesde({ look: "seis patas" }, true, true);
  assert.ok(/same creature as in the reference image/i.test(t) && /feet or tail/i.test(t));
  assert.ok(!/boots|clothing/i.test(t) && t.endsWith("seis patas"));
  const r = C.encargoDesde({}, false, true);
  assert.ok(/same creature/i.test(r) && /portrait/i.test(r) && !/feet or tail/i.test(r));
  assert.ok(/same character/i.test(C.encargoDesde({}, true)), "los personajes siguen igual");
});
