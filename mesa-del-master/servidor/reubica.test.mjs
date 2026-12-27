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
  assert.ok(N.BLOQUES.laz.includes("lz-box"));
  assert.equal(N.menu("laz"), "res");
  assert.equal(N.TITULO.laz, "Presentaciones y lazos");
  assert.ok(zona("tab-historia").includes('id="lz-box"'));
  assert.ok(!zona("tab-personajes").includes('id="lz-box"'));
  assert.match(html, /data-sdir="laz"/);
});

test("la aventura para imprimir es del máster y cuelga de la historia, no del Diario que leen los jugadores", () => {
  assert.deepEqual(N.BLOQUES.imp, ["arte-card", "lb-card"]);
  assert.equal(N.menu("imp"), "res");
  for (const id of ["arte-card", "lb-card", "lb-list"]) {
    assert.ok(zona("tab-historia").includes(`id="${id}"`), id);
    assert.ok(!zona("tab-diario").includes(`id="${id}"`), id);
  }
  assert.match(html, /<details id="sd-mas"[^\n]*data-sdtab="imp"/);
});

test("el modo activo y la marca +18 van con los datos de la historia, no entre la portada y la preparación", () => {
  for (const id of ["sd-18", "sd-act"]) {
    const i = html.indexOf(`id="${id}">`), linea = html.slice(html.lastIndexOf("\n", i), i);
    assert.match(linea, /\$\("#sd-res"\)\)?\.insertAdjacentHTML\("afterend"/, id);
  }
});

test("los personajes salen plegados, con lo que hace falta para distinguirlos, y se abre el que toca", () => {
  const i = html.indexOf("function drawChars()"), f = html.slice(i, html.indexOf('$("#ch-hist").onchange', i));
  const resumen = f.slice(f.indexOf("<summary>"), f.indexOf("</summary>"));
  for (const x of ["pcSub(p)", "acPj(p)", "p.hp", "canLevel(p)", "fiBadge(p,true)"]) assert.ok(resumen.includes(x), x);
  assert.ok(!resumen.includes("<button"), "un botón dentro del resumen abriría también la ficha");
  assert.match(html, /function pcVer\(id\)[^\n]*\n?[^\n]*f\.open=true/);
});

test("ninguna tarjeta de Personajes se queda sin página: saldría también en Descansos y en Repartir", () => {
  const T = [...zona("tab-personajes").matchAll(/<(?:div|details) class="card[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(T.includes("fg-box") && T.includes("rest-box"));
  for (const id of T) assert.equal(X.donde(id)?.seccion, "personajes", id);
});

test("cómo jugar el primer turno va con lo que sabe hacer, no con la ficha", () => {
  assert.match(html, /if\(v==="sabe"\)o\+=psPrimero\(h,hh\)\+\(psQueda\(\)\+psSabe\(h\)\|\|/);
  assert.equal(html.split("psPrimero(h,hh)").length, 3, "la función y un solo uso");
});

test("un aviso con un título largo no ensancha la página en el móvil", () => {
  assert.match(html, /#sd-falta button\{white-space:normal;overflow-wrap:anywhere;max-width:100%/);
});

test("en el móvil las etiquetas de la ficha plegada van debajo, para que se lean la especie, la clase y el nivel", () => {
  assert.match(html, /@media\(max-width:640px\)\{\.pc-f>summary\{flex-wrap:wrap\}\.pc-f>summary>\.chips\{order:1;flex:1 0 100%;max-width:none/);
});
