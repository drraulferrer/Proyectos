import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

/* run() es la puerta de todas las peticiones a la IA y vive dentro de la página: se saca de ahí y se ejecuta con un motor de mentira. */
const pagina = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const i = pagina.indexOf("function run(input,onText,img,ex){"), fuente = pagina.slice(i, pagina.indexOf("/* varias peticiones a la vez", i));
function montar(motor) {
  const notas = [], c = { AbortController, busy: false, ctl: null, inArtifact: false, sample: null, GONE: [], MSG: { upstream_error: "Fallo del motor", rate_limited: "Demasiadas peticiones" },
    note: (t) => notas.push(t), iaButtons() {}, useSample: () => false, other: motor };
  vm.runInNewContext(fuente + "\nthis.run=run;", c);
  return { run: c.run, notas };
}
const escribe = (p, o) => Promise.resolve().then(() => { o.onText({ text: '{"luce"' }); return { text: '{"luce":["a"]}' }; });

test("una petición que no mira el texto según llega también termina bien", async () => {
  const r = await montar(escribe).run("hola");
  assert.equal(r.err, undefined);
  assert.equal(r.text, '{"luce":["a"]}');
});

test("quien sí lo mira lo recibe", async () => {
  const L = [];
  await montar(escribe).run("hola", (t) => L.push(t));
  assert.deepEqual(L, ['{"luce"']);
});

test("si el motor falla se sabe por qué, y las banderas lo dicen", async () => {
  const m = montar(() => Promise.reject({ code: "rate_limited" }));
  assert.equal((await m.run("hola")).err, "rate_limited");
  assert.equal(m.notas.at(-1), "Demasiadas peticiones");
  const bf = pagina.slice(pagina.indexOf("function bfIa(p){"), pagina.indexOf("function bfZero("));
  assert.match(bf, /r\.err\)[^;]*#ia-note/);
});
