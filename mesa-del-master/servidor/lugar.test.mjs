import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../lugar.js";

const L = globalThis.LUGAR;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const nombres = ["Trasgo", "Lobo", "Lobo huargo", "Capitán bandido", "Rata gigante", "Zombi"];
const historia = () => ({
  chapters: [
    { id: "c1", title: "El faro viejo", map: "m1", read: "Llegáis al faro.", foes: "En la cueva esperan dos trasgos. En el muelle vigila un capitán bandido.", note: "" },
    { id: "c2", title: "La cripta", map: "m9", foes: "" },
  ],
  places: [
    { id: "p1", title: "Cueva", map: "m2", note: "", read: "Huele a humedad." },
    { id: "p2", title: "Muelle", map: "m3", note: "Aquí espera Calia." },
    { id: "p3", title: "Posada", map: null },
  ],
  npcs: [
    { id: "n1", name: "Calia", chap: "c1" },
    { id: "n2", name: "Yeva", chap: "c1", where: "Siempre en la posada" },
    { id: "n3", name: "Odo", follow: true },
    { id: "n4", name: "Calia la muerta", st: "muerto" },
    { id: "n5", name: "Mirel" },
  ],
});

test("la escena es el lugar cuyo mapa está en pantalla; si no, el capítulo; si no, nada", () => {
  const s = historia();
  assert.deepEqual(L.ahora(s, "m2", 0), { k: "p", o: s.places[0] });
  assert.deepEqual(L.ahora(s, "m1", 0), { k: "c", o: s.chapters[0] });
  assert.equal(L.ahora(s, "m77", 0).k, "c", "un mapa suelto deja el capítulo en curso");
  assert.equal(L.ahora(s, "m77", -1), null);
  assert.equal(L.ahora(null, "m2", 0), null);
});

test("lee cantidades y plurales, y no cuenta un lobo dentro de un lobo huargo", () => {
  assert.deepEqual(L.enTexto("Tres trasgos y 2 lobos huargos guardan la puerta.", nombres), [{ n: "Trasgo", q: 3 }, { n: "Lobo huargo", q: 2 }]);
  assert.deepEqual(L.enTexto("Un capitán bandido con cuatro ratas gigantes", nombres), [{ n: "Capitán bandido", q: 1 }, { n: "Rata gigante", q: 4 }]);
  assert.deepEqual(L.enTexto("", nombres), []);
});

test("lo que se niega no se propone", () => {
  assert.deepEqual(L.enTexto("Aquí no hay trasgos. Solo un lobo.", nombres), [{ n: "Lobo", q: 1 }]);
  assert.deepEqual(L.enTexto("Queda el rastro, sin lobos a la vista.", nombres), []);
});

test("sin combate guardado propone solo lo que el texto sitúa en ese lugar", () => {
  const s = historia();
  assert.deepEqual(L.combate(s, L.ahora(s, "m2", 0), 0, nombres), { L: [{ n: "Trasgo", q: 2 }], de: "texto", hecho: false });
  assert.deepEqual(L.combate(s, L.ahora(s, "m3", 0), 0, nombres).L, [{ n: "Capitán bandido", q: 1 }]);
});

test("el combate guardado manda sobre el texto, y guardarlo vacío quiere decir que no hay", () => {
  const s = historia();
  s.places[0].enc = [{ n: "Zombi", q: 4 }, { n: "Borrado", q: 2 }];
  s.places[0].encT = 5;
  assert.deepEqual(L.combate(s, L.ahora(s, "m2", 0), 0, nombres), { L: [{ n: "Zombi", q: 4 }], de: "guardado", hecho: true, faltan: ["Borrado"] });
  s.places[0].enc = [];
  assert.deepEqual(L.combate(s, L.ahora(s, "m2", 0), 0, nombres).L, []);
});

test("limpia lo guardado: sin nombre, repetidos, cantidades raras y listas largas", () => {
  assert.deepEqual(L.limpia([{ n: " Lobo ", q: "3" }, { n: "Lobo", q: 1 }, { n: "" }, null, { n: "Zombi", q: 900 }, { n: "Trasgo", q: -2 }]),
    [{ n: "Lobo", q: 4 }, { n: "Zombi", q: 12 }, { n: "Trasgo", q: 1 }]);
  assert.deepEqual(L.limpia("x"), []);
  assert.equal(L.limpia(Array.from({ length: 30 }, (_, i) => ({ n: "c" + i, q: 1 }))).length, 6);
});

test("la gente se separa en quien está en el lugar y el resto del capítulo", () => {
  const s = historia(), cap = ["n1", "n2"];
  assert.deepEqual(L.gente(s, L.ahora(s, "m3", 0), cap, []), { aqui: ["n1"], resto: ["n2"] });
  assert.deepEqual(L.gente(s, { k: "p", o: s.places[2] }, cap, []), { aqui: ["n2"], resto: ["n1"] });
  assert.deepEqual(L.gente(s, L.ahora(s, "m2", 0), cap, ["n5", "n4"]), { aqui: ["n5"], resto: ["n1", "n2"] }, "quien tiene figura en el mapa está aquí, salvo los muertos");
  assert.deepEqual(L.gente(s, L.ahora(s, "m1", 0), cap, []), { aqui: ["n1", "n2"], resto: [] }, "en la escena del capítulo están todos");
});

test("no cambia la historia", () => {
  const s = historia(), antes = JSON.stringify(s), a = L.ahora(s, "m2", 0);
  L.combate(s, a, 0, nombres); L.gente(s, a, ["n1"], []);
  assert.equal(JSON.stringify(s), antes);
});

test("el resumen se lee como una lista", () => {
  assert.equal(L.resumen([{ n: "Trasgo", q: 3 }, { n: "Lobo", q: 1 }]), "3 × Trasgo, Lobo");
});

test("la página carga el módulo y, al cambiar de escena, abre el panel con la escena", () => {
  assert.match(html, /<script src="lugar\.js\?v=\d+">/);
  assert.match(html, /function sceneGo\(id\)\{[\s\S]{0,700}?mesaLeft="lado"/);
  assert.doesNotMatch(html, /Lugares con texto preparado/);
});

test("al cerrar el editor el foco vuelve al botón que se ve, y Narración solo enseña el combate si lo hay", () => {
  assert.match(html, /function lgCierra\(\)\{[^\n]*offsetWidth/);
  assert.match(html, /if\(!x\.L\.length&&!todo\)return""/);
});
