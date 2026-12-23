import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

/* El menú «Más» de las pantallas estrechas son tres cosas: la hoja, el botón marcado y el velo oscuro (body.more-open).
   Si una se queda atrás, el velo tapa la página y no deja pulsar nada. */
const pagina = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = (a, b) => { const i = pagina.indexOf(a); assert.ok(i >= 0, "falta " + a); return pagina.slice(i, pagina.indexOf(b, i)); };
function clases() { const s = new Set(); return { s, toggle: (c, v) => (v ? s.add(c) : s.delete(c)) }; }
function montar() {
  const hoja = { hidden: true }, boton = { classList: clases() }, body = { classList: clases() };
  const c = { $: (q) => (q === "#more-sheet" ? hoja : null), document: { body, querySelectorAll: () => [boton] } };
  vm.runInNewContext(trozo("function masPon(", "\n") + "\nthis.masPon=masPon;", c);
  return { masPon: c.masPon, estado: () => [!hoja.hidden, boton.classList.s.has("on"), body.classList.s.has("more-open")] };
}

test("hoja, botón y velo se abren y se cierran a la vez", () => {
  const m = montar();
  m.masPon(true); assert.deepEqual(m.estado(), [true, true, true]);
  m.masPon(false); assert.deepEqual(m.estado(), [false, false, false]);
});

test("cambiar de pantalla, ensanchar la ventana y «Más sonidos» cierran el menú entero", () => {
  assert.match(pagina, /addEventListener\("hashchange",function\(\)\{masPon\(false\)\}\)/);
  assert.match(trozo("function place(){", "place();"), /if\(!m\)masPon\(false\)/);
  assert.match(trozo('b.id="amb-mas"', "})();"), /masPon\(false\)/);
});

test("nadie más toca el velo por su cuenta", () => {
  assert.equal(pagina.match(/["']more-open["']/g).length, 1);
});
