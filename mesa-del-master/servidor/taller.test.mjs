import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../taller.js";

const T = globalThis.TALLER;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("preparar un mapa tiene tres pasos y empieza por la imagen", () => {
  assert.deepEqual(T.PASOS.map((x) => x[1]), ["Imagen y cuadrícula", "Muros y terreno", "Figuras"]);
  for (const raro of ["", null, undefined, "constructor", "niebla"]) assert.equal(T.paso(raro), "base");
  assert.equal(T.paso("terreno"), "terreno");
});

test("solo el paso de muros enseña herramientas, y ninguna es de la partida", () => {
  assert.deepEqual(T.herramientas("base"), []);
  assert.deepEqual(T.herramientas("figuras"), []);
  const L = T.herramientas("terreno");
  assert.deepEqual(L, ["mover", "terd", "terc", "terw", "term", "terp", "terx"]);
  for (const t of L) assert.ok(html.includes(`data-tool="${t}"`), t);
});

test("una herramienta que no se ve no se queda activa", () => {
  assert.equal(T.herramienta("terreno", "terw"), "terw");
  assert.equal(T.herramienta("base", "terw"), "mover");
  assert.equal(T.herramienta("terreno", "circulo"), "mover");
  assert.equal(T.herramienta("figuras", "fogr"), "mover");
});

test("la página carga el módulo y los avisos nombran el paso que existe", () => {
  assert.match(html, /<script src="taller\.js\?v=\d+"><\/script>/);
  assert.ok(!html.includes("«Ajustes de este mapa»"));
});

test("el ajuste fino va plegado; el nombre, la imagen y las casillas, a la vista y en ese orden", () => {
  const cfg = html.slice(html.indexOf('<details id="map-cfg"'), html.indexOf("<!-- MÁSTER IA -->"));
  const fino = cfg.slice(cfg.indexOf('id="map-fino"'), cfg.indexOf("</details>", cfg.indexOf('id="map-fino"')));
  for (const id of ["map-forma", "map-gw", "map-ox", "map-oy"]) assert.ok(fino.includes(`id="${id}"`), id);
  const orden = ["map-name", "map-file", "map-cols", "map-desc", "map-del"].map((id) => cfg.indexOf(`id="${id}"`));
  assert.ok(orden.every((n, i) => n > 0 && (!i || n > orden[i - 1])), String(orden));
});
