/* El resumen de la historia enseña lo que queda por hacer; lo demás se pliega o va en su página. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../historia-nav.js";

const N = globalThis.HISTNAV;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const linea = (x) => { const i = html.indexOf(x); assert.ok(i > 0, x); return html.slice(i, html.indexOf("\n", i)); };

test("la preparación deja a la vista lo que falta y pliega lo hecho", () => {
  const i = html.indexOf("function prepDraw("), f = html.slice(i, html.indexOf("function resDraw(", i));
  assert.match(f, /<details class="ops prep-ok"/);
  assert.match(f, /ab\?" open":""/, "si estaba abierto, sigue abierto al repintar");
  assert.match(f, /1 paso hecho/);
});

test("el resumen enseña dos avisos y el resto está a un toque", () => {
  assert.match(html, /HN\.faltan\(storyCheck\(s\),2\)/);
});

test("qué une a los personajes va con las presentaciones, y su aviso lleva allí", () => {
  assert.deepEqual(N.BLOQUES.laz, ["sd-union", "lz-box"]);
  assert.match(html, /<div class="card dm" id="sd-union" hidden><h2 id="sd-union-t">/);
  assert.match(linea('if(a==="vinc")'), /sdIr\("laz"\)/);
});

test("el conflicto se queda en el resumen, plegado", () => {
  assert.ok(N.BLOQUES.res.includes("sd-trama"));
  assert.match(html, /<details class="card dm" id="sd-conf" hidden><summary>El conflicto<\/summary>/);
});

test("el prólogo está en «Capítulos», que es donde se añade, y debajo de ellos", () => {
  assert.ok(N.BLOQUES.esc.includes("sd-ori") && !N.BLOQUES.res.includes("sd-ori"));
  assert.ok(html.indexOf('id="sd-ori"') > html.indexOf('id="sd-chaps"'));
});

test("el modo activo y la marca +18 son dos filas más de los datos de la historia", () => {
  for (const id of ["sd-18", "sd-act"]) assert.ok(html.includes(`<div class="res-fila" id="${id}">`), id);
});
