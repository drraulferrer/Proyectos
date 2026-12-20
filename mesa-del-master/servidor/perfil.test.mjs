import { test } from "node:test";
import assert from "node:assert/strict";
import "../perfil.js";

const P = globalThis.PERFIL;

test("la energía reúne lo que se gasta entre descansos y da un porcentaje", () => {
  const e = P.energia({ hp: 18, max: 24, slots: [4, 2, 0], used: [3, 1, 0], rasgos: [{ n: "Furia", left: 1, max: 2, rest: "l" }], dados: 3, dadosUsados: 1 });
  assert.deepEqual(e.filas.map((f) => [f.n, f.left, f.max, f.pct]), [["Puntos de golpe", 18, 24, 75], ["Espacios de conjuro", 2, 6, 33], ["Furia", 1, 2, 50], ["Dados de golpe", 2, 3, 67]]);
  assert.equal(e.pct, 56); // media de 75, 33, 50 y 67
  assert.equal(e.filas[1].det, "nivel 1: 1 de 4; nivel 2: 1 de 2");
});

test("solo cuenta lo que tiene, y los valores fuera de rango no rompen el porcentaje", () => {
  assert.deepEqual(P.energia({ hp: 7, max: 7 }).filas.length, 1);
  assert.equal(P.energia({ hp: 30, max: 20 }).pct, 100);
  assert.equal(P.energia({ hp: -4, max: 20 }).pct, 0);
  assert.equal(P.energia({ hp: 5, max: 0 }), null);
  assert.equal(P.energia({}), null);
  assert.equal(P.energia({ hp: 10, max: 10, slots: [2], used: [5] }).filas[1].left, 0);
});

test("dice qué devuelve un descanso corto y qué pide uno largo", () => {
  const f = P.energia({ hp: 5, max: 10, slots: [2], used: [1], pacto: true, rasgos: [{ n: "Tomar aliento", left: 0, max: 2, rest: "s" }], dados: 2, dadosUsados: 0 }).filas;
  assert.deepEqual(f.map((x) => x.corto), [false, true, true, false]);
});

const LV = [0, 300, 900, 2700];
test("la experiencia va de un nivel al siguiente", () => {
  assert.deepEqual(P.experiencia(2, 450, LV), { px: 450, sig: 900, falta: 450, pct: 25, sube: false });
  assert.deepEqual(P.experiencia(2, 950, LV), { px: 950, sig: 900, falta: 0, pct: 100, sube: true });
  assert.deepEqual(P.experiencia(4, 5000, LV), { px: 5000, sig: null, falta: 0, pct: 100, sube: false });
  assert.equal(P.experiencia(1, undefined, LV).pct, 0);
});

const items = [
  { n: "Llave de hierro", q: "Abre la cripta.", d: "La lleva Lyra al cuello" },
  { n: "Espada de plata", q: "Daña a los no muertos.", d: "En poder de Kael Duerno" },
  { n: "Orbe", q: "", d: "En la torre" },
];
const loot = [{ x: "Poción de curación, la guarda Lyra" }, { x: "50 po" }, { x: "Orbe (raro): brilla" }];

test("los objetos de cada uno salen de quién los tiene en el registro y en el botín", () => {
  assert.deepEqual(P.suyo("Lyra", items, loot).map((o) => o.n), ["Llave de hierro", "Poción de curación, la guarda Lyra"]);
  assert.deepEqual(P.suyo("Kael Duerno", items, loot), [{ n: "Espada de plata", q: "Daña a los no muertos." }]);
  assert.deepEqual(P.suyo("Kael", items, loot).map((o) => o.n), ["Espada de plata"]);
  assert.deepEqual(P.suyo("Ly", items, loot), []);
  assert.deepEqual(P.suyo("", null, null), []);
});

test("el botín del grupo es lo que nadie tiene asignado, lo último primero", () => {
  assert.deepEqual(P.delGrupo(["Lyra", "Kael Duerno"], loot, 5), ["Orbe (raro): brilla", "50 po"]);
  assert.deepEqual(P.delGrupo(["Lyra"], loot, 1), ["Orbe (raro): brilla"]);
  assert.deepEqual(P.delGrupo([], null, 3), []);
});

test("un nombre con símbolos no rompe la búsqueda", () => {
  assert.deepEqual(P.suyo("K'a(el", [{ n: "Daga", d: "la tiene K'a(el" }], []).map((o) => o.n), ["Daga"]);
});
