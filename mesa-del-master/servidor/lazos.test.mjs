import test from "node:test";
import assert from "node:assert/strict";
import "../lazos.js";
import "../recursos.js";
const L = globalThis.LAZOS, REC = globalThis.RECURSOS;
const P = [{ id: "a", name: "Vesna", bio: "Creció en un faro. Secreto: vendió a su hermana." }, { id: "b", name: "Brann" }, { id: "c", name: "Lía" }];

test("todos los personajes de la historia se conocen: salen todas las parejas, sin repetir", () => {
  assert.deepEqual(L.parejas(["a"]), []);
  assert.deepEqual(L.parejas(["a", "b", "c"]), [["a", "b"], ["a", "c"], ["b", "c"]]);
  const S = L.parejas(["a", "b", "c", "d", "e", "f"]);
  assert.equal(S.length, 15);
  for (const x of "abcdef") assert.equal(S.filter((p) => p.includes(x)).length, 5, x);
});

test("un grupo grande no pierde lazos al guardar ni al enviarlos al móvil", () => {
  const ids = Array.from({ length: 12 }, (_, i) => "p" + i), T = L.parejas(ids).map(([a, b]) => ({ a, b, t: "Se conocen." }));
  assert.equal(L.limpia(T).length, 66);
  assert.equal(REC.limpia({ laz: L.de("p0", T, ids.map((id) => ({ id, name: id }))) }).laz.length, 11);
  assert.equal(L.busca([{ a: "d", b: "a", t: "Primos." }], "a", "d"), "Primos.");
  assert.equal(L.busca([], "a", "d"), "");
});

test("los lazos parten del comienzo de la historia que conocen los jugadores", () => {
  const F = { pre: [], par: [["a", "b"]] };
  const t = L.encargo(P, F, { titulo: "La mina", desc: "El alcalde es el culpable.", inicio: "Una riada os deja en la posada.", hechos: [] });
  assert.match(t, /CÓMO EMPIEZA LA HISTORIA[^\n]*\nUna riada os deja en la posada\./);
  assert.match(t, /comienzo/i);
  assert.ok(!t.includes("El alcalde es el culpable"), "con un comienzo para jugadores, la sinopsis del máster no hace falta");
  assert.ok(L.encargo(P, F, { titulo: "La mina", desc: "Una mina se inunda." }).includes("Una mina se inunda."));
});

test("si el prólogo ya se ha jugado, lo que pasó en él manda", () => {
  const t = L.encargo(P, { pre: [], par: [["a", "b"]] }, { prologo: ["Vesna y Brann salvaron el molino."] });
  assert.match(t, /PRÓLOGO YA JUGADO[^\n]*\n- Vesna y Brann salvaron el molino\./);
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
