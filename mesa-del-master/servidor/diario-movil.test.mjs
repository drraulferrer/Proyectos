/* El diario de campaña en el móvil del jugador: las pestañas van en una sola fila y el paginador no queda bajo la barra de abajo. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const regla = (sel) => { const i = html.indexOf("\n  " + sel + "{"); assert.ok(i >= 0, "falta la regla " + sel); return html.slice(i, html.indexOf("}", i) + 1); };
const trozo = (desde, hasta) => { const i = html.indexOf(desde); assert.ok(i >= 0, desde); return html.slice(i, html.indexOf(hasta, i + desde.length)); };

test("las pestañas del diario van en una fila que se desliza, no saltan a una segunda", () => {
  const r = regla(".dj-tabs");
  assert.doesNotMatch(r, /flex-wrap:wrap/, "una segunda fila pisa el libro");
  assert.match(r, /overflow-x:auto/);
  assert.doesNotMatch(r, /justify-content:flex-end/, "alineadas al final, las primeras quedan fuera y no se alcanzan al deslizar");
  assert.match(html, /\.dj-tabs button:first-child\{margin-left:auto\}/, "se arriman a la derecha sin perder las primeras");
  assert.match(html, /\.dj-tabs button\{flex:none;/, "ninguna pestaña se encoge ni parte su nombre");
});

test("al cambiar de página, la pestaña marcada queda a la vista sin mover la pantalla", () => {
  const f = trozo("function psBook(", "function psSite(");
  assert.match(f, /djTabVe\(\$\("#ps-dtabs"\)\)/);
  const v = trozo("function djTabVe(", "\n");
  assert.match(v, /scrollLeft=/);
  assert.doesNotMatch(v, /scrollIntoView/, "scrollIntoView puede mover también la página hacia arriba");
});

test("en el móvil el libro cabe en la pantalla y el paginador se queda encima de la barra de abajo", () => {
  const m = trozo("/* diario del jugador en el móvil */", "\n");
  assert.match(m, /@media \(max-width:820px\)/);
  assert.match(m, /#ps-libro \.dj-pg\{height:[^}]*100dvh[^}]*safe-area-inset-bottom/);
  assert.match(m, /#ps-libro \.dj-nav\{position:sticky;bottom:calc\(\d+px \+ env\(safe-area-inset-bottom,0px\)\)/);
  assert.match(m, /#ps-libro \.dj-nav span\{[^}]*min-width:0/, "el contador de páginas no obliga a partir los botones en dos líneas");
  assert.match(m, /#ps-libro \.dj-nav button\{[^}]*white-space:nowrap/);
});
