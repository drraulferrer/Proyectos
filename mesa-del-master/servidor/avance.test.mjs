import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const src = fs.readFileSync(new URL("../avance.js", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const w = {}; vm.runInNewContext(src, { window: w });
const A = w.AVANCE;

test("rápida pide esfuerzo bajo solo a los modelos de Claude que lo admiten", () => {
  for (const m of ["claude-sonnet-5-6", "claude-opus-5-6", "claude-haiku-5-5", "claude-fable-5-2", "claude-sonnet-4-6", "claude-opus-4-5-20251101"]) assert.equal(A.esfuerzo(m, "rapida"), "low", m);
  for (const m of ["claude-haiku-4-5", "claude-sonnet-4-5", "gpt-6", "", undefined]) assert.equal(A.esfuerzo(m, "rapida"), "", String(m));
});

test("cuidada no manda nada: queda el nivel del modelo", () => {
  assert.equal(A.esfuerzo("claude-sonnet-5-6", "cuidada"), "");
  assert.equal(A.esfuerzo("claude-sonnet-5-6"), "");
});

test("la fase sigue lo que ya ha llegado", () => {
  assert.equal(A.fase("", 3), "Pensando la historia…");
  assert.equal(A.fase('{"titulo":"La presa","descripcion":"un', 3), "Escribiendo el planteamiento…");
  const c1 = '{"titulo":"La presa","capitulos":[{"titulo":"Uno","resumen":"a"';
  assert.equal(A.fase('{"titulo":"La presa","capitulos":[', 3), "Escribiendo el capítulo 1 de 3…");
  assert.equal(A.fase(c1, 3), "Escribiendo el capítulo 1 de 3…");
  assert.equal(A.fase(c1 + '},{"titulo":"Dos"', 3), "Escribiendo el capítulo 2 de 3…");
  assert.equal(A.fase(c1 + '}],"pnj":[{"nombre":"Hodra"', 3), "Escribiendo los personajes…");
  assert.equal(A.fase(c1 + '}],"pnj":[],"misiones":[{"titulo":"M"', 3), "Escribiendo las misiones…");
  assert.equal(A.fase(c1 + '}],"pnj":[],"misiones":[],"lugares":[', 3), "Escribiendo los lugares y las criaturas…");
});

test("un texto que menciona las claves entre comillas no engaña, y no pasa del total", () => {
  assert.equal(A.fase('{"titulo":"x","capitulos":[{"titulo":"a","resumen":"dice \\"pnj\\": y \\"titulo\\": nada', 3), "Escribiendo el capítulo 1 de 3…");
  assert.equal(A.fase('{"capitulos":[' + '{"titulo":"a"},'.repeat(5), 3), "Escribiendo el capítulo 3 de 3…");
});

test("el reloj se lee bien", () => {
  assert.equal(A.reloj(0), "0 s"); assert.equal(A.reloj(59.9), "59 s"); assert.equal(A.reloj(65), "1 min 05 s"); assert.equal(A.reloj(-3), "0 s");
});

test("el generador está conectado", () => {
  assert.match(html, /<script src="avance\.js\?v=2"><\/script>/);
  assert.ok(html.includes('id="gen-vel"') && html.includes("genPide(p,el,len,par?{pre:pre,forma:capF}:null).then("));
  assert.ok(html.includes("P.output_config={effort:o.esfuerzo}"));
  assert.ok(html.includes("runAC("));
});

test("por partes, primero el esquema y después cuántos capítulos van", () => {
  assert.equal(A.fase('{"titulo":"x","capitulos":[{"titulo":"a"', 3, true), "Escribiendo el esquema de los capítulos…");
  assert.equal(A.fase('{"titulo":"x","capitulos":[],"pnj":[', 3, true), "Escribiendo los personajes…");
  assert.equal(A.varios(0, 3), "Escribiendo los 3 capítulos a la vez…");
  assert.equal(A.varios(2, 3), "Escribiendo los 3 capítulos a la vez, 2 terminados…");
  assert.equal(A.varios(1, 3), "Escribiendo los 3 capítulos a la vez, 1 terminado…");
});
