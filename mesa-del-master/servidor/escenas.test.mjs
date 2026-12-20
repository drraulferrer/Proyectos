import { test } from "node:test";
import assert from "node:assert/strict";
import "../escenas.js";

const E = globalThis.ESCENAS;

const historia = () => ({
  chapters: [
    { id: "c1", title: "La posada del Ciervo", note: "Mara pide ayuda.", foes: "", leer: "" },
    { id: "c2", title: "El pozo del culto", note: "Bajada al pozo.", foes: "Cuatro trasgos y un Lobo huargo vigilan.", leer: "Huele a azufre.", checks: "Atletismo CD 12 para bajar." },
  ],
  npcs: [
    { id: "n1", name: "Mara", role: "Posadera" },
    { id: "n2", name: "Dorn", role: "Acólito", chap: "c2" },
    { id: "n3", name: "Tomás", role: "Herrero" },
    { id: "n4", name: "Ana", role: "Muerta", st: "muerto", chap: "c2" },
  ],
  mons: [["Trasgo"], ["Lobo huargo"], ["Lobo"], ["Dragón rojo"]],
  items: [
    { id: "o1", n: "Llave de hierro", d: "En el pozo del culto" },
    { id: "o2", n: "Amuleto de azufre", d: "" },
    { id: "o3", n: "Espada larga +1", d: "La lleva Dorn" },
  ],
});

test("los PNJ de una escena son los asignados y los que nombra su texto, nunca los muertos", () => {
  const s = historia();
  assert.deepEqual(E.deCapitulo(s.chapters[0], s).pnj, ["n1"]);
  assert.deepEqual(E.deCapitulo(s.chapters[1], s).pnj, ["n2"]);
});

test("las criaturas salen del texto del capítulo, en plural también, y un nombre largo tapa al corto", () => {
  const s = historia();
  assert.deepEqual(E.deCapitulo(s.chapters[1], s).criaturas, ["Trasgo", "Lobo huargo"]);
  assert.deepEqual(E.deCapitulo(s.chapters[0], s).criaturas, []);
});

test("los objetos salen por su nombre en el texto o porque su sitio nombra el capítulo", () => {
  const s = historia();
  assert.deepEqual(E.deCapitulo(s.chapters[1], s).objetos, ["o1"]);
  s.chapters[1].leer = "En el altar brilla un Amuleto de azufre.";
  assert.deepEqual(E.deCapitulo(s.chapters[1], s).objetos, ["o1", "o2"]);
});

test("sin datos no se rompe", () => {
  assert.deepEqual(E.deCapitulo(null, null), { pnj: [], criaturas: [], objetos: [], lugares: [], misiones: [] });
  assert.deepEqual(E.deCapitulo({ id: "x", title: "" }, {}), { pnj: [], criaturas: [], objetos: [], lugares: [], misiones: [] });
});

test("las mayúsculas y las tildes no importan, pero sí los límites de palabra", () => {
  const s = { chapters: [], npcs: [{ id: "a", name: "Ana" }, { id: "b", name: "Tomás" }], mons: [["Orco"]], items: [] };
  const c = { id: "c", title: "x", note: "TOMAS y la anaconda vieron a los orcos." };
  const r = E.deCapitulo(c, s);
  assert.deepEqual(r.pnj, ["b"]);
  assert.deepEqual(r.criaturas, ["Orco"]);
});

test("la escena reúne sus lugares: el que comparte mapa, el que lleva su nombre y los que nombra el texto", () => {
  const s = historia();
  s.chapters[1].map = "m2";
  s.places = [{ id: "l1", title: "El pozo del culto" }, { id: "l2", title: "Galería inundada", map: "m2" }, { id: "l3", title: "Posada del Ciervo" }, { id: "l4", title: "Torre", map: null }];
  assert.deepEqual(E.deCapitulo(s.chapters[1], s).lugares, ["l1", "l2"]);
  assert.deepEqual(E.deCapitulo(s.chapters[0], s).lugares, ["l3"]);
});

test("la escena reúne las misiones que nombra y las que encarga su gente, si siguen abiertas", () => {
  const s = historia();
  s.quests = [{ id: "q1", title: "Cerrar el pozo", giver: "Mara", st: "abierta" }, { id: "q2", title: "Otra", giver: "Mara", st: "hecha" }, { id: "q3", title: "Pide ayuda", giver: "", st: "abierta" }, { id: "q4", title: "Lejos", giver: "Nadie", st: "abierta" }];
  assert.deepEqual(E.deCapitulo(s.chapters[0], s).misiones, ["q1", "q3"]);
});

test("una historia sin lugares ni misiones no falla", () => {
  const s = historia();
  assert.deepEqual(E.deCapitulo(s.chapters[0], s).lugares, []);
  assert.deepEqual(E.deCapitulo(null, s).misiones, []);
});

