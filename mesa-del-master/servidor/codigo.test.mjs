import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const desde = (a, n) => h.slice(h.indexOf(a), h.indexOf(a) + n);

test("el código de la mesa se enseña en tres grupos de cuatro y se copia entero", () => {
  const f = desde("function psCodigo(", 900);
  assert.ok(f.includes('.replace(/(.{4})(?=.)/g,"$1 ")'), "grupos de cuatro");
  assert.ok(f.includes('data-ps-copia="'), "botón de copiar con el código sin espacios");
  assert.ok(f.includes("/^[a-z0-9]{12}$/.test(id)"), "solo códigos con la forma de la mesa");
  assert.ok(h.includes("navigator.clipboard.writeText"));
});

test("sale en la carta, en la mesa del jugador y en la pestaña del máster", () => {
  assert.ok(desde("function psInvite(){", 5000).includes("psCodigo(PS.id)"), "carta");
  assert.ok(desde("function psSiteBuild(", 9000).includes('<div id="ps-codigo"'), "mesa del jugador");
  assert.ok(desde("function psSite(){", 3000).includes('$("#ps-codigo").innerHTML=psCodigo(PS.id)'), "se rellena");
  assert.ok(h.includes('<div id="sj-codigo"'), "pestaña del máster");
  assert.ok(desde("function sjDraw(", 3000).includes('$("#sj-codigo").innerHTML=psCodigo(m.id)'), "se rellena");
});

test("explica para qué sirve: entrar desde www.cronicasdnd.com si se pierde el enlace", () => {
  assert.ok(desde("function psCodigo(", 900).includes("www.cronicasdnd.com"));
});
