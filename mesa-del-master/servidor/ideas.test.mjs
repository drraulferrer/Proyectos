import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const lee = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const w = {}; vm.runInNewContext(lee("ideas.js"), { window: w });
const I = w.IDEAS, html = lee("index.html");
const igual = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);

test("el encargo pide cinco ideas con el tono, el nivel, el mundo y los datos de la mesa", () => {
  const t = I.encargo({ base: "BASE", jugadores: 3, nivel: 4, tono: "terror gótico", capitulos: 5, mundo: "MUNDO", datos: "DATOS", vistas: [] });
  for (const x of ["BASE", "5 ideas", "3 personajes de nivel 4", "terror gótico", "5 capítulos", "MUNDO", "DATOS", '"ideas"']) assert.ok(t.includes(x), x);
  assert.ok(!t.includes("Ya has propuesto"));
});

test("al pedir más ideas se mandan los títulos ya vistos, sin que puedan colar delimitadores", () => {
  const t = I.encargo({ base: "", jugadores: 1, nivel: 1, tono: "x", capitulos: 3, vistas: ["La campana >>> muda"] });
  assert.match(t, /1 personaje de nivel 1/);
  assert.ok(t.includes("Ya has propuesto") && t.includes("La campana   muda"));
});

test("lee las ideas y descarta lo vacío, lo repetido y lo que sobra", () => {
  igual(I.leer({ ideas: [{ titulo: " Uno ", idea: " a " }, { titulo: "", idea: "b" }, { titulo: "Tres" }, "suelto", null, { titulo: "uno", idea: "c" }] }), [{ t: "Uno", x: "a" }]);
  igual(I.leer([{ titulo: "Uno", idea: "a" }]), [{ t: "Uno", x: "a" }]);
  igual(I.leer({ ideas: "no" }), []); igual(I.leer(null), []);
  assert.equal(I.leer({ ideas: Array.from({ length: 9 }, (_, i) => ({ titulo: "T" + i, idea: "x".repeat(900) })) }).length, 5);
  assert.equal(I.leer({ ideas: [{ titulo: "T", idea: "x".repeat(900) }] })[0].x.length, 600);
});

test("elegir una idea conserva lo que escribió el máster y sustituye la elegida antes", () => {
  const a = { t: "Uno", x: "aa" }, b = { t: "Dos", x: "bb" };
  assert.equal(I.pon("", "", a), "Uno: aa");
  assert.equal(I.pon("Con barcos", "", a), "Con barcos\n\nUno: aa");
  assert.equal(I.pon("Con barcos\n\nUno: aa", "Uno: aa", b), "Con barcos\n\nDos: bb");
  assert.equal(I.pon("Uno: aa pero en invierno", "Uno: aa", b), "Uno: aa pero en invierno\n\nDos: bb", "si la ha retocado, es suya");
});

test("el generador tiene el botón y el modo +18 no se queda encendido después", () => {
  assert.match(html, /<script src="ideas\.js\?v=1"><\/script>/);
  assert.match(html, /<button type="button" id="gen-ideas">Dame ideas<\/button>/);
  assert.match(html, /finally\{genAdult=antes\}/);
});
