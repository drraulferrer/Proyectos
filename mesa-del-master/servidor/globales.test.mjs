/* Las variables globales de index.html comparten nombre entre todos sus <script>: si dos se llaman igual, la segunda
   pisa a la primera sin error. Así se rompió «Editar» en Personajes: la ficha de la miniatura declaró otra PF. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("ninguna variable global de la página se declara dos veces", () => {
  const vistas = new Map(), dobles = [];
  html.split("\n").forEach((l, i) => {
    const m = /^var ([A-Za-z_$][\w$]*)=/.exec(l);
    if (!m) return;
    if (vistas.has(m[1])) dobles.push(`${m[1]} (líneas ${vistas.get(m[1])} y ${i + 1})`);
    else vistas.set(m[1], i + 1);
  });
  assert.deepEqual(dobles, []);
});
