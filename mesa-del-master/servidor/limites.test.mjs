/* Pruebas de limites.js: los límites que marca cada jugador y cómo llegan al máster. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../limites.js";

const L = globalThis.LIMITES;

test("de un jugador solo se guardan los temas de la lista, con nivel 1 o 2", () => {
  assert.deepEqual(L.limpia({ t: { sangre: 2, bichos: 1, duelo: 0, tortura: "2", inventado: 2, constructor: 1 }, x: "  nada\nde  payasos " }), { t: { sangre: 2, bichos: 1 }, x: "nada de payasos" });
  for (const v of [null, 3, "x", [], { t: [] }]) assert.deepEqual(L.limpia(v), { t: {}, x: "" });
  assert.equal(L.limpia({ x: "a".repeat(900) }).x.length, L.MAX.otro);
});

test("la suma se queda con lo más estricto y no dice de quién es cada cosa", () => {
  const s = L.suma([{ t: { sangre: 1 }, x: "Payasos" }, { t: { sangre: 2, bichos: 1 }, x: "Agujas" }, { t: {}, x: "Payasos" }]);
  assert.deepEqual(s, { t: { sangre: 2, bichos: 1 }, x: ["Agujas", "Payasos"], n: 3 });
  assert.equal(L.frase(s), "De los jugadores: que no salga: violencia sangrienta; sin detalle: arañas e insectos; con sus palabras: Agujas / Payasos.");
  assert.equal(L.frase(L.suma([])), "");
});

test("al ponerlos en la mesa se cambia su línea y se respeta la del máster", () => {
  const a = L.suma([{ t: { tortura: 2 } }]), b = L.suma([{ t: { drogas: 1 } }]), nada = L.suma([{ t: {} }]);
  const uno = L.pon("Las arañas, solo mencionadas", a);
  assert.equal(uno, "De los jugadores: que no salga: tortura.\nLas arañas, solo mencionadas");
  assert.ok(L.puesta(uno, a) && !L.puesta(uno, b));
  const dos = L.pon(uno, b);
  assert.equal(dos, "De los jugadores: sin detalle: drogas y adicciones.\nLas arañas, solo mencionadas");
  assert.equal(L.pon(dos, nada), "Las arañas, solo mencionadas");
  assert.ok(L.puesta("Lo mío", nada));
});

test("si no caben enteros no se recorta ninguno", () => {
  assert.equal(L.pon("a".repeat(1490), L.suma([{ t: { tortura: 2 } }])), null);
});

test("la página carga el módulo", () => {
  assert.match(readFileSync(new URL("../index.html", import.meta.url), "utf8"), /<script src="limites\.js\?v=1">/);
});
