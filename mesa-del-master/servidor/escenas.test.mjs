import { test } from "node:test";
import assert from "node:assert/strict";
import "../escenas.js";

const E = globalThis.ESCENAS;

const historia = () => ({
  chapters: [
    { id: "c1", title: "La posada del Ciervo", note: "Mara pide ayuda.", foes: "", leer: "" },
    { id: "c2", title: "El pozo del culto", note: "Bajada al pozo.", foes: "Cuatro trasgos y un Lobo huargo vigilan.", leer: "Huele a azufre.", checks: "Atletismo CD 12 para bajar." },
  ],
  npcs: [
    { id: "n1", name: "Mara", role: "Posadera" },
    { id: "n2", name: "Dorn", role: "Acólito", chap: "c2" },
    { id: "n3", name: "Tomás", role: "Herrero" },
    { id: "n4", name: "Ana", role: "Muerta", st: "muerto", chap: "c2" },
  ],
  mons: [["Trasgo"], ["Lobo huargo"], ["Lobo"], ["Dragón rojo"]],
  items: [
    { id: "o1", n: "Llave de hierro", d: "En el pozo del culto" },
    { id: "o2", n: "Amuleto de azufre", d: "" },
    { id: "o3", n: "Espada larga +1", d: "La lleva Dorn" },
  ],
});

test("los PNJ de una escena son los asignados y los que nombra su texto, nunca los muertos", () => {
  const s = historia();
  assert.deepEqual(E.deCapitulo(s.chapters[0], s).pnj, ["n1"]);
  assert.deepEqual(E.deCapitulo(s.chapters[1], s).pnj, ["n2"]);
});

test("las criaturas salen del texto del capítulo, en plural también, y un nombre largo tapa al corto", () => {
  const s = historia();
  assert.deepEqual(E.deCapitulo(s.chapters[1], s).criaturas, ["Trasgo", "Lobo huargo"]);
  assert.deepEqual(E.deCapitulo(s.chapters[0], s).criaturas, []);
});

test("los objetos salen por su nombre en el texto o porque su sitio nombra el capítulo", () => {
  const s = historia();
  assert.deepEqual(E.deCapitulo(s.chapters[1], s).objetos, ["o1"]);
  s.chapters[1].leer = "En el altar brilla un Amuleto de azufre.";
  assert.deepEqual(E.deCapitulo(s.chapters[1], s).objetos, ["o1", "o2"]);
});

test("sin datos no se rompe", () => {
  assert.deepEqual(E.deCapitulo(null, null), { pnj: [], criaturas: [], objetos: [] });
  assert.deepEqual(E.deCapitulo({ id: "x", title: "" }, {}), { pnj: [], criaturas: [], objetos: [] });
});

test("las mayúsculas y las tildes no importan, pero sí los límites de palabra", () => {
  const s = { chapters: [], npcs: [{ id: "a", name: "Ana" }, { id: "b", name: "Tomás" }], mons: [["Orco"]], items: [] };
  const c = { id: "c", title: "x", note: "TOMAS y la anaconda vieron a los orcos." };
  const r = E.deCapitulo(c, s);
  assert.deepEqual(r.pnj, ["b"]);
  assert.deepEqual(r.criaturas, ["Orco"]);
});
