/* La página del jugador se repasa entera con cada lectura del chat (5 s). La tarjeta de combate no puede rehacerse si no ha
   cambiado nada: el jugador perdía el objetivo que acababa de elegir y atacaba al primero de la lista. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = (a, b) => { const i = html.indexOf(a); assert.ok(i >= 0, "falta " + a); return html.slice(i, html.indexOf(b, i + a.length)); };

test("el repaso periódico no obliga a rehacer la tarjeta de combate; solo al montar la página", () => {
  assert.ok(!trozo("function psSite(){", "\nfunction ").includes('TB.cbKey=""'));
  assert.ok(trozo("function psSiteBuild(){", "\nfunction ").includes('TB.cbKey=""'));
});

function tarjeta(pj, cb) {
  let escrituras = 0, h = "";
  const PS = { rec: null, srd: null }, sel = { value: "", get options() { return [...h.matchAll(/<option value="([^"]+)"/g)].map((m) => ({ value: m[1] })); } };
  const caja = { get innerHTML() { return h; }, set innerHTML(x) { h = x; escrituras++; sel.value = "e1"; }, querySelectorAll: () => [] }, amb = { hidden: true, querySelector: () => ({ getAttribute: () => "" }) };
  const TB = { st: { cb }, cbKey: "", cbMsg: "", amb: "" }, yo = { pj };
  const TURNO = { mio: (c, p) => (c && p === "Ana" ? { pc: { ac: 14, dmg: "1d8", atk: 5, st: [] }, toca: true, danio: false } : null), danio: (d) => d };
  const f = new Function("$", "TB", "TURNO", "window", "psMine", "psYo", "tbTiempo", "esc", "sgn", "PS", "tbOpciones", trozo("function tbArriba(){", "\nfunction ") + ";return tbArriba")(
    (s) => (s === "#tb-cb" ? caja : s === "#tb-amb" ? amb : s === "#tb-obj" && /tb-obj/.test(h) ? sel : null), TB, TURNO, { TURNO }, () => yo, () => {}, () => {}, String, (n) => "+" + n, PS, () => "");
  return { PS, sel, f, TB, yo, caja, n: () => escrituras };
}
const CB = { r: 1, t: "Ana", obj: [{ i: "e1", n: "Bandido 1", b: "" }, { i: "e2", n: "Bandido 2", b: "" }], pd: null };

test("si no cambia el combate la tarjeta no se toca; si cambia, se rehace", () => {
  const c = tarjeta("Ana", CB);
  c.f(); c.f(); c.f();
  assert.equal(c.n(), 1);
  assert.match(c.caja.innerHTML, /Bandido 2/);
  c.TB.st = { cb: { ...CB, obj: CB.obj.slice(0, 1) } }; c.f();
  assert.equal(c.n(), 2);
  assert.doesNotMatch(c.caja.innerHTML, /Bandido 2/);
});

test("si el máster quita el personaje en pleno combate, el aviso sale aunque el combate no cambie", () => {
  const c = tarjeta("Otro que no está en el combate", CB);
  c.f(); assert.equal(c.caja.innerHTML, "");
  c.yo.pj = ""; c.f();
  assert.match(c.caja.innerHTML, /Pide al máster que te asigne un personaje/);
});

test("al pasar el turno de uno a otro en la misma ronda, la tarjeta dice a quién le toca ahora", () => {
  const c = tarjeta("Ana", CB);
  c.f(); assert.equal(c.n(), 1);
  c.TB.st = { cb: { ...CB, t: "Berta" } }; c.f(); assert.equal(c.n(), 2);
  c.TB.st = { cb: { ...CB, t: "Carlos" } }; c.f(); assert.equal(c.n(), 3);
  c.TB.st = { cb: { ...CB, t: "Carlos", pd: { j: "Ana", o: "e2", c: 1 } } }; c.f(); assert.equal(c.n(), 4);
});

test("si la tarjeta se rehace porque gasta algo o llegan los conjuros, sigue elegido el mismo objetivo", () => {
  const c = tarjeta("Ana", CB);
  c.f(); c.sel.value = "e2";
  c.PS.rec = { esp: [[1, 2]] }; c.f();
  assert.equal(c.n(), 2); assert.equal(c.sel.value, "e2");
  c.TB.st = { cb: { ...CB, obj: CB.obj.slice(0, 1) } }; c.f();
  assert.equal(c.sel.value, "e1", "el que ya no está no se conserva");
});

test("la tarjeta de combate ocupa todo el ancho, también cuando no le toca y tiene poco texto", () => {
  // «Tablero» es una columna que centra: sin ancho propio, el contenedor se encoge al del contenido
  assert.match(html, /#tb-cb\{[^}]*width:100%/);
});
