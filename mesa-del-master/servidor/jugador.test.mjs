/* El móvil del jugador (jugador.js): barra con sus PG, por dónde se abre la mesa, lista del grupo y encuadre del mapa. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../jugador.js";

const J = globalThis.JUGADOR;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = (desde, n) => { const i = html.indexOf(desde); assert.ok(i >= 0, desde); return html.slice(i, i + n); };

test("los PG salen del combate, si no de lo publicado, y si no solo se sabe el máximo", () => {
  assert.deepEqual(J.vitales({ n: "Brenna", pc: { hp: 5, max: 27 }, pg: [19, 27], max: 27 }), { n: "Brenna", hp: 5, max: 27, pc: 19, baja: true });
  assert.deepEqual(J.vitales({ n: "Brenna", pg: [19, 27], max: 27 }), { n: "Brenna", hp: 19, max: 27, pc: 70, baja: false });
  assert.deepEqual(J.vitales({ n: "Brenna", max: 27 }), { n: "Brenna", hp: null, max: 27, pc: 0, baja: false });
  assert.equal(J.vitales({ n: "", pg: [1, 2] }), null);
});
test("los PG negativos o por encima del máximo no se salen de la barra", () => {
  assert.equal(J.vitales({ n: "A", pg: [-4, 20] }).pc, 0);
  assert.equal(J.vitales({ n: "A", pg: [30, 20] }).pc, 100);
  assert.equal(J.vitales({ n: "A", pg: [0, 0], max: 0 }).hp, null);
});

test("la mesa se abre por el tablero en pleno combate o el día de la sesión, y si no por «La mesa»", () => {
  assert.equal(J.inicio({ tablero: true, combate: true, fecha: "", hoy: "2027-01-09" }), "tablero");
  assert.equal(J.inicio({ tablero: true, fecha: "2027-01-09", hoy: "2027-01-09" }), "tablero");
  assert.equal(J.inicio({ tablero: true, fecha: "2027-01-09", hoy: "2027-01-02" }), "mesa");
  assert.equal(J.inicio({ tablero: true, fecha: "", hoy: "" }), "mesa");
  assert.equal(J.inicio({ tablero: false, combate: true, fecha: "2027-01-09", hoy: "2027-01-09" }), "mesa");
});
test("si falta contestar si vienes, se abre por «La mesa» salvo en combate", () => {
  assert.equal(J.inicio({ tablero: true, fecha: "2027-01-09", hoy: "2027-01-09", falta: true }), "mesa");
  assert.equal(J.inicio({ tablero: true, combate: true, falta: true }), "tablero");
});

test("el grupo es una sola lista: cada jugador con su personaje y después los personajes sin jugador", () => {
  const L = J.grupo([{ id: "1", nombre: "Marta", pj: "brenna" }, { id: "2", nombre: "Luis", pj: "" }], [{ name: "Brenna", info: "Enana, Clérigo, nivel 3" }, { name: "Sira", info: "Elfa" }, null]);
  assert.deepEqual(L.map((x) => [x.j && x.j.nombre, x.pj, x.info]), [["Marta", "brenna", "Enana, Clérigo, nivel 3"], ["Luis", "", ""], [null, "Sira", "Elfa"]]);
  assert.deepEqual(J.grupo(null, null), []);
});

test("en una pantalla estrecha el mapa se acerca hasta que la casilla se puede tocar y se centra en tu figura", () => {
  const st = { w: 1400, h: 980, c: 70 }, e = J.encuadre(st, 350, 600, { x: 4, y: 7, s: 1 });
  assert.ok(Math.abs((350 * e.z) / 20 - J.CASILLA) < 0.01, "la casilla mide lo pedido");
  const lado = J.CASILLA;
  assert.equal(e.x, Math.max(0, Math.round(4.5 * lado - 175)));
  assert.equal(e.y, Math.max(0, Math.round(7.5 * lado - 300)));
});
test("si la casilla ya es grande no se acerca, y nunca pasa del máximo del zoom", () => {
  assert.equal(J.encuadre({ w: 700, h: 700, c: 70 }, 900, 700, null).z, 1);
  assert.equal(J.encuadre({ w: 20000, h: 700, c: 10 }, 350, 600, null).z, 4);
  assert.deepEqual(J.encuadre({ w: 1400, h: 980, c: 70 }, 0, 0, null), { z: 1, x: 0, y: 0 });
});

test("la página carga el módulo y pinta la barra, el aviso de turno y las vistas de Personaje", () => {
  assert.match(html, /<script src="jugador\.js\?v=\d+"><\/script>/);
  const b = trozo("function psSiteBuild(", 9000);
  assert.ok(b.includes('id="ps-yo"') && b.includes('id="ps-turno"'), "barra y aviso");
  assert.ok(b.includes('id="ps-aj"'), "ajustes plegados");
  assert.ok(!/<details id="ps-aj"[^]*id="ps-lim"[^]*<\/details>/.test(b.slice(b.indexOf('<details id="ps-aj"'))), "los límites se quedan fuera de los ajustes");
  const s = trozo("function psSite(){", 4500);
  assert.ok(s.includes('classList.toggle("ps-fino"'), "la portada solo sale entera en «La mesa»");
  assert.ok(s.includes("JUGADOR.grupo("), "una sola lista");
  assert.match(html, /PS_PV=\[\["ficha","Ficha"\],\["tirar","Tirar"\],\["sabe","Qué sabe"\],\["moch","Mochila"\]\]/, "la ficha, con su ilustración, va la primera");
  assert.ok(html.includes("v=h?PS.pv||PS_PV[0][0]"), "y es la que se abre al entrar");
});
test("el aviso de turno va dentro de la barra, para no tapar los dados del chat", () => {
  const b = trozo("function psSiteBuild(", 9000);
  assert.ok(b.indexOf('id="ps-turno"') < b.indexOf("</header>"));
  assert.match(html, /#ps\.ps-fino #ps-turno\{position:static/);
});

test("la app del jugador dice si la sesión está en marcha, en pausa o parada", () => {
  const M = globalThis.JUGADOR.marcha;
  assert.equal(M(undefined, 0, "Lía"), null, "un servidor que no lo dice no pinta nada");
  assert.deepEqual([M({ on: false }, 0, "Lía").cl, M({ on: false }, 0, "Lía").t], ["no", "Sesión parada"]);
  assert.deepEqual([M({ on: true }, 5, "Lía").cl, M({ on: true }, 5, "Lía").boton], ["pausa", ""]);
  assert.deepEqual([M({ on: true }, 0, "Lía").t, M({ on: true }, 0, "Lía").boton], ["Sesión en marcha", ""], "si dirige una persona no hay botón");
  assert.equal(M({ on: false, auto: true }, 0, "Lía").boton, "");
});

test("el botón de decisión sigue el modo de la mesa y el turno", () => {
  const M = globalThis.JUGADOR.marcha, j = { on: true, auto: true }, t = { ...j, turnos: true, toca: "Lía", orden: ["Lía", "Beto"] };
  assert.deepEqual([M(j, 0, "").boton, M(j, 0, "").puede], ["Enviar decisión", true]);
  assert.deepEqual([M(t, 0, "lía").boton, M(t, 0, "lía").puede, M(t, 0, "lía").mio, M(t, 0, "lía").t], ["Enviar mi acción", true, true, "Sesión en marcha. Te toca"]);
  assert.deepEqual([M(t, 0, "Beto").puede, M(t, 0, "Beto").t], [false, "Sesión en marcha. Le toca a Lía"]);
  assert.equal(M({ ...j, piensa: true }, 0, "").puede, false);
  assert.match(M({ ...j, tiradas: true }, 0, "").pista, /tirada/);
});
