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

const idb = { t: "idb", v: "1" };
const falta = (m, claves) => E.faltas([m], claves).map(({ id, ...r }) => r)[0] || null;

test("faltas ve el plano que se dibujó en otro navegador aunque la ilustración sí esté", () => {
  const m = { id: "a", src: idb, plan: "2:9" };
  assert.deepEqual(falta(m, ["a"]), { tablero: false, ambiente: false, plano: true });
  assert.equal(falta(m, ["a", "plan-a"]), null);
});

test("un plano con una versión antigua del encargo, o que nunca se dibujó, no cuenta como perdido", () => {
  assert.equal(falta({ id: "a", src: idb, plan: "1" }, ["a"]), null);
  assert.equal(falta({ id: "a", src: idb }, ["a"]), null);
});

test("en un mapa cenital el tablero hace de plano: si está, no falta nada; si no, se pide el tablero", () => {
  const m = { id: "a", src: idb, cen: 1, amb: "3", plan: "2:9" };
  assert.equal(falta(m, ["a", "amb-a"]), null);
  assert.deepEqual(falta(m, ["amb-a"]), { tablero: true, ambiente: false, plano: false });
});

test("de un mapa antiguo sin ninguna imagen aquí se piden el tablero y la ilustración, y el tablero ya vale de plano", () => {
  assert.deepEqual(falta({ id: "a", src: idb, plan: "2:9" }, []), { tablero: true, ambiente: true, plano: false });
});

test("un mapa enlazado por dirección solo puede perder su plano, y sin datos no se rompe", () => {
  assert.deepEqual(falta({ id: "a", src: { t: "url", v: "https://x" }, plan: "2:9" }, []), { tablero: false, ambiente: false, plano: true });
  assert.deepEqual(E.faltas(null, null), []);
  assert.deepEqual(E.faltas([null, { id: "z", src: null }], []), []);
});

test("con una imagen de partida se usa la versión del modelo que la admite", () => {
  const u = "https://ejemplo.test/zyra.jpg";
  assert.deepEqual(E.kieReferencia("seedream/4.5-text-to-image", "p", "2:3", u), { model: "seedream/4.5-edit", input: { prompt: "p", aspect_ratio: "2:3", quality: "basic", image_urls: [u] } });
  assert.deepEqual(E.kieReferencia("seedream/5-lite-text-to-image", "p", "1:1", u), { model: "seedream/5-lite-image-to-image", input: { prompt: "p", aspect_ratio: "1:1", quality: "basic", image_urls: [u] } });
  assert.deepEqual(E.kieReferencia("nano-banana-2", "p", "2:3", u), { model: "nano-banana-2", input: { prompt: "p", aspect_ratio: "2:3", resolution: "1K", output_format: "jpg", image_input: [u] } });
  assert.deepEqual(E.kieReferencia("gpt-image-2-text-to-image", "p", "2:3", u), { model: "gpt-image-2-image-to-image", input: { prompt: "p", aspect_ratio: "2:3", resolution: "1K", input_urls: [u] } });
});

test("todos los modelos que ofrece Ajustes admiten una imagen de partida", () => {
  for (const m of E.MODELOS_IMAGEN) assert.ok(E.kieReferencia(typeof m === "string" ? m : m.id || m[0], "p", "1:1", "https://x.test/a.jpg"), JSON.stringify(m));
  assert.equal(E.kieReferencia("otro/modelo", "p", "1:1", "https://x.test/a.jpg"), null);
});

test("la portada sale de lo que pueden saber los jugadores y solo usa la sinopsis si no hay más", () => {
  const s = { title: "La mina", zero: "Un pueblo\n sin luz.", hook: "Llueve.", desc: "El alcalde es el traidor." };
  assert.ok(E.portada(s).endsWith("Scene: La mina. Un pueblo sin luz."));
  assert.equal(E.portada(s).includes("traidor"), false);
  assert.ok(E.portada({ title: "La mina", hook: "Llueve." }).endsWith("La mina. Llueve."));
  assert.ok(E.portada({ title: "La mina", desc: "x".repeat(3000) }).length < 1500);
  assert.match(E.portada({}), /no words/);
  assert.doesNotThrow(() => E.portada(null));
});
