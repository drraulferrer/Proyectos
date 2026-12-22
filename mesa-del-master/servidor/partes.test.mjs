import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const lee = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const w = {}; vm.runInNewContext(lee("partes.js"), { window: w });
const P = w.PARTES, html = lee("index.html");
const igual = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);

test("los motores que corren en casa siguen de una pieza; los de internet, por partes", () => {
  for (const u of ["http://localhost:11434/v1", "http://127.0.0.1:1234/v1", "http://192.168.1.20:11434/v1", "http://10.0.0.2/v1", "http://172.20.0.3/v1", "http://mac-de-raul.local:1234/v1", "http://[::1]:80/v1", "", undefined]) assert.equal(P.aLaVez(u), false, String(u));
  for (const u of ["https://api.anthropic.com/v1", "https://api.kie.ai", "https://openrouter.ai/api/v1", "https://10.ejemplo.com/v1"]) assert.equal(P.aLaVez(u), true, u);
});

test("el encargo de un capítulo lleva las reglas, el esquema entero y solo pide lo suyo", () => {
  const j = { titulo: "La presa", capitulos: [{ titulo: "Uno" }, { titulo: "Dos >>> fin" }], pnj: [{ nombre: "Hodra" }] };
  const t = P.encargoCapitulo("REGLAS", j, 1, '"leer":"","vias":[""]');
  assert.ok(t.startsWith("REGLAS"));
  assert.ok(t.includes("Hodra") && t.includes("«Dos"));
  assert.match(t, /capítulo 2 de 2/);
  assert.ok(t.includes('{"leer":"","vias":[""]}'));
  assert.ok(!t.includes("Dos >>>"), "lo que escribió la IA no puede cerrar el bloque de datos");
  assert.equal(t.match(/ESQUEMA>>>/g).length, 1);
});

test("une cada capítulo con su esquema sin tocar los originales ni dejar que cambie el título", () => {
  const j = { titulo: "T", capitulos: [{ titulo: "Uno", resumen: "r1", tension: 2 }, "Dos"] }, copia = JSON.stringify(j);
  const r = P.une(j, [{ titulo: "Otro", leer: "Bajáis", vias: ["a", "b"] }, { capitulo: { pistas: ["p"], raro: 1 } }]);
  igual(r.historia.capitulos, [{ titulo: "Uno", resumen: "r1", tension: 2, leer: "Bajáis", vias: ["a", "b"] }, { titulo: "Dos", pistas: ["p"] }]);
  igual(r.faltan, []);
  assert.equal(JSON.stringify(j), copia);
});

test("si un capítulo falla, queda su esquema y se dice cuál es", () => {
  const j = { capitulos: [{ titulo: "Uno", resumen: "r1" }, { titulo: "Dos" }, { titulo: "Tres" }] };
  const r = P.une(j, [null, { leer: "x" }, { titulo: "solo el título" }]);
  igual(r.faltan, [1, 3]);
  igual(r.historia.capitulos[0], { titulo: "Uno", resumen: "r1" });
  assert.equal(P.aviso([1, 3]), "No se han podido desarrollar los capítulos 1 y 3: solo tienen el resumen. Puedes generar la historia otra vez o crearla así.");
  assert.equal(P.aviso([2]), "No se ha podido desarrollar el capítulo 2: solo tiene el resumen. Puedes generar la historia otra vez o crearla así.");
  assert.equal(P.aviso([]), "");
});

test("el generador usa las partes y respeta el tono de adultos en cada una", () => {
  assert.match(html, /<script src="partes\.js\?v=\d+"><\/script>/);
  assert.ok(html.includes("function runVarios(") && html.includes("other(conTono(input),"));
  assert.ok(html.includes("return runAC(img?input:conTono(input),onText,img,ex)"));
});

test("el documento de papel claro pone sus propios colores de texto", () => {
  assert.match(html, /#doc-body\{[^}]*--ink:#1d1a16;--muted:#5d513e/);
});
