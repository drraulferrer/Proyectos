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
  assert.match(u, /CAMARA = true, DET = "\.\/terceros\/mediapipe\/"/); assert.match(u, /forVisionTasks\(DET \+ "wasm"\)/);
});