/* ---- qué mapa toca ahora y cuál viene después ---- */
const aventura = () => ({
  chapters: [
    { id: "c1", title: "La llegada", note: "Se conocen en la Posada del Ciervo y bajan al Molino viejo.", st: "curso", map: "mp" },
    { id: "c2", title: "El pozo", note: "Bajan al Pozo del culto.", st: "pend" },
    { id: "c3", title: "El final", note: "La huida.", st: "pend", mapHint: "un puente" },
  ],
  places: [
    { id: "p1", title: "Molino viejo", map: "mm" },
    { id: "p2", title: "Posada del Ciervo", map: "mp" },
    { id: "p3", title: "Pozo del culto", map: null },
  ],
});
const MAPAS = [{ id: "mp", name: "Posada" }, { id: "mm", name: "Molino" }, { id: "mx", name: "Bosque" }];
const toca = (s, cap = 0, x = {}) => E.mapas(s, { maps: MAPAS, cap, ...x });

test("sin nada narrado toca el mapa del capítulo y después el otro lugar de su texto", () => {
  const r = toca(aventura());
  assert.deepEqual([r.ahora.map, r.ahora.n, r.ahora.cap], ["mp", "Posada", "c1"]);
  assert.deepEqual([r.sig.map, r.sig.n, r.sig.cap], ["mm", "Molino", "c1"]);
});

test("cuando la historia llega al último lugar del capítulo, el siguiente es del capítulo que viene", () => {
  const s = { ...aventura(), esc: { m: "mm", c: "c1", v: ["mp", "mm"] } }, r = toca(s);
  assert.equal(r.ahora.map, "mm");
  assert.deepEqual([r.sig.map, r.sig.n, r.sig.cap, r.sig.id], [null, "Pozo del culto", "c2", "p3"]);
});

test("un desvío no previsto no pierde el hilo: el siguiente es lo que falta por visitar", () => {
  const s = { ...aventura(), esc: { m: "mx", c: "c1", v: ["mp", "mx"] } }, r = toca(s);
  assert.deepEqual([r.ahora.map, r.ahora.n], ["mx", "Bosque"]);
  assert.equal(r.sig.map, "mm");
});

test("si la narración se adelanta a otro capítulo, se sigue desde allí", () => {
  const s = aventura(); s.places[2].map = "mx"; s.esc = { m: "mx", c: "c1", v: ["mp", "mx"] };
  const r = toca(s);
  assert.deepEqual([r.ahora.map, r.ahora.cap], ["mx", "c2"]);
  assert.deepEqual([r.sig.id, r.sig.cap, r.sig.tipo], ["c3", "c3", "c"]);
});

test("al cambiar de capítulo manda su mapa, y al final no queda siguiente", () => {
  const s = { ...aventura(), esc: { m: "mm", c: "c1", v: ["mm"] } };
  assert.equal(toca(s, 1).ahora.id, "p3");
  const f = toca(s, 2);
  assert.deepEqual([f.ahora.id, f.sig], ["c3", null]);
});

test("un mapa borrado no se ofrece y una historia vacía no falla", () => {
  const s = aventura(); s.chapters[0].map = "roto"; s.places[1].map = "roto";
  assert.equal(toca(s).ahora.map, null);
  assert.deepEqual(E.mapas({}, {}), { ahora: null, sig: null });
  assert.deepEqual(E.mapas(null), { ahora: null, sig: null });
  assert.equal(toca({ chapters: [], esc: { m: "mx", c: "" } }, -1).ahora.map, "mx");
});

test("un capítulo ya hecho no vuelve como siguiente", () => {
  const s = aventura(); s.chapters[1].st = "hecho"; s.esc = { m: "mm", c: "c1", v: ["mp", "mm"] };
  assert.equal(toca(s).sig.id, "c3");
});

test("narrado: el lugar al que se llega, no el que solo se menciona", () => {
  const P = aventura().places, id = (t) => (E.narrado(t, P) || {}).id;
  assert.equal(id("Tras una hora llegáis al molino viejo. Cruje."), "p1");
  assert.equal(id("Entráis en la Posada del Ciervo."), "p2");
  assert.equal(id("Salís de la Posada del Ciervo y llegáis al Molino viejo."), "p1");
  assert.equal(id("El posadero habla del Molino viejo."), undefined);
  assert.equal(id("Si llegáis al Molino viejo de noche, cuidado. ¿Entráis en la Posada del Ciervo?"), undefined);
  assert.equal(id(null), undefined);
});

test("visitar apunta el mapa y empieza de cero al cambiar de capítulo", () => {
  assert.deepEqual(E.visitar(null, "mp", "c1"), { m: "mp", c: "c1", v: ["mp"] });
  assert.deepEqual(E.visitar({ m: "mp", c: "c1", v: ["mp"] }, "mm", "c1"), { m: "mm", c: "c1", v: ["mp", "mm"] });
  assert.deepEqual(E.visitar({ m: "mm", c: "c1", v: ["mp", "mm"] }, "mx", "c2"), { m: "mx", c: "c2", v: ["mx"] });
});
