import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../listas.js";

const L = globalThis.LISTAS;
const C = [{ id: "a", title: "Llegada" }, { id: "b", title: "El faro viejo" }];

test("un PNJ cerrado dice quién es y dónde aparece, y nunca su secreto", () => {
  const r = L.pnj({ id: "n1", name: "Maese Ordul", role: "Farero retirado", where: "El faro", chap: "b", secret: "Cortó las amarras" }, C);
  assert.deepEqual(r, { id: "n1", t: "Maese Ordul", x: "Farero retirado", e: "Capítulo 2" });
  assert.ok(!JSON.stringify(r).includes("amarras"));
});

test("sin papel se usa la clase o el sitio, y quien acompaña al grupo lo dice", () => {
  assert.equal(L.pnj({ id: "x", name: "A", cl: "Clérigo", where: "El templo" }, C).x, "Clérigo");
  assert.equal(L.pnj({ id: "x", name: "A", where: "El templo" }, C).x, "El templo");
  assert.equal(L.pnj({ id: "x", name: "A", chap: "b", follow: true }, C).e, "Acompaña al grupo");
  assert.equal(L.pnj({ id: "x", name: "A", chap: "borrado" }, C).e, "");
  assert.deepEqual(L.pnj({ id: "x" }, null), { id: "x", t: "Sin nombre", x: "", e: "" });
});

test("un lugar cerrado enseña su descripción", () => {
  assert.deepEqual(L.lugar({ id: "p", title: "Cripta", mapHint: "Agua hasta la rodilla" }), { id: "p", t: "Cripta", x: "Agua hasta la rodilla", e: "" });
  assert.equal(L.lugar({ id: "p" }).t, "Sin nombre");
});

test("solo hay una ficha abierta, y cerrar otra no cierra la actual", () => {
  assert.equal(L.abierta("", "a", true), "a");
  assert.equal(L.abierta("a", "b", true), "b");
  assert.equal(L.abierta("b", "a", false), "b");
  assert.equal(L.abierta("b", "b", false), "");
});

test("la página pliega Lugares y PNJ, y ya no les pone «Más opciones»", () => {
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(h, /<script src="listas\.js\?v=\d+"><\/script>/);
  assert.match(h, /ficPliega\(\$\("#sd-npcs"\)/);
  assert.match(h, /ficPliega\(\$\("#sd-places"\)/);
  assert.ok(!/opsFold\(\$\("#sd-(npcs|places)"\)/.test(h));
});
