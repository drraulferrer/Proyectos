import { test } from "node:test";
import assert from "node:assert/strict";
import "../escena.js";

const E = globalThis.ESCENA;

test("el tablero se pide en planta pura al modelo probado y la ambientación en perspectiva", () => {
  assert.equal(E.MODELO_TABLERO, "seedream/5-lite-text-to-image");
  assert.match(E.TABLERO, /90 degrees overhead/);
  assert.match(E.TABLERO, /no words, letters, numbers/);
  assert.match(E.AMBIENTE, /eye level/);
  assert.ok(E.TABLERO.endsWith("Location: ") && E.AMBIENTE.endsWith("Location: "));
});

test("descripcion saca el lugar de un prompt, con el estilo delante o sin él", () => {
  assert.equal(E.descripcion(E.TABLERO + "an inn with a bar"), "an inn with a bar");
  assert.equal(E.descripcion("Old style, top-down: a crypt"), "Old style, top-down: a crypt");
  assert.equal(E.descripcion(null), "");
});

test("encargos da los dos prompts del mismo lugar y solo el tablero fija modelo", () => {
  const e = E.encargos("  an inn with a bar ");
  assert.equal(e.tablero.prompt, E.TABLERO + "an inn with a bar");
  assert.equal(e.tablero.model, E.MODELO_TABLERO);
  assert.equal(e.ambiente.prompt, E.AMBIENTE + "an inn with a bar");
  assert.equal(e.ambiente.model, undefined);
});

test("estado dice qué le falta a cada mapa", () => {
  assert.deepEqual(E.estado(null), { tablero: true, ambiente: true, antiguo: false });
  assert.deepEqual(E.estado({ src: null }), { tablero: true, ambiente: true, antiguo: false });
  assert.deepEqual(E.estado({ src: { t: "idb", v: "1" }, cen: 1, amb: "3" }), { tablero: false, ambiente: false, antiguo: false });
  assert.deepEqual(E.estado({ src: { t: "idb", v: "1" }, cen: 1 }), { tablero: false, ambiente: true, antiguo: false });
  /* una imagen anterior a los tableros cenitales: vale de ambientación y le falta el tablero */
  assert.deepEqual(E.estado({ src: { t: "idb", v: "1" } }), { tablero: true, ambiente: false, antiguo: true });
  /* un mapa enlazado por URL lo puso el máster a mano: no se toca */
  assert.deepEqual(E.estado({ src: { t: "url", v: "https://x/y.jpg" } }), { tablero: false, ambiente: false, antiguo: false });
});

test("claveAmb dice de dónde sale la imagen de ambientación de un mapa", () => {
  assert.equal(E.claveAmb({ id: "m1", amb: "3", src: { t: "idb", v: "1" } }), "amb-m1");
  assert.equal(E.claveAmb({ id: "m1", src: { t: "idb", v: "1" } }), "m1");
  assert.equal(E.claveAmb({ id: "m1", cen: 1, src: { t: "idb", v: "1" } }), "");
  assert.equal(E.claveAmb({ id: "m1", src: null }), "");
  assert.equal(E.claveAmb(null), "");
});

test("mapaDe lee el lugar de la marca [MAPA:]", () => {
  assert.equal(E.mapaDe("Entráis. [MAPA: Posada del Ciervo ] Hace frío."), "Posada del Ciervo");
  assert.equal(E.mapaDe("Sin marca"), "");
  assert.equal(E.mapaDe(null), "");
});

test("un mapa antiguo al que se le ha generado la ambientación sigue necesitando el tablero", () => {
  assert.deepEqual(E.estado({ src: { t: "idb", v: "1" }, amb: "3" }), { tablero: true, ambiente: false, antiguo: true });
  assert.equal(E.claveAmb({ id: "m1", amb: "3", src: { t: "idb", v: "1" } }), "amb-m1");
});

test("ausentes lista los mapas cuya ambientación no está guardada en este navegador", () => {
  const M = [{ id: "a", src: { t: "idb", v: "1" } }, { id: "b", src: { t: "idb", v: "1" }, amb: "2" }, { id: "c", src: { t: "idb", v: "1" }, cen: 1 }, { id: "d", src: null }];
  assert.deepEqual(E.ausentes(M, ["a", "b"]).map((m) => m.id), ["b"]);
  assert.deepEqual(E.ausentes(M, ["amb-b"]).map((m) => m.id), ["a"]);
  assert.deepEqual(E.ausentes(M, null).map((m) => m.id), ["a", "b"]);
  assert.deepEqual(E.ausentes(null, []), []);
});

test("cada modelo de Kie recibe solo los parámetros que admite", () => {
  assert.deepEqual(E.kieInput("seedream/4.5-text-to-image", "p", "16:9"), { prompt: "p", aspect_ratio: "16:9", quality: "basic" });
  assert.deepEqual(E.kieInput("seedream/5-lite-text-to-image", "p", "1:1"), { prompt: "p", aspect_ratio: "1:1", quality: "basic" });
  assert.deepEqual(E.kieInput("nano-banana-2", "p", "16:9"), { prompt: "p", aspect_ratio: "16:9", resolution: "1K", output_format: "jpg" });
  assert.deepEqual(E.kieInput("gpt-image-2-text-to-image", "p", "3:4"), { prompt: "p", aspect_ratio: "3:4", resolution: "1K" });
  assert.equal(E.kieInput("nano-banana-2", "x".repeat(5000), "1:1").prompt.length, 2900, "el prompt se recorta igual para todos");
});

test("los modelos que se ofrecen para personajes y ambientación incluyen GPT y Nano Banana", () => {
  const ids = E.MODELOS_IMAGEN.map((m) => m.id);
  assert.ok(ids.includes("nano-banana-2") && ids.includes("gpt-image-2-text-to-image") && ids.includes(E.MODELO_TABLERO));
  E.MODELOS_IMAGEN.forEach((m) => assert.ok(m.n, m.id));
});
