import { test } from "node:test";
import assert from "node:assert/strict";
import "../dirigir.js";

const D = globalThis.DIRIGIR;

test("las vistas de juego son la mesa, el mapa, el combate y el máster IA", () => {
  ["mesa", "mapa", "combate", "ia", "#mesa", "#ia"].forEach((h) => assert.equal(D.esJuego(h), true, h));
  ["panel", "historia", "historias", "personajes", "mapas", "ajustes", "", null, "mapa-completo"].forEach((h) => assert.equal(D.esJuego(h), false, String(h)));
});

test("«mapas» abre el mapa en modo taller y lo demás se queda como está", () => {
  assert.deepEqual(D.ruta("mapas"), { tab: "mapa", taller: true });
  assert.deepEqual(D.ruta("#mapas"), { tab: "mapa", taller: true });
  assert.deepEqual(D.ruta("mapa"), { tab: "mapa", taller: false });
  assert.deepEqual(D.ruta("historia"), { tab: "historia", taller: false });
  assert.deepEqual(D.ruta(""), { tab: "", taller: false });
});

test("el grupo lleva PG y los estados que tiene en el combate", () => {
  const party = [{ id: "a", name: "Brenna", hp: 10, max: 24 }, { id: "b", name: "", hp: 0, max: 8 }];
  const combate = [{ pcId: "a", conds: ["Envenenado", "Derribado"] }, { name: "Trasgo", conds: ["Asustado"] }];
  assert.deepEqual(D.grupo(party, combate), [
    { id: "a", n: "Brenna", hp: 10, max: 24, estados: ["Envenenado", "Derribado"] },
    { id: "b", n: "Sin nombre", hp: 0, max: 8, estados: [] },
  ]);
  assert.deepEqual(D.grupo(null, null), []);
});

test("los PG raros no rompen la barra", () => {
  const g = D.grupo([{ id: "x", name: "X", hp: "7", max: "abc" }, { id: "y", name: "Y", hp: -3, max: 5 }], []);
  assert.equal(g[0].hp, 7);
  assert.equal(g[0].max, 0);
  assert.equal(g[1].hp, 0);
  assert.equal(D.pct(g[0]), 0);
  assert.equal(D.pct({ hp: 5, max: 10 }), 50);
  assert.equal(D.pct({ hp: 15, max: 10 }), 100);
});

test("solo las misiones abiertas, con quien las encarga", () => {
  const q = [{ title: "Sellar el pozo", st: "abierta", giver: "Mara" }, { title: "Vieja", st: "hecha" }, { title: "", st: "abierta" }, { title: "Rescate", st: "abierta" }];
  assert.deepEqual(D.misiones(q), [{ t: "Sellar el pozo", de: "Mara" }, { t: "Rescate", de: "" }]);
  assert.deepEqual(D.misiones(undefined), []);
});
