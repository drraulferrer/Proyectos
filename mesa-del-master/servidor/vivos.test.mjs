/* Ambientes en movimiento: la portadilla de la pantalla de mesa enseña en bucle el ambiente que suena, si hay vídeo para él. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import "../sonido.js";
import "../vivos.js";

const V = globalThis.VIVOS, SON = globalThis.SONIDO;
const ruta = (f) => new URL("../" + f, import.meta.url);
const lee = (f) => readFileSync(ruta(f), "utf8");

test("cada vídeo es de un ambiente que existe, está en la carpeta y pesa poco", () => {
  const K = Object.keys(V.CLIPS);
  assert.ok(K.length >= 1);
  for (const k of K) {
    assert.ok(Object.prototype.hasOwnProperty.call(SON.AMBIENTES, k), k + " no es un ambiente de sonido");
    const c = V.CLIPS[k];
    assert.match(c.v, /^img\/vivos\/[a-z]+\.mp4$/);
    assert.match(c.p, /^img\/vivos\/[a-z]+\.jpg$/);
    assert.ok(statSync(ruta(c.v)).size < 1500 * 1024, c.v + " pasa de 1,5 MB");
    assert.ok(statSync(ruta(c.p)).size < 300 * 1024, c.p + " pasa de 300 KB");
    const cab = readFileSync(ruta(c.v)).subarray(4, 8).toString("latin1");
    assert.equal(cab, "ftyp", c.v + " no es un MP4");
  }
});

test("clip: solo los ambientes con vídeo, sin colarse por nombres heredados", () => {
  assert.ok(V.clip("misterio"));
  assert.equal(V.clip("silencio"), null);
  assert.equal(V.clip("toString"), null);
  assert.equal(V.clip("constructor"), null);
  assert.equal(V.clip(null), null);
  assert.equal(V.clip(""), null);
});

test("ve: solo en la pantalla de mesa, sin mapa ni escena delante y con vídeo para el ambiente", () => {
  const si = V.ve({ tv: true, hay: false, ambiente: "misterio", quieto: false });
  assert.deepEqual(si, { v: "img/vivos/misterio.mp4", p: "img/vivos/misterio.jpg", mueve: true });
  assert.equal(V.ve({ tv: false, hay: false, ambiente: "misterio" }), null, "en el panel del máster no sale");
  assert.equal(V.ve({ tv: true, hay: true, ambiente: "misterio" }), null, "con el mapa puesto no sale");
  assert.equal(V.ve({ tv: true, hay: false, ambiente: "silencio" }), null);
  assert.equal(V.ve({ tv: true, hay: false, ambiente: "" }), null);
  assert.equal(V.ve(), null);
});

test("ve: con «reducir movimiento» se queda la imagen fija", () => {
  const q = V.ve({ tv: true, hay: false, ambiente: "misterio", quieto: true });
  assert.equal(q.mueve, false);
  assert.equal(q.p, "img/vivos/misterio.jpg");
});

test("la página carga el módulo y lo pinta desde la portadilla de la pantalla de mesa", () => {
  const html = lee("index.html");
  assert.match(html, /<script src="vivos\.js\?v=\d+"><\/script>/);
  assert.match(html, /function tvVivo\(/);
  assert.match(html, /VIVOS\.ve\(\{tv:tv,hay:hay,ambiente:S\.clA/);
  assert.match(html, /#tv-vivo\{/);
  const v = /function tvVivo\([^]*?function tvDraw\(/.exec(html)[0];
  assert.match(v, /muted/);
  assert.match(v, /loop/);
  assert.match(v, /playsinline/);
  assert.doesNotMatch(v, /autoplay/, "se arranca con play() para poder pararlo al ocultarlo");
});

test("el service worker deja los vídeos al navegador", () => {
  assert.match(lee("sw.js"), /\\\.mp4\$\/\.test\(u\.pathname\)\) return;/);
});

test("el manual y la guía lo cuentan", () => {
  assert.match(lee("manual.html"), /ambiente[^.]*en movimiento/i);
  assert.match(lee("ARRANQUE.md"), /vivos\.js/);
});
