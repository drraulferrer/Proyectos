/* index.html reúne todo su código en un mismo ámbito: un «var» repetido no da error, pisa el módulo anterior en silencio. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("ningún nombre corto apunta a dos módulos distintos", () => {
  const de = new Map(), choques = [];
  for (const l of html.split("\n")) {
    if (!/^var /.test(l)) continue;
    for (const m of l.matchAll(/(?:^var |,)([A-Za-z_$][\w$]*)=(?:[\w$]+&&)?window\.([A-Z]\w*)/g)) {
      if (de.has(m[1]) && de.get(m[1]) !== m[2]) choques.push(m[1] + ": " + de.get(m[1]) + " y " + m[2]);
      else de.set(m[1], m[2]);
    }
  }
  assert.ok(de.size > 20, "ya no se reconocen las declaraciones de los módulos");
  assert.deepEqual(choques, []);
});

test("PG sigue siendo la progresión de los personajes, que calcula su ficha", () => {
  assert.match(html, /PG=window\.PROGRESION\|\|null/);
  assert.match(html, /function sheetCalc\(p\)\{[^\n]*PG\.extraIniciativa\(/);
});
