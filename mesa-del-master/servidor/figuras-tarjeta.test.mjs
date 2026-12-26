/* Figuras de «Personajes»: la vuelta se descomprime fuera del hilo y se comparte entre tarjetas. Se ejecuta el código de verdad de index.html. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = (a, b) => { const i = html.indexOf(a); assert.ok(i >= 0, "falta " + a); return html.slice(i, html.indexOf(b, i + a.length)); };
const CODIGO = trozo("function fgImg(id)", "function fgMide(");
const espera = () => new Promise((r) => setTimeout(r, 10));

function monta({ bitmap, Image } = {}) {
  const pintadas = [], FG = { img: {}, bmp: {}, on: [], io: { unobserve() {} } };
  const URL = { createObjectURL: () => "blob:x", revokeObjectURL() {} };
  const f = new Function("FG", "idbGet", "createImageBitmap", "Image", "URL", "fgFrame", "fgGira", CODIGO + ";return {fgVe,fgAbre}")(
    FG, () => Promise.resolve("vuelta"), bitmap || (() => Promise.resolve({ close() {} })), Image, URL,
    (o, i) => { if (FG.bmp[o.id] && FG.bmp[o.id].im) pintadas.push([o.n, i]); }, () => {});
  const tarjeta = (n) => { const o = { n, id: "f1", i: -1, ve: false, cv: { isConnected: true, closest: () => null } }; FG.on.push(o); return o; };
  return { ...f, FG, pintadas, tarjeta };
}

test("dos personajes con la misma figura: la segunda tarjeta se pinta al acercarse aunque la imagen ya esté abierta y no haya animación", async () => {
  const m = monta(), a = m.tarjeta("a"), b = m.tarjeta("b");
  m.fgVe([{ target: a.cv, isIntersecting: true }]); await espera();
  assert.deepEqual(m.pintadas, [["a", 0]]);
  m.fgVe([{ target: b.cv, isIntersecting: true }]);
  assert.deepEqual(m.pintadas.at(-1), ["b", 0]);
});

test("si el navegador no puede abrir la vuelta fuera del hilo, se abre como una imagen normal", async () => {
  class Image { set src(_) { queueMicrotask(() => this.onload()); } }
  const m = monta({ bitmap: () => Promise.reject(new Error("no")), Image }), a = m.tarjeta("a");
  m.fgVe([{ target: a.cv, isIntersecting: true }]); await espera();
  assert.deepEqual(m.pintadas, [["a", 0]]);
});
