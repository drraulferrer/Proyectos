/* El detector de posturas del modo activo: los ficheros están, caben en Cloudflare y nuestra copia no manda nada fuera. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const D = new URL("../terceros/mediapipe/", import.meta.url), lee = (f) => readFileSync(new URL(f, D));
const huella = (f) => createHash("sha256").update(lee(f)).digest("hex");

test("están todos los ficheros que pide la pantalla y ninguno pasa de 25 MiB", () => {
  for (const f of ["vision_bundle.mjs", "wasm/vision_wasm_internal.js", "wasm/vision_wasm_internal.wasm", "pose_landmarker_lite.task", "LICENSE", "NOTICE", "LEEME.md"]) {
    const n = statSync(new URL(f, D)).size; assert.ok(n > 200 && n < 25 * 1024 * 1024, f + " " + n);
  }
  assert.deepEqual(readdirSync(new URL("wasm/", D)).sort(), ["vision_wasm_internal.js", "vision_wasm_internal.wasm"], "sin variantes que nadie carga");
});
test("el modelo es el que se descargó de Google", () => {
  assert.equal(huella("pose_landmarker_lite.task"), "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a");
});
test("nuestra copia no manda métricas a Google", () => {
  const s = lee("vision_bundle.mjs").toString("utf8");
  assert.doesNotMatch(s, /odml\.pa\.googleapis\.com/); assert.doesNotMatch(s, /this\.flush\(\)\},6e4/);
  assert.match(s.slice(0, 400), /Modificado/, "la licencia pide avisar del cambio en el propio fichero");
});
test("la pantalla usa la cámara y carga el detector de nuestra carpeta", () => {
  const u = readFileSync(new URL("../activo-ui.js", import.meta.url), "utf8");
  assert.match(u, /CAMARA = true, DET = "\.\/terceros\/mediapipe\/"/); assert.match(u, /N\.trae\(wasm, x\)/); assert.match(u, /N\.trae\(modelo, x\)/);
});

/* ---- descarga de los dos ficheros grandes ---- */
await import("../activo-red.js"); const R = globalThis.ACTIVO_RED;
const da = (n) => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(n) }), corta = { ok: true, arrayBuffer: async () => { throw new TypeError("cortada"); } };
function banco(respuestas, guardado) {
  const pedidas = [], puestas = [];
  return { pedidas, puestas, x: { base: "https://app.ejemplo/", pide: async (u) => { pedidas.push(u); const r = respuestas.shift(); if (r instanceof Error) throw r; return r; }, copia: { saca: async () => guardado || null, mete: async (u, b) => { puestas.push([u, b.byteLength]); } } } };
}
const M = "pose_landmarker_lite.task", N = 5777746;
test("los tamaños que se comprueban al bajar son los de los ficheros", () => {
  for (const f of Object.keys(R.TAM)) assert.equal(statSync(new URL(f, D)).size, R.TAM[f], f);
});
test("si la web propia responde entera, no se pide nada más", async () => {
  const b = banco([da(N)]); assert.equal((await R.trae(M, b.x)).byteLength, N);
  assert.equal(b.pedidas.length, 1); assert.match(b.pedidas[0], /^https:\/\/app\.ejemplo\/terceros\/mediapipe\/pose_landmarker_lite\.task\?v=/); assert.equal(b.puestas.length, 1);
});
test("si se corta, llega a medias o da error, se pide a la copia de GitHub y se guarda con la dirección propia", async () => {
  for (const mala of [corta, da(N - 1), { ok: false }, new TypeError("sin red")]) {
    const b = banco([mala, da(N)]); assert.equal((await R.trae(M, b.x)).byteLength, N);
    assert.match(b.pedidas[1], /^https:\/\/drraulferrer\.github\.io\/Proyectos\/mesa-del-master\/terceros\/mediapipe\//); assert.deepEqual(b.puestas, [[b.pedidas[0], N]]);
  }
});
test("lo guardado se usa sin tocar la red, y si está mal se vuelve a bajar", async () => {
  const b = banco([], new ArrayBuffer(N)); await R.trae(M, b.x); assert.equal(b.pedidas.length, 0);
  const c = banco([da(N)], new ArrayBuffer(9)); await R.trae(M, c.x); assert.equal(c.pedidas.length, 1);
});
test("si fallan las dos, el error dice que es de descarga; y no poder guardar no estropea nada", async () => {
  const b = banco([corta, corta]); await assert.rejects(R.trae(M, b.x), (e) => e.name === "DescargaError");
  const c = banco([da(N)]); c.x.copia.mete = async () => { throw new Error("lleno"); }; c.x.copia.saca = async () => { throw new Error("no hay"); }; assert.equal((await R.trae(M, c.x)).byteLength, N);
});
