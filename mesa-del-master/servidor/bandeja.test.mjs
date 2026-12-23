import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../jugador.js";
import { tirar } from "../functions/api/[[ruta]].js";

const J = globalThis.JUGADOR;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const llena = (L) => L.reduce((T, s) => J.meter(T, s), []);
/* peso de un selector: [ids, clases y atributos, etiquetas]; :not() y :is() pesan lo que su argumento más pesado */
const peso = (sel) => {
  const s = sel.replace(/:not\(([^)]*)\)/g, (_, a) => a.split(",")[0]);
  return [(s.match(/#[\w-]+/g) || []).length, (s.match(/\.[\w-]+|\[[^\]]+\]/g) || []).length, (s.match(/(^|[\s>])[a-z]+/g) || []).length];
};
const gana = (a, b) => { const i = a.findIndex((x, k) => x !== b[k]); return i >= 0 && a[i] > b[i]; };

test("los dados se eligen de uno en uno y se quitan igual, sin tocar la selección anterior", () => {
  const una = J.meter([], 6), dos = J.meter(una, 6);
  assert.deepEqual([una, dos], [[6], [6, 6]]);
  assert.deepEqual(J.sacar([6, 20, 6], 6), [6, 20]);
  assert.deepEqual(J.sacar([6], 8), [6]);
});

test("solo entran dados que existen y como mucho veinte", () => {
  assert.deepEqual(J.meter([], 7), []);
  assert.deepEqual(J.meter([], "6"), []);
  const T = llena(Array(25).fill(6));
  assert.equal(T.length, J.TOPE);
  assert.equal(J.TOPE, 20);
});

test("la fórmula junta los dados iguales, de menor a mayor", () => {
  assert.deepEqual(J.partes([20, 6, 6]), [{ n: 2, s: 6 }, { n: 1, s: 20 }]);
  assert.equal(J.formula([20, 6, 6]), "2d6+1d20");
  assert.equal(J.formula([]), "");
});

test("el servidor entiende cualquier selección, también la más larga", () => {
  const T = llena(J.DADOS.flatMap((s) => [s, s]).concat(Array(6).fill(100)));
  assert.equal(T.length, 20);
  assert.match(tirar(J.formula(T)), /^🎲 2d4\+2d6\+2d8\+2d10\+2d12\+2d20\+8d100: /);
});

test("en la app del jugador tocar un dado lo elige y solo tira el botón «Tirar»", () => {
  assert.ok(!html.includes("data-ps-die"), "los dados sueltos ya no tiran al tocarlos");
  assert.match(html, /\(o\.dm\?'<div class="ch-dice"/, "el chat del máster se queda como estaba");
  const i = html.indexOf('document.addEventListener("click",function bdToca(e)'), t = html.slice(i, i + 1200);
  assert.ok(i > 0);
  assert.ok(t.includes("JUGADOR.meter(") && t.includes("JUGADOR.sacar("));
  assert.ok(html.includes('data-bd-tira') && html.includes('"/roll "+JUGADOR.formula('));
});

test("la regla que oculta el panel al jugador no pesa más que las que enseñan los dados y las reacciones", () => {
  const oculta = /(body\.ps-on>\*[^{]*)\{display:none!important\}/.exec(html)[1];
  const ven = [...html.matchAll(/(body\.ps-on>[^*{][^{]*)\{display:(?:grid|block)!important\}/g)].map((m) => m[1]);
  for (const id of ["#dfx", "#d3d", "#reac"]) assert.ok(ven.some((v) => v.includes(id)), id + " no se enseña al jugador");
  for (const v of ven) assert.ok(gana(peso(v), peso(oculta)), v + " pierde contra " + oculta);
});
