import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = (desde, hasta) => { const i = html.indexOf(desde); assert.ok(i >= 0, desde); return html.slice(i, html.indexOf(hasta, i + desde.length)); };

test("«Terminar la sesión» sale una sola vez en la barra: la guía calla en el estado normal de la partida", () => {
  const guia = trozo("function coach(){", "function coachAfter()");
  ["Narra la escena", "Turno de los jugadores", "El máster está narrando", "Combate: resolved", "Cuenta la Sesión 0"].forEach((t) => {
    const linea = guia.split("\n").find((l) => l.includes(`t:"${t}`));
    assert.match(linea, /return\{q:1,/, t);
  });
  ["Hay que tirar dados", "Victoria: volved", "Decide quién narra"].forEach((t) => {
    const linea = guia.split("\n").find((l) => l.includes(t));
    assert.doesNotMatch(linea, /q:1/, t);
  });
});

test("las pestañas del panel están junto al panel y no en la barra de arriba", () => {
  const barra = trozo("function mesaHtml(){", "function mesaSide()");
  assert.doesNotMatch(barra, /data-mesa-left/);
  assert.match(html, /id="mesa-tabs"|\.id="mesa-tabs"/);
});

test("todas las herramientas del mapa siguen en la página", () => {
  ["mover", "regla", "rumbo", "circulo", "cono", "linea", "cubo", "terd", "terc", "terw", "term", "terp", "terx"].forEach((t) => assert.ok(html.includes(`data-tool="${t}"`), t));
  ["fog-on", "fog-tools", "fx-m", "fx-undo", "fx-clear", "anda-on", "tok-auto", "tok-npcs", "tok-cancel", "map-3d"].forEach((id) => assert.ok(html.includes(`id="${id}"`), id));
});

test("las pestañas del panel y la lectura solo se ven en la mesa de juego", () => {
  assert.match(html, /body:not\(\.mesa\) :is\(#mesa-tabs,#mesa-lee\)\{display:none!important\}/);
});

test("desde la mesa se añaden criaturas y se llega a cada vista completa", () => {
  assert.doesNotMatch(html, /body\.mesa #add-mon/);
  ["#combate", "#ia", "#mapa"].forEach((h) => assert.match(html, new RegExp(`class="btn[^"]*" href="${h}">(Combate completo|Máster IA completo|Solo el mapa)<`), h));
});

test("la pantalla de los jugadores no enseña el panel del máster aunque se abra en la mesa", () => {
  assert.match(html, /body\.mesa\.players:not\(\.prueba\) :is\(#mesa-tabs,#mesa-lado,#mesa-lee,#mesa-son,#tab-ia,#tab-combate\)\{display:none!important\}/);
  /* La excepción es «Probar como jugador», que pinta su propio panel: la clase solo se pone en esa copia. */
  assert.equal(html.split('classList.add("prueba")').length, 2);
  assert.match(html, /if\(PRU\)\{\(function\(\)\{\s*document\.body\.classList\.add\("prueba"\)/);
});
