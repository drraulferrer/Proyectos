/* Tráiler de la sesión 0: diez segundos de vídeo a partir de la portada, para abrir la invitación. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../trailer.js";

const T = globalThis.TRAILER;
const lee = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("entrada: siempre lleva la duración, en borrador de 480p y con la portada como primera imagen", () => {
  const e = T.entrada("https://ejemplo.test/portada.jpg");
  assert.equal(e.model, "kling-4.5-preview/image-to-video");
  assert.equal(e.input.first_frame_url, "https://ejemplo.test/portada.jpg");
  assert.equal(e.input.duration, T.SEG);
  assert.equal(e.input.draft, true);
  assert.equal(e.input.resolution, "480p");
  assert.ok(Number.isInteger(e.input.duration) && e.input.duration >= 3 && e.input.duration <= 15, "sin duración Kie cobra hasta 30 s");
  assert.equal(e.input.last_frame_url, undefined, "un tráiler no es un bucle");
});

test("el encargo pide cámara lenta, nada de texto y nada sexual, sea cual sea la historia", () => {
  const p = T.entrada("https://ejemplo.test/p.jpg").input.prompt;
  assert.match(p, /10-second/);
  assert.match(p, /No text/i);
  assert.match(p, /No nudity/i);
  assert.ok(p.length < 2500);
});

test("coste: créditos y dólares que se enseñan antes de gastar", () => {
  const c = T.coste();
  assert.equal(c.creditos, 118);
  assert.equal(c.texto, "unos 118 créditos de Kie.ai (0,59 $)");
});

test("claves: la de este navegador y la del sitio de jugadores", () => {
  assert.equal(T.claveLocal("abc"), "tra-abc");
  assert.equal(T.clavePublica({ tra: { v: 1798000000000 } }), "trailer-1798000000000");
  assert.equal(T.clavePublica({ tra: { job: "x" } }), "", "mientras se genera no hay nada que publicar");
  assert.equal(T.clavePublica({}), "");
  assert.equal(T.clavePublica(null), "");
  assert.ok(T.esClave("trailer-1798000000000"));
  assert.ok(!T.esClave("portada-3"));
  assert.ok(!T.esClave("trailer-<x>"));
});

test("estado: qué enseñar en la tarjeta del máster", () => {
  assert.equal(T.estado({}), "nada");
  assert.equal(T.estado({ tra: { job: "t1", t: 5 } }), "haciendo");
  assert.equal(T.estado({ tra: { v: 9 } }), "hecho");
  assert.equal(T.estado({ tra: { v: 9, job: "t2" } }), "haciendo", "rehacerlo: el nuevo está en camino");
  assert.equal(T.estado(null), "nada");
});

test("cabe: solo un MP4 en base64 que quepa en una fila", () => {
  assert.ok(T.cabe("data:video/mp4;base64,AAAA"));
  assert.ok(!T.cabe("data:image/png;base64,AAAA"));
  assert.ok(!T.cabe("data:video/mp4;base64,<script>"));
  assert.ok(!T.cabe("data:video/mp4;base64," + "A".repeat(T.MAX)));
  assert.ok(!T.cabe(null));
});

test("caudal: el vídeo recomprimido tiene que caber, y cada intento baja", () => {
  const a = T.caudal(10, 0), b = T.caudal(10, 1);
  assert.ok(a <= 1000000 && a >= 600000);
  assert.ok(b < a);
  // a ese caudal, diez segundos caben de sobra en el tope (base64 engorda un tercio)
  assert.ok((a * 10) / 8 * 4 / 3 < T.MAX);
  assert.ok(T.caudal(0, 0) > 0);
});

test("tipo: se graba en MP4 con H.264 o no se graba", () => {
  assert.equal(T.tipo((t) => /avc1\.42E01E/.test(t)), "video/mp4;codecs=avc1.42E01E");
  assert.equal(T.tipo((t) => t === "video/mp4"), "video/mp4");
  assert.equal(T.tipo((t) => /webm/.test(t)), null, "WebM no se ve en todos los iPhone");
  assert.equal(T.tipo(null), null);
});

test("el servidor y la app tienen el mismo tope", () => {
  const api = lee("functions/api/[[ruta]].js");
  assert.match(api, new RegExp("trailer: " + T.MAX + ","));
});

test("la página carga el módulo, enseña el coste antes de gastar y comprueba el navegador antes de pedir nada", () => {
  const html = lee("index.html");
  assert.match(html, /<script src="trailer\.js\?v=\d+"><\/script>/);
  assert.match(html, /id="z-tra"/);
  assert.match(html, /TRA\.coste\(\)\.texto/);
  const gen = /\$\("#z-tra-gen"\)\.onclick=function\(\)\{[^]*?\n/.exec(html)[0];
  assert.ok(gen.indexOf("traTipo()") < gen.indexOf("confirm("), "primero se mira si el navegador puede grabar");
  assert.ok(gen.indexOf("confirm(") < gen.indexOf("traEmpieza("), "y se pregunta antes de gastar");
  assert.match(html, /data-ps-tra/, "el jugador tiene el botón en la invitación");
  assert.match(html, /mesas\/"\+PS\.id\+"\/trailer\//);
});

test("el manual y la guía lo cuentan", () => {
  assert.match(lee("manual.html"), /tráiler/i);
  assert.match(lee("ARRANQUE.md"), /trailer\.js/);
});
