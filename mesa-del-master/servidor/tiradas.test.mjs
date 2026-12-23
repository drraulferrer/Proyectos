import { test } from "node:test";
import assert from "node:assert/strict";
import "../tiradas.js";

const T = globalThis.TIRADAS;

test("leer saca quién, qué y la CD de la marca de siempre", () => {
  assert.deepEqual(T.leer("Algo pasa. [TIRADA: Lía | Sigilo | CD 15]", 0), [{ quien: "Lía", que: "Sigilo", cd: 15, motivo: "", oculta: false }]);
  assert.deepEqual(T.leer("[TIRADA: Lía | Sigilo | 12] y [TIRADA: todos | salvación de Destreza | CD 13]", 1).map((x) => [x.quien, x.cd]), [["Lía", 12], ["todos", 13]]);
  assert.deepEqual(T.leer("sin marcas", 1), []);
  assert.deepEqual(T.leer(null, 1), []);
});

test("leer recoge el motivo y la ocultación, en cualquier orden", () => {
  const a = T.leer("[TIRADA: Lía | Sigilo | CD 15 | colarse en la torre sin que os oigan | oculta]", 1)[0];
  assert.equal(a.motivo, "colarse en la torre sin que os oigan");
  assert.equal(a.oculta, true);
  const b = T.leer("[TIRADA: Lía | Percepción | CD 13 | OCULTA | buscar trampas en la puerta]", 1)[0];
  assert.deepEqual([b.motivo, b.oculta], ["buscar trampas en la puerta", true]);
  const c = T.leer("[TIRADA: Lía | Atletismo | CD 10 | para: trepar el muro]", 1)[0];
  assert.deepEqual([c.motivo, c.oculta], ["trepar el muro", false]);
});

test("el panel nunca oculta más de lo pactado", () => {
  assert.equal(T.leer("[TIRADA: Lía | Sigilo | CD 15 | colarse | oculta]", 0)[0].oculta, false);
  assert.equal(T.leer("[TIRADA: Lía | Sigilo | CD 15 | colarse | oculta]", 1)[0].oculta, true);
  assert.equal(T.nivel(7), 0);
  assert.equal(T.nivel("1"), 1);
  assert.equal(T.nivel(undefined), 0);
});

test("la línea abierta dice la CD y el desenlace; la oculta, ninguno de los dos", () => {
  const x = { quien: "Lía", que: "Sigilo", cd: 15, tot: 17, d20: 14, mod: "+3" };
  assert.equal(T.linea(x), "Lía saca 17 en Sigilo (d20: 14 +3) contra CD 15: éxito.");
  assert.equal(T.linea({ ...x, tot: 12, d20: 9 }), "Lía saca 12 en Sigilo (d20: 9 +3) contra CD 15: fallo.");
  assert.equal(T.linea({ ...x, d20: 20, tot: 23 }), "Lía saca 23 en Sigilo (d20: 20 +3) contra CD 15: éxito, con un 20 natural.");
  const o = T.linea({ ...x, oculta: true });
  assert.equal(o, "Lía saca 17 en Sigilo (d20: 14 +3).");
  assert.ok(!/15|éxito|fallo/.test(o));
  assert.equal(T.linea({ ...x, oculta: true, d20: 1, tot: 4 }), "Lía saca 4 en Sigilo (d20: 1 +3), con un 1 natural.");
});

test("revelada cuenta después lo que se ocultó", () => {
  assert.equal(T.revelada({ quien: "Lía", que: "Sigilo", cd: 15, tot: 17, motivo: "colarse en la torre" }), "Lía sacó 17 en Sigilo para colarse en la torre: la CD era 15, éxito.");
  assert.equal(T.revelada({ quien: "Lía", que: "Sigilo", cd: 15, tot: 12 }), "Lía sacó 12 en Sigilo: la CD era 15, fallo.");
});

test("el encargo al máster pide motivo siempre, prohíbe la tirada falsa y solo ofrece ocultar si está pactado", () => {
  const a = T.encargo(0), b = T.encargo(1);
  for (const t of [a, b]) { assert.ok(t.includes("para qué")); assert.ok(/nunca pidas una tirada que no resuelva/i.test(t)); }
  assert.ok(!a.includes("| oculta]"));
  assert.ok(b.includes("| oculta]"));
  assert.ok(/mínim/.test(b));
});

test("el aviso que acompaña a los resultados ocultos pide narrar sin dar la cifra", () => {
  assert.equal(T.aviso(0), "");
  assert.ok(/CD que fijaste/.test(T.aviso(2)));
  assert.ok(/no digas/.test(T.aviso(1)));
});

test("el pacto de sesión cero se explica a la mesa en una frase por nivel", () => {
  assert.equal(T.NIVELES.length, 2);
  assert.ok(T.pacto(0).length > 20 && T.pacto(1).length > 20 && T.pacto(0) !== T.pacto(1));
  assert.equal(T.pacto(9), T.pacto(0));
});

test("una tirada propia que vuelve por el chat se reconoce una sola vez", () => {
  const T = globalThis.TIRADAS, d20 = [{ s: 20, v: 14 }], t = 1000;
  let L = T.apunta([], d20, t);
  const a = T.repetida(L, [{ s: 20, v: 14, c: "" }], t + 6000);
  assert.equal(a.si, true);
  assert.equal(T.repetida(a.lista, d20, t + 6500).si, false); // otra tirada igual, pero nueva
  assert.equal(T.repetida(L, [{ s: 20, v: 15 }], t).si, false);
  assert.equal(T.repetida(L, [{ s: 12, v: 14 }], t).si, false);
  assert.equal(T.repetida(L, d20, t + 60000).si, false); // ya ha pasado demasiado
  assert.equal(T.apunta(L, null, t).length, 1);
  assert.equal(T.repetida(null, null, t).si, false);
});

test("cada jugador tiene su color de dados: el que elige o el que le toca por orden", () => {
  const J = [{ id: "a" }, { id: "b", dado: 5 }, { id: "c", dado: 99 }];
  assert.equal(T.COLORES.length, 8);
  assert.ok(T.COLORES.every((c) => c[0] && /^#[0-9a-f]{6}$/.test(c[1])));
  assert.equal(new Set(T.COLORES.map((c) => c[1])).size, 8);
  assert.equal(T.colorDe(J, "a"), 0);
  assert.equal(T.colorDe(J, "b"), 5);
  assert.equal(T.colorDe(J, "c"), 2);
  assert.equal(T.colorDe(J, "dm"), -1);
  assert.equal(T.colorDe(null, "a"), -1);
  assert.equal(T.tono(5), T.COLORES[5][1]);
  for (const x of [-1, 8, "5; color:red", null, 1.5]) assert.equal(T.tono(x), "");
});
