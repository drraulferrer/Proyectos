import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("el color de los dados va recogido en una línea y se cierra al elegir", () => {
  const i = html.indexOf('<details class="ps-dcol-d">');
  assert.ok(i > 0, "no va en un desplegable");
  const caja = html.slice(i, html.indexOf("</details>", i));
  assert.match(caja, /<summary>.*Color de tus dados/);
  assert.ok(caja.includes("data-ps-dado"), "los colores van dentro");
  assert.ok(!caja.startsWith('<details class="ps-dcol-d" open'));
  assert.match(html, /closest\("\[data-ps-dado\]"\);if\(dc\)\{[^\n]*dc\.closest\("details"\)\.open=false/);
});
