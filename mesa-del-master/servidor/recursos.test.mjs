import { test } from "node:test";
import assert from "node:assert/strict";
import "../recursos.js";

const REC = globalThis.RECURSOS;

test("cansancio: el efecto de cada nivel según el SRD 5.2.1", () => {
  assert.equal(REC.cansancio(0), "");
  assert.equal(REC.cansancio(1), "Nivel 1: −2 a las pruebas con d20 y 1,5 m menos de velocidad. Un descanso largo quita un nivel.");
  assert.equal(REC.cansancio(3), "Nivel 3: −6 a las pruebas con d20 y 4,5 m menos de velocidad. Un descanso largo quita un nivel.");
  assert.equal(REC.cansancio(6), "Nivel 6: el personaje muere.");
  assert.equal(REC.cansancio(9), "Nivel 6: el personaje muere.");
});

test("cuándo se usa: por el tiempo de lanzamiento o por el texto del rasgo", () => {
  assert.equal(REC.cuando("Acción"), "accion");
  assert.equal(REC.cuando("Acción o ritual"), "accion");
  assert.equal(REC.cuando("Acción adicional"), "adicional");
  assert.equal(REC.cuando("Como acción adicional entras en furia"), "adicional");
  assert.equal(REC.cuando("Reacción, que llevas a cabo cuando caigas"), "reaccion");
  assert.equal(REC.cuando("1 minuto o un ritual"), "fuera");
  assert.equal(REC.cuando("10 minutos"), "fuera");
  assert.equal(REC.cuando("Sin armadura, tu CA base es 10 + DES + CON"), "siempre");
  assert.equal(REC.cuando(null), "siempre");
});

test("limpia: deja solo lo que se enseña y lo acota", () => {
  const r = REC.limpia({
    px: { niv: 3, px: 1200, sig: 2700 }, cans: 9, pg: [20, 24], dg: [2, 3, 10],
    esp: [[1, 4], [5, 2], "x"], ras: [{ n: "Furia", q: 9, max: 3, d: "l", t: "acción adicional; <b>+2</b>" }, { n: "" }],
    pas: ["Ataque extra: dos ataques", 7], moch: [{ n: "Poción de curación", c: 2, u: "Acción" }, { n: "Cuerda", c: null }, { n: "<x>", c: -4 }],
    raro: "fuera",
  });
  assert.deepEqual(r, {
    px: { niv: 3, px: 1200, sig: 2700 }, cans: 6, pg: [20, 24], dg: [2, 3, 10],
    esp: [[1, 4], [2, 2], [0, 0]], ras: [{ n: "Furia", q: 3, max: 3, d: "l", t: "acción adicional; b+2/b" }],
    pas: ["Ataque extra: dos ataques"], moch: [{ n: "Poción de curación", c: 2, u: "Acción" }, { n: "Cuerda", c: null, u: "" }, { n: "x", c: 0, u: "" }],
  });
  assert.equal(REC.limpia("no"), null);
});

test("todos: un mapa por nombre del personaje, en minúsculas y con tope", () => {
  const m = {};
  for (let i = 0; i < 20; i++) m["Pj " + i] = { cans: 1 };
  const t = REC.todos(m);
  assert.equal(Object.keys(t).length, 12);
  assert.ok(t["pj 0"]);
  assert.deepEqual(REC.todos(null), {});
});

test("gasta: quita uno de la mochila si queda, y dice cuántos quedan", () => {
  const r = REC.limpia({ moch: [{ n: "Poción de curación", c: 1 }, { n: "Cuerda", c: null }] });
  const a = REC.gasta(r, "poción de curación");
  assert.deepEqual(a.obj, { n: "Poción de curación", c: 0, u: "" });
  assert.equal(r.moch[0].c, 1, "no cambia el original");
  assert.equal(REC.gasta(a.rec, "Poción de curación"), null, "ya no queda");
  assert.equal(REC.gasta(r, "Cuerda"), null, "sin cantidad no se gasta");
  assert.equal(REC.gasta(r, "Espada"), null);
  assert.equal(REC.gasta(null, "Cuerda"), null);
});
