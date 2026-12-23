/* La mesa del máster en el móvil: una vista cada vez, barra de abajo y mapa con casillas que se pueden tocar. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../dirigir.js";

const D = globalThis.DIRIGIR;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = (desde, hasta) => { const i = html.indexOf(desde); assert.ok(i >= 0, desde); return html.slice(i, html.indexOf(hasta, i + desde.length)); };

test("en el móvil se marca la vista que ocupa la pantalla; en ancho, la del panel", () => {
  assert.equal(D.vista("mapa", "lado", true), "mapa");
  assert.equal(D.vista("panel", "lado", true), "lado");
  assert.equal(D.vista("mapa", "lado", false), "lado");
});

test("el mapa se acerca hasta que la casilla se puede tocar y se centra en las figuras", () => {
  const m = { w: 2100, h: 1400, cell: 70, ox: 0, oy: 0 }, e = D.encuadre(m, 350, 500, [{ x: 14, y: 9, size: 1 }, { x: 16, y: 11, size: 1 }]);
  assert.ok(Math.abs(e.z * 70 - D.CASILLA) < 0.01);
  assert.ok(Math.abs(e.x + 15.5 * D.CASILLA - 175) < 0.5, "el centro del grupo cae en el centro del ancho");
  assert.ok(Math.abs(e.y + 10.5 * D.CASILLA - 250) < 80);
});
test("no enseña hueco fuera del mapa: en el borde se para, y si sobra sitio se centra", () => {
  const m = { w: 2100, h: 700, cell: 70 }, e = D.encuadre(m, 350, 500, [{ x: 0, y: 0 }]);
  assert.equal(e.x, 0);
  assert.equal(Math.round(e.y), Math.round((500 - 700 * e.z) / 2));
});
test("un mapa de casillas ya grandes se ve entero, sin figuras se centra y sin hueco no se calcula", () => {
  const g = D.encuadre({ w: 350, h: 350, cell: 70 }, 350, 500, []);
  assert.equal(g.z, 1);
  const s = D.encuadre({ w: 2100, h: 2100, cell: 70 }, 350, 500, []);
  assert.ok(Math.abs(s.x + (2100 * s.z) / 2 - 175) < 0.5);
  assert.equal(D.encuadre({ w: 10, h: 10, cell: 1 }, 0, 0, []), null);
});

test("la barra de abajo lleva las cuatro vistas y «Más»; el sonido, terminar y preparar están en «Más»", () => {
  const t = trozo("var MESA_TABS=", "function mesaVePanel()");
  ["mapa", "ia", "combate", "lado", "son"].forEach((k) => assert.ok(t.includes(`["${k}"`), k));
  assert.match(t, /more-btn/);
  const mas = trozo('id="mesa-mas"', "</div>");
  ["#historia", 'data-mesa="end"', "data-rec-open"].forEach((x) => assert.ok(mas.includes(x), x));
});
test("cambiar de escena, pedir el panel y abrir el sonido llevan al panel", () => {
  assert.match(trozo("function sceneGo(", "document.addEventListener"), /mesaMov="panel"/);
  assert.match(trozo("function mesaVePanel()", "function pinta("), /mesaMov="panel"/);
  assert.match(html, /mesaLeft="son";mesaMov="panel"/);
});
test("los botones acortados conservan su nombre completo", () => {
  assert.match(html, /data-ho-open aria-label="Enseñar a los jugadores">Enseñar<span class="mb-l"> a los jugadores<\/span>/);
  assert.match(html, /data-pt-open aria-label="Pedir una tirada"><span class="mb-l">Pedir una <\/span>/);
});
test("empezar una historia sin Sesión 0 desde la mesa la abre y no devuelve a la mesa hasta terminarla", () => {
  const t = trozo('var k=b.dataset.mesa;if(!s)return;', "document.addEventListener(\"change\"");
  assert.match(t, /if\(k==="zero"\|\|k==="start"&&!s\.zeroDone&&!started\(s\)\)\{[^}]*return\}/);
  assert.match(trozo("function openZero(", "\n"), /zeroMesa=location\.hash==="#mesa"/);
  assert.match(trozo('$("#z-start").onclick', "\n"), /if\(deMesa\)location\.hash="mesa"/);
});
test("los avisos que llevan a la narración abren esa vista", () => {
  assert.match(trozo('else if(k==="rolls")', "\n"), /mesaIr\("ia"\)/);
  assert.match(trozo('else if(k==="act")', "\n"), /mesaIr\("ia"\)/);
});
