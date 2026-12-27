import test from "node:test";
import assert from "node:assert/strict";
import "../lazos.js";
import "../recursos.js";
const L = globalThis.LAZOS, REC = globalThis.RECURSOS;
const P = [{ id: "a", name: "Vesna", bio: "Creció en un faro. Secreto: vendió a su hermana." }, { id: "b", name: "Brann" }, { id: "c", name: "Lía" }];

test("hasta cuatro personajes se emparejan todos; con más, cada uno tiene al menos dos lazos", () => {
  assert.deepEqual(L.parejas(["a"], []), []);
  assert.deepEqual(L.parejas(["a", "b", "c"], []), [["a", "b"], ["a", "c"], ["b", "c"]]);
  assert.equal(L.parejas(["a", "b", "c", "d"], []).length, 6);
  const S = L.parejas(["a", "b", "c", "d", "e", "f"], []);
  assert.equal(S.length, 6);
  for (const x of "abcdef") assert.equal(S.filter((p) => p.includes(x)).length, 2, x);
});

test("un lazo ya escrito se conserva aunque cambie el grupo, y no se repite del revés", () => {
  const S = L.parejas(["a", "b", "c", "d", "e"], [{ a: "d", b: "a", t: "Primos." }]);
  assert.equal(S.filter((p) => p.includes("a") && p.includes("d")).length, 1);
  for (const x of "abcde") assert.ok(S.filter((p) => p.includes(x)).length >= 2, x);
  assert.equal(L.busca([{ a: "d", b: "a", t: "Primos." }], "a", "d"), "Primos.");
  assert.equal(L.busca([], "a", "d"), "");
});

test("limpia: fuera lo roto, lo vacío, lo repetido y uno consigo mismo", () => {
  assert.deepEqual(L.limpia([{ a: "a", b: "b", t: " Se  salvaron\nen el río. " }, { a: "b", b: "a", t: "Otra" }, { a: "a", b: "a", t: "x" }, { a: "a", b: "c", t: "" }, null, { a: 3, b: "c", t: "x" }]), [{ a: "a", b: "b", t: "Se salvaron en el río." }]);
  assert.deepEqual(L.limpia("no"), []);
  assert.ok(L.limpia([{ a: "a", b: "b", t: "x".repeat(900) }])[0].t.length <= 240);
});

test("pon cambia, añade o quita sin tocar la lista que recibe", () => {
  const A = [{ a: "a", b: "b", t: "Primos." }], B = L.pon(A, "b", "a", "Rivales.");
  assert.deepEqual(B, [{ a: "a", b: "b", t: "Rivales." }]);
  assert.equal(A[0].t, "Primos.");
  assert.deepEqual(L.pon(A, "a", "b", " "), []);
  assert.equal(L.pon(A, "a", "c", "Viajan juntas.").length, 2);
});

test("cada personaje recibe solo sus lazos, con el nombre del otro", () => {
  const T = [{ a: "a", b: "b", t: "Primos." }, { a: "b", b: "c", t: "Rivales." }, { a: "a", b: "z", t: "Se fue." }];
  assert.deepEqual(L.de("a", T, P), [{ n: "Brann", t: "Primos." }]);
  assert.deepEqual(L.de("b", T, P), [{ n: "Vesna", t: "Primos." }, { n: "Lía", t: "Rivales." }]);
});

test("el encargo pide solo lo que falta, respeta los límites y prohíbe contar secretos", () => {
  const t = L.encargo(P, { pre: ["a"], par: [["a", "b"]] }, { titulo: "La mina", limites: "Sin arañas", hechos: ["Vesna y Lía: primas."] });
  for (const x of ["Vesna", "Brann", "La mina", "Sin arañas", "Vesna y Lía: primas.", "faro"]) assert.ok(t.includes(x), x);
  assert.match(t, /LAZOS QUE FALTAN:\n- Vesna y Brann(?!\n-)/);
  assert.match(t, /PRESENTACIONES QUE FALTAN: Vesna(?!, )/);
  assert.match(t, /secreto/i);
  assert.ok(!/undefined|null/.test(L.encargo([{ id: "a" }], { pre: [], par: [] }, null)));
});

test("lee la respuesta por nombres, en cualquier orden, y descarta lo que no se pidió", () => {
  const F = { pre: ["a"], par: [["a", "b"]] };
  const r = L.lee({ lazos: [{ a: "brann", b: "VESNA", t: "Se deben la vida." }, { a: "Vesna", b: "Lía", t: "No pedido." }, { a: "Vesna", b: "Nadie", t: "x" }], presentaciones: [{ n: "vesna", t: "Soy Vesna." }, { n: "Brann", t: "No pedido." }] }, P, F);
  assert.deepEqual(r, { pre: { a: "Soy Vesna." }, par: [{ a: "a", b: "b", t: "Se deben la vida." }] });
  assert.equal(L.lee({}, P, F), null);
  assert.equal(L.lee(null, P, F), null);
});

test("la presentación y los lazos viajan al móvil con los recursos, saneados", () => {
  const r = REC.limpia({ pre: "Soy <b>Vesna</b>.", laz: [{ n: "Brann", t: "Primos." }, { n: "", t: "x" }, 7] });
  assert.equal(r.pre, "Soy bVesna/b.");
  assert.deepEqual(r.laz, [{ n: "Brann", t: "Primos." }]);
  const v = REC.limpia({ pre: 3, laz: "no" });
  assert.ok(!("pre" in v) && !("laz" in v));
});
