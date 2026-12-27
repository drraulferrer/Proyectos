import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const fijo = h.replace(/<script\b[\s\S]*?<\/script>/g, ""); // solo lo escrito en la página, no lo que pinta el código

test("ningún identificador se repite en la página: el segundo se quedaría sin su botón", () => {
  const ids = [...fijo.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(ids.length > 300, "se han leído los identificadores");
  assert.deepEqual([...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))], []);
});

test("«Crear el PDF» del mapa y «Ordenar con la IA» de la historia tienen cada uno su botón", () => {
  assert.match(fijo, /id="map-pdf-go"[^>]*>Crear el PDF</);
  assert.match(fijo, /id="imp-go"[^>]*>Ordenar con la IA</);
  assert.equal(h.split('$("#map-pdf-go").onclick').length, 2);
  assert.equal(h.split('$("#imp-go").onclick').length, 2);
});
