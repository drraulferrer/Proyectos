import { test } from "node:test";
import assert from "node:assert/strict";
import "../objetivo.js";
import "../recursos.js";

const O = globalThis.OBJETIVO, REC = globalThis.RECURSOS;
const Q = [
  { id: "a", title: "Encontrar al pescador", st: "abierta", giver: "Mirel" },
  { id: "b", title: "Averiguar por qué suena la campana", st: "abierta", main: true, steps: [{ x: "El alcalde miente", done: false }] },
  { id: "c", title: "Escoltar a Calia", st: "hecha" },
];

test("propone la misión principal abierta y, si no la hay, la primera abierta", () => {
  assert.deepEqual(O.propuesta(Q), { q: "b", x: "Averiguar por qué suena la campana" });
  assert.equal(O.propuesta(Q.map((q) => (q.id === "b" ? { ...q, st: "hecha" } : q))).q, "a");
  assert.equal(O.propuesta(Q, { b: true }).q, "a");
  assert.equal(O.propuesta(Q, { a: true, b: true }), null);
  assert.equal(O.propuesta(null), null);
});

test("los jugadores no ven ningún objetivo hasta que el máster lo pone", () => {
  assert.equal(O.visible(Q, {}, undefined), "");
  assert.equal(O.visible(Q, {}, { q: "b", x: "  " }), "");
});

test("se ve lo que ha puesto el máster mientras su misión siga abierta y a la vista", () => {
  assert.equal(O.visible(Q, {}, { q: "a", x: "  Bajad al muelle antes de la marea " }), "Bajad al muelle antes de la marea");
  assert.equal(O.visible(Q, { a: true }, { q: "a", x: "Bajad" }), "");
  assert.equal(O.visible(Q, {}, { q: "c", x: "Vieja" }), "");
  assert.equal(O.visible(Q, {}, { q: "borrada", x: "Vieja" }), "");
});

test("sin misiones también se puede escribir un objetivo suelto", () => {
  assert.equal(O.visible([], {}, { q: "", x: "Salid de la cripta" }), "Salid de la cripta");
});

test("los recursos del móvil llevan el objetivo limpio y corto", () => {
  assert.equal(REC.limpia({ ob: "Bajad al muelle" }).ob, "Bajad al muelle");
  assert.equal(REC.limpia({ ob: "x".repeat(400) }).ob.length, 140);
  assert.equal(REC.limpia({ ob: "" }).ob, undefined);
  assert.equal(REC.limpia({ ob: { t: "x" } }).ob, undefined);
});
