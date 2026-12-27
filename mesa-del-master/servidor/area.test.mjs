import { test } from "node:test";
import assert from "node:assert/strict";
import "../area.js";

const A = globalThis.AREA;
const BOLA = ["Bola de fuego", 3, "save", "8d6", "DES", 1, 99, 1];
const MANOS = ["Manos ardientes", 1, "save", "3d6", "DES", 1, 3, 1];
const RAYO = ["Relámpago", 3, "save", "8d6", "DES", 1, 3, 1];
const BENDICION = ["Bendición", 1, "buff", "", "", 0, 3, 1, { c: "Bendecido" }];
const LLAMA = ["Llama sagrada", 0, "save", "1d8", "DES", 0, 1, 1];
const en = (id, x, y) => ({ id, p: { x, y } });

test("solo se eligen objetivos en los conjuros que alcanzan a varios", () => {
  assert.equal(A.varios(BOLA), true);
  assert.equal(A.varios(BENDICION), true);
  assert.equal(A.varios(LLAMA), false);
  assert.equal(A.varios(null), false);
});

test("una zona no tiene tope de objetivos; Bendición, tres", () => {
  assert.equal(A.tope(MANOS), Infinity);
  assert.equal(A.tope(BENDICION), 3);
});

test("la bola de fuego propone a los que están a 6 m del centro, no a los siguientes de la lista", () => {
  const L = [en("a", 0, 0), en("lejos", 30, 0), en("b", 4.5, 3), en("c", 7.5, 0)];
  assert.deepEqual(A.propone(BOLA, "a", L, { x: -20, y: 0 }), ["a", "b"]);
});

test("el cono sale de quien lanza hacia el objetivo y no alcanza a su espalda", () => {
  const L = [en("a", 3, 0), en("dentro", 4, 1), en("atras", -3, 0), en("lado", 0, 3), en("lejos", 9, 0)];
  assert.deepEqual(A.propone(MANOS, "a", L, { x: 0, y: 0 }), ["a", "dentro"]);
});

test("el relámpago alcanza a los que están en la línea, también detrás del objetivo", () => {
  const L = [en("a", 6, 0), en("detras", 15, 0.5), en("fuera", 9, 3), en("espalda", -3, 0)];
  assert.deepEqual(A.propone(RAYO, "a", L, { x: 0, y: 0 }), ["a", "detras"]);
});

test("sin mapa propone los primeros de la lista hasta el número del conjuro", () => {
  const L = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
  assert.deepEqual(A.propone(MANOS, "c", L, null), ["c", "a", "b"]);
  assert.deepEqual(A.propone(BENDICION, "b", L, { x: 0, y: 0 }), ["b", "a", "c"]);
});

test("en el mapa no entra quien no tiene figura", () => {
  assert.deepEqual(A.propone(BOLA, "a", [en("a", 0, 0), { id: "sin" }], { x: -9, y: 0 }), ["a"]);
  assert.deepEqual(A.propone(BOLA, "nadie", [en("a", 0, 0)], null), []);
});

test("alcanza dice si una figura aliada cae en la zona", () => {
  assert.equal(A.alcanza(BOLA, { x: 3, y: 0 }, { x: 0, y: 0 }, { x: -20, y: 0 }), true);
  assert.equal(A.alcanza(BOLA, { x: 9, y: 0 }, { x: 0, y: 0 }, { x: -20, y: 0 }), false);
  assert.equal(A.alcanza(BENDICION, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }), false);
  assert.equal(A.alcanza(BOLA, null, { x: 0, y: 0 }, null), false);
});

test("marcar y desmarcar devuelve una selección nueva y respeta el tope", () => {
  const s = { a: "tira", b: "tira" };
  assert.deepEqual(A.alterna(s, "a", 3), { b: "tira" });
  assert.deepEqual(A.alterna(s, "c", 3), { a: "tira", b: "tira", c: "tira" });
  assert.deepEqual(A.alterna(s, "c", 2), s);
  assert.deepEqual(s, { a: "tira", b: "tira" });
});

test("la salvación puede tirarla el panel o venir decidida de la mesa", () => {
  assert.equal(A.supera("tira", 15, 14), true);
  assert.equal(A.supera("tira", 13, 14), false);
  assert.equal(A.supera("falla", 30, 14), false);
  assert.equal(A.supera("supera", 1, 14), true);
});

test("el daño es entero, la mitad o nada", () => {
  assert.equal(A.danio(27, false, 1), 27);
  assert.equal(A.danio(27, true, 1), 13);
  assert.equal(A.danio(27, true, 0), 0);
});
