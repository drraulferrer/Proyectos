import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../preguntas.js";
import "../historia-nav.js";

const P = globalThis.PREGUNTAS;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = (a, b) => { const i = html.indexOf(a); assert.ok(i >= 0, a); return html.slice(i, html.indexOf(b, i)); };

test("trae unas preguntas de partida que no señalan a nadie", () => {
  const L = P.iniciales();
  assert.ok(L.length >= 4 && L.length <= P.LIM.n);
  for (const x of L) {
    assert.match(x, /^¿.+\?$/);
    assert.ok(x.length <= P.LIM.t);
    assert.doesNotMatch(x, /qui[eé]n|líder|lideraz|mejor|peor|puntú|nota|personalidad|trabajo/i, x);
  }
  L.push("otra");
  assert.notEqual(P.iniciales().length, L.length, "cada llamada da una lista nueva");
});

test("lee una pregunta por línea, sin viñetas, vacías ni repetidas", () => {
  assert.deepEqual(P.leer("- ¿Uno?\n\n  2. ¿Dos?  \n• ¿Tres?\n¿uno?\n"), ["¿Uno?", "¿Dos?", "¿Tres?"]);
  assert.deepEqual(P.leer("3 cosas que recordáis"), ["3 cosas que recordáis"], "un número que no es viñeta se queda");
  assert.deepEqual(P.leer(""), []);
  assert.deepEqual(P.leer(null), []);
});

test("acota la cantidad y el largo", () => {
  const L = P.leer(Array.from({ length: 30 }, (_, i) => "p" + i + "x".repeat(500)).join("\n"));
  assert.equal(L.length, P.LIM.n);
  assert.ok(L.every((x) => x.length === P.LIM.t));
});

test("limpia lo guardado y no inventa preguntas donde no había", () => {
  assert.deepEqual(P.limpia(["¿Uno?", 4, null, "  ", "¿Dos?"]), ["¿Uno?", "¿Dos?"]);
  for (const x of [undefined, null, "texto", {}, []]) assert.deepEqual(P.limpia(x), []);
  assert.deepEqual(P.leer(P.limpia(["¿Uno?", "¿Dos?"]).join("\n")), ["¿Uno?", "¿Dos?"]);
});

test("la tarjeta está en el Diario y es solo del máster", () => {
  assert.ok(globalThis.HISTNAV.BLOQUES.dia.includes("sd-preg"));
  assert.match(html, /<div class="card dm" id="sd-preg">/);
  assert.match(html, /<script src="preguntas\.js\?v=\d+">/);
  assert.ok(html.includes("PREGUNTAS.limpia(x.preg)"));
  assert.ok(html.includes('"data-pg-rm":"Preguntas quitadas"'));
});

test("salen plegadas al cerrar la sesión y nunca en la vista de jugadores", () => {
  const f = trozo("function ciPreg(", "function ciDraw(");
  assert.match(f, /players/);
  assert.match(f, /<details class="dm"/);
  assert.ok(trozo("function ciDraw(", "function ciIr(").includes("ciPreg(o.s)"));
  assert.ok(html.includes('"#cierre button,#cierre input,#cierre textarea,#cierre summary"'), "se llega con el teclado");
});

test("ni se publican ni llegan a la IA", () => {
  assert.doesNotMatch(trozo("function psSnap(", "function psHash("), /\.preg\b/);
  const usos = html.split("\n").filter((l) => /\b(?:s|h|hs|x|o\.s)\.preg\b/.test(l));
  assert.ok(usos.length >= 4);
  for (const l of usos) assert.doesNotMatch(l, /askJSON|L\.push\("|run\(BASE/, l.slice(0, 120));
});
