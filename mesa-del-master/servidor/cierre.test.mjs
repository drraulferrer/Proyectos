import test from "node:test";
import assert from "node:assert/strict";
import "../cierre.js";
const C = globalThis.CIERRE, H = 36e5;

test("horas: redondea a medias horas, con media como mínimo", () => {
  assert.deepEqual(C.horas({ t0: 0, ahora: 2.2 * H }), { h: 2, raro: false });
  assert.deepEqual(C.horas({ t0: 0, ahora: 60000 }), { h: 0.5, raro: false });
  assert.equal(C.horas({ t0: 5 * H, ahora: 0 }).h, 0.5);
});
test("horas: una sesión que se quedó abierta días no cuenta esos días", () => {
  assert.deepEqual(C.horas({ t0: 0, ahora: 72 * H, ms: 3 * H, plan: 120 }), { h: 3, raro: true });
  assert.deepEqual(C.horas({ t0: 0, ahora: 72 * H, plan: 120 }), { h: 2, raro: true });
  assert.deepEqual(C.horas({ t0: 0, ahora: 72 * H }), { h: 3, raro: true });
});
test("avisos: solo lo que está a medias", () => {
  assert.deepEqual(C.avisos({}), []);
  const A = C.avisos({ ocupado: true, combate: true, tiradas: 2 });
  assert.equal(A.length, 3);
  assert.match(A[0], /respuesta/); assert.match(A[1], /combate/); assert.match(A[2], /2 tiradas/);
  assert.match(C.avisos({ tiradas: 1 })[0], /1 tirada /);
});
const di = (M) => { const P = []; const f = (p) => { P.push(p); return Promise.resolve(M.shift()); }; f.P = P; return f; };
test("resumir: una parte, un solo encargo", async () => {
  const f = di([{ text: " Llegaron al faro. " }]), pasos = [];
  assert.deepEqual(await C.resumir(["uno"], f, (t) => pasos.push(t)), { texto: "Llegaron al faro.", completo: true, err: "" });
  assert.equal(f.P.length, 1); assert.match(f.P[0], /uno/); assert.equal(pasos.length, 1);
});
test("resumir: varias partes se juntan y se cuenta el avance", async () => {
  const f = di([{ text: "A" }, { text: "B" }, { text: "A y B" }]), pasos = [];
  assert.deepEqual(await C.resumir(["x", "y"], f, (t) => pasos.push(t)), { texto: "A y B", completo: true, err: "" });
  assert.match(pasos[1], /parte 2 de 2/); assert.equal(pasos.length, 3); assert.match(f.P[2], /A\nB/);
});
test("resumir: si falla a mitad conserva lo que hay y lo dice", async () => {
  const f = di([{ text: "A" }, { text: "medio", err: "network" }]);
  assert.deepEqual(await C.resumir(["x", "y", "z"], f), { texto: "A", completo: false, err: "network" });
  assert.equal(f.P.length, 2);
});
test("resumir: si falla la unión quedan las partes", async () => {
  const r = await C.resumir(["x", "y"], di([{ text: "A" }, { text: "B" }, { text: "", err: "lento" }]));
  assert.deepEqual(r, { texto: "A\nB", completo: true, err: "" });
});
test("resumir: respuesta vacía, excepción o nada que resumir no revientan", async () => {
  assert.deepEqual(await C.resumir(["x"], di([{ text: "" }])), { texto: "", completo: false, err: "empty_completion" });
  assert.deepEqual(await C.resumir(["x"], () => Promise.reject(new Error("no"))), { texto: "", completo: false, err: "upstream_error" });
  assert.deepEqual(await C.resumir([], di([])), { texto: "", completo: false, err: "" });
});
test("conLimite: corta la espera aunque la promesa no acabe nunca", async () => {
  let cortado = 0;
  assert.deepEqual(await C.conLimite(new Promise(() => {}), 10, () => cortado++), { text: "", err: "lento" });
  assert.equal(cortado, 1);
  assert.deepEqual(await C.conLimite(Promise.resolve({ text: "ok" }), 50, () => cortado++), { text: "ok" });
  await new Promise((r) => setTimeout(r, 70));
  assert.equal(cortado, 1);
});
