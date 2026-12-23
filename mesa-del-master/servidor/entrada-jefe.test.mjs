/* Entrada en vídeo de un PNJ: cinco segundos a partir de su retrato, para la pantalla de mesa. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../entrada-jefe.js";

const E = globalThis.ENTRADAJEFE;
const lee = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("encargo: siempre lleva la duración, en borrador de 480p y con el retrato como primera imagen", () => {
  const e = E.encargo("https://ejemplo.test/retrato.jpg");
  assert.equal(e.model, "kling-4.5-preview/image-to-video");
  assert.equal(e.input.first_frame_url, "https://ejemplo.test/retrato.jpg");
  assert.equal(e.input.duration, 5);
  assert.equal(e.input.duration, E.SEG);
  assert.equal(e.input.draft, true);
  assert.equal(e.input.resolution, "480p");
});

test("encargo: no pide texto, ni voz, ni nada sexual, sea cual sea la historia", () => {
  const p = E.encargo("x").input.prompt;
  assert.match(p, /No nudity, nothing sexual/);
  assert.match(p, /No text/);
  assert.match(p, /nobody speaks|no speech/i);
  assert.match(p, /5-second/);
});

test("coste: se calcula con la duración y se dice en créditos y en dólares", () => {
  const c = E.coste();
  assert.equal(c.creditos, 59);
  assert.equal(c.texto, "unos 59 créditos de Kie.ai (0,30 $)");
});

test("estado: nada, haciendo o hecho, y una tarea en marcha manda aunque haya un vídeo anterior", () => {
  assert.equal(E.estado(null), "nada");
  assert.equal(E.estado({}), "nada");
  assert.equal(E.estado({ ent: {} }), "nada");
  assert.equal(E.estado({ ent: { v: 7 } }), "hecho");
  assert.equal(E.estado({ ent: { job: "t1", t: 1 } }), "haciendo");
  assert.equal(E.estado({ ent: { job: "t1", t: 1, v: 7 } }), "haciendo");
  assert.equal(E.estado({ ent: { v: "x" } }), "nada");
});

test("clave: el vídeo se guarda en este navegador con el identificador del PNJ", () => {
  assert.equal(E.clave("abc123"), "ent-abc123");
});

test("boton: dice lo que hará, y solo crear pide la clave de Kie", () => {
  assert.deepEqual(E.boton("nada", false), { texto: "Crear su entrada en vídeo", kie: true, off: false });
  assert.deepEqual(E.boton("haciendo", false), { texto: "Haciendo su entrada…", kie: false, off: true });
  assert.deepEqual(E.boton("haciendo", true), { texto: "Reintentar su entrada", kie: false, off: false });
  assert.deepEqual(E.boton("hecho", false), { texto: "Quitar su entrada en vídeo", kie: false, off: false });
});

test("cabe: un vídeo vacío o desmesurado no se guarda", () => {
  assert.equal(E.cabe(0), false);
  assert.equal(E.cabe(5000), false);
  assert.equal(E.cabe(2 * 1024 * 1024), true);
  assert.equal(E.cabe(E.MAX + 1), false);
  assert.equal(E.cabe("x"), false);
});

test("sale: solo en la pantalla de mesa, con el vídeo hecho y sin movimiento reducido", () => {
  const n = { ent: { v: 9 } };
  assert.equal(E.sale({ tv: true, pnj: n, quieto: false, enseña: "h1" }), "h1|9");
  assert.equal(E.sale({ tv: false, pnj: n, quieto: false, enseña: "h1" }), "");
  assert.equal(E.sale({ tv: true, pnj: n, quieto: true, enseña: "h1" }), "");
  assert.equal(E.sale({ tv: true, pnj: { ent: { job: "t", v: 9 } }, quieto: false, enseña: "h1" }), "h1|9", "mientras se hace otro, sigue saliendo el anterior");
  assert.equal(E.sale({ tv: true, pnj: {}, quieto: false, enseña: "h1" }), "");
  assert.equal(E.sale({ tv: true, pnj: null, quieto: false, enseña: "h1" }), "");
});

test("la página carga el módulo, enseña el coste antes de gastar y pone el vídeo al enseñar el PNJ", () => {
  const html = lee("index.html");
  assert.match(html, /<script src="entrada-jefe\.js\?v=\d+"><\/script>/);
  assert.match(html, /data-npc-ent=/);
  const clic = /function entClic\(id\)\{[^]*?\n/.exec(html)[0];
  assert.match(clic, /ENT\.coste\(\)\.texto/);
  assert.ok(clic.indexOf("confirm(") < clic.indexOf("entEmpieza("), "se pregunta antes de gastar");
  const pinta = /function hoDraw\(\)\{[^]*?\n\}?/.exec(html)[0] + html.slice(html.indexOf("function hoDraw("), html.indexOf("function hoDraw(") + 2500);
  assert.match(pinta, /ENT\.sale\(/, "la mesa decide con el módulo si pone el vídeo");
  assert.match(html, /function entSigue\(/, "una tarea apuntada se recoge sin pagar otra vez");
  assert.match(html, /q\("\[data-npc-pic\]"\),q\("\[data-npc-ent\]"\)/, "la ficha plegable conserva el botón, junto al retrato");
});

test("el manual y la guía lo cuentan", () => {
  assert.match(lee("manual.html"), /entrada en vídeo/i);
  assert.match(lee("ARRANQUE.md"), /entrada-jefe\.js/);
});
