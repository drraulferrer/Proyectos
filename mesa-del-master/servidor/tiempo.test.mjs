import { test } from "node:test";
import assert from "node:assert/strict";
import "../sonido.js";
import "../tiempo.js";

const T = globalThis.TIEMPO;
let n = 0;
const azar = () => { n = (n * 9301 + 49297) % 233280; return n / 233280; };

test("el ambiente trae su tiempo, y todos los que cita existen", () => {
  assert.equal(T.deAmbiente("lluvia"), "lluvia");
  assert.equal(T.deAmbiente("tormenta"), "tormenta");
  assert.equal(T.deAmbiente("hoguera"), "ascuas");
  assert.equal(T.deAmbiente("taberna"), "");
  assert.equal(T.deAmbiente("constructor"), "");
  for (const k of Object.keys(T.AMBIENTE)) {
    assert.ok(globalThis.SONIDO.AMBIENTES[k], k);
    assert.ok(T.TIPOS[T.AMBIENTE[k]], k);
  }
});

test("lo que elige el máster manda sobre el ambiente", () => {
  assert.equal(T.elige("", "lluvia"), "lluvia");
  assert.equal(T.elige("no", "lluvia"), "");
  assert.equal(T.elige("nieve", "lluvia"), "nieve");
  assert.equal(T.elige("granizo", "lluvia"), "lluvia");
  assert.equal(T.modo("nieve"), "nieve");
  assert.equal(T.modo("__proto__"), "");
  assert.equal(T.modo(3), "");
});

test("siembra partículas dentro del marco y con un tope", () => {
  for (const k of Object.keys(T.TIPOS)) {
    const L = T.siembra(k, 400, 300, azar);
    assert.ok(L.length > 0, k);
    assert.ok(L.every((p) => p.x >= 0 && p.x <= 400 && p.y >= 0 && p.y <= 300), k);
    assert.ok(T.siembra(k, 9000, 9000, azar).length <= T.TOPE, k);
  }
  assert.deepEqual(T.siembra("", 400, 300, azar), []);
  assert.deepEqual(T.siembra("lluvia", 0, 300, azar), []);
});

test("al moverse, ninguna se pierde: la que sale vuelve a entrar", () => {
  for (const k of Object.keys(T.TIPOS)) {
    let L = T.siembra(k, 400, 300, azar);
    const antes = JSON.stringify(L), cuantas = L.length;
    T.paso(k, L, 0.03, 400, 300, azar);
    assert.equal(JSON.stringify(L), antes, "no toca la lista de entrada: " + k);
    for (let i = 0; i < 600; i++) L = T.paso(k, L, 0.03, 400, 300, azar);
    assert.equal(L.length, cuantas, k);
    assert.ok(L.every((p) => p.x > -200 && p.x < 600 && p.y > -200 && p.y < 500), k);
  }
});

test("el relámpago es tenue y deja al menos ocho segundos entre uno y otro", () => {
  let t = 0, dado = 0;
  for (let i = 0; i < 50; i++) { const s = T.siguienteRayo(t, () => dado); assert.ok(s - t >= 8); t = s; dado = (dado + 0.13) % 1; }
  for (let s = 0; s <= 1; s += 0.05) assert.ok(T.brillo(s) <= 0.2);
  assert.equal(T.brillo(2), 0);
});
