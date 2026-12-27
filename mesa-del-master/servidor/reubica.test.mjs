/* Cada función nueva, en el sitio donde se usa: lo de una historia, dentro de la historia; lo de la partida, una sola vez. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../historia-nav.js";
import "../secciones.js";

const N = globalThis.HISTNAV, X = globalThis.SECCIONES;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const zona = (id) => { const i = html.indexOf(`<section class="tab" id="${id}"`); return html.slice(i, html.indexOf("</section>", i)); };

test("las presentaciones y los lazos se escriben dentro de su historia", () => {
  assert.deepEqual(N.BLOQUES.laz, ["lz-box"]);
  assert.equal(N.menu("laz"), "res");
  assert.equal(N.TITULO.laz, "Presentaciones y lazos");
  assert.ok(zona("tab-historia").includes('id="lz-box"'));
  assert.ok(!zona("tab-personajes").includes('id="lz-box"'));
  assert.match(html, /data-sdir="laz"/);
});
