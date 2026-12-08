import { test } from "node:test";
import assert from "node:assert/strict";
import "../libro.js";

const L = globalThis.LIBRO;

test("limpiar quita las marcas del panel y la línea de estado, y deja la prosa", () => {
  assert.equal(L.limpiar("Entráis. [MAPA: Cripta]\nHace frío. [TIRADA: Lía|Sigilo|12]\nEstado: Goblin 3/7"), "Entráis.\nHace frío.");
  assert.equal(L.limpiar(null), "");
});

test("entradas une archivo y registro vivo y apunta los mapas que nombra cada una", () => {
  const E = L.entradas([{ r: "a", t: "Llegáis. [MAPA: Posada del Ciervo]" }, { r: "u", t: "Entramos" }], [{ r: "a", t: "Bajáis. [mapa: Cripta ]" }, { r: "a", t: "" }, null]);
  assert.equal(E.length, 3);
  assert.deepEqual(E[0].maps, ["Posada del Ciervo"]);
  assert.deepEqual(E[2].maps, ["Cripta"]);
  assert.equal(E[0].t, "Llegáis.");
});

test("trozos reparte sin pasar del tope y sin partir una entrada", () => {
  const E = L.entradas([], [{ r: "a", t: "a".repeat(600) + " [MAPA: Uno]" }, { r: "u", t: "b".repeat(300) }, { r: "a", t: "c".repeat(600) + " [MAPA: Dos]" }, { r: "a", t: "d".repeat(100) }]);
  const T = L.trozos(E, 1000);
  assert.equal(T.length, 2);
  assert.deepEqual(T.map((x) => x.e.length), [2, 2]);
  assert.deepEqual(T[0].maps, ["Uno"]);
  assert.deepEqual(T[1].maps, ["Dos"]);
  assert.deepEqual(L.trozos([], 1000), []);
});

test("el encargo lleva el título, el hilo, lo anterior y el tramo, y pide título y prosa", () => {
  const E = L.entradas([], [{ r: "a", t: "La niebla cubre el vado." }, { r: "u", t: "Lía avanza con la linterna." }]);
  const p = L.prompt({ title: "El Farol Verde", system: "D&D 5.5", premise: "Un faro que no debería arder.", grupo: ["Lía, elfa exploradora"], hilo: ["El vado", "La torre"], previo: "Así acabó la noche.", trozo: L.trozos(E, 9000)[0], n: 2, total: 5 });
  for (const x of ["El Farol Verde", "El vado", "La torre", "Así acabó la noche.", "La niebla cubre el vado.", "Lía avanza con la linterna.", "TÍTULO:", "2 de 5", "Lía, elfa exploradora"]) assert.ok(p.includes(x), x);
});

test("leer separa el título de la prosa y aguanta una respuesta sin título", () => {
  assert.deepEqual(L.leer("TÍTULO: La niebla del vado\n\nCaía la tarde.\n\nNadie habló.", 3), { t: "La niebla del vado", x: "Caía la tarde.\n\nNadie habló." });
  assert.deepEqual(L.leer("**Título:** «El pozo»\nBajaron.", 3), { t: "El pozo", x: "Bajaron." });
  assert.deepEqual(L.leer("Bajaron sin luz.", 3), { t: "Parte 3", x: "Bajaron sin luz." });
});

test("sinIA monta la parte con lo que narró el máster, sin las intervenciones de la mesa", () => {
  const E = L.entradas([], [{ r: "a", t: "Llueve." }, { r: "u", t: "Corremos" }, { r: "a", t: "El puente cruje." }]);
  assert.deepEqual(L.sinIA(L.trozos(E, 9000)[0], 1), { t: "Parte 1", x: "Llueve.\n\nEl puente cruje." });
});

test("la rejilla agrupa casillas para no pasar de doce cuadrantes por lado y los nombra con letra y número", () => {
  const r = L.rejilla({ w: 2100, h: 1400, cell: 70, ox: 0, oy: 0 });
  assert.equal(r.paso, 3);
  assert.equal(r.X.length, 10);
  assert.equal(r.Y.length, 7);
  assert.equal(r.X[0].t, "A");
  assert.equal(r.X[9].t, "J");
  assert.equal(r.Y[6].t, "7");
  assert.equal(r.lado, 210);
  const p = L.rejilla({ w: 700, h: 700, cell: 70 });
  assert.equal(p.paso, 1);
  assert.equal(p.X.length, 10);
  assert.equal(L.rejilla({ w: 0, h: 10, cell: 70 }), null);
});

test("el mapa con cuadrantes es un SVG con la imagen, las líneas y los rótulos, y escapa lo que no es suyo", () => {
  const s = L.svg({ name: 'Cripta "vieja"', w: 700, h: 700, cell: 70 }, 'data:image/jpeg;base64,AAAA"><script>');
  assert.ok(s.startsWith("<svg"));
  assert.ok(s.includes("<image"));
  assert.ok(!s.includes("<script>"));
  assert.ok(s.includes(">A<") && s.includes(">J<") && s.includes(">10<"));
  assert.ok(L.svg({ name: "Sin imagen", w: 700, h: 700, cell: 70 }, "").includes("<rect"));
});

test("el libro sale con portada, hilo, partes ilustradas con su mapa y un atlas con cuadrantes", () => {
  const libro = { id: "b1", title: "El Farol <Verde>", system: "D&D 5.5", d: "2026-12-08", grupo: ["Lía, elfa"], hilo: [{ t: "El vado", st: "hecho" }, { t: "La torre", st: "curso" }],
    secs: [{ t: "La niebla", x: "Caía la tarde.\n\nNadie habló.", maps: ["m1"] }, { t: "El pozo", x: "Bajaron.", maps: [] }],
    maps: [{ id: "m1", name: "Vado de Junquera", src: "data:image/jpeg;base64,AAAA", w: 700, h: 700, cell: 70, read: "Un vado ancho." }] };
  const h = L.html(libro);
  assert.ok(h.includes("El Farol &lt;Verde&gt;"));
  assert.ok(!h.includes("<Verde>"));
  assert.ok(h.includes("<p>Caía la tarde.</p><p>Nadie habló.</p>"));
  assert.ok(h.includes("lb-ilus"));
  assert.equal(h.split("lb-ilus").length - 1, 1);
  assert.ok(h.includes("Atlas"));
  assert.ok(h.includes("<svg"));
  assert.ok(h.includes("Un vado ancho."));
  assert.ok(h.includes("El vado") && h.includes("La torre"));
});

test("un libro sin mapas no lleva atlas, y la ficha resume lo que hay en la biblioteca", () => {
  const libro = { id: "b2", sid: "s1", title: "Corto", d: "2026-12-08", ia: true, secs: [{ t: "Uno", x: "Texto.", maps: [] }], maps: [] };
  assert.ok(!L.html(libro).includes("Atlas"));
  assert.deepEqual(L.ficha(libro), { id: "b2", sid: "s1", title: "Corto", d: "2026-12-08", partes: 1, mapas: 0, ia: true });
  assert.equal(L.ficha(null), null);
  assert.equal(L.ficha({ id: "x" }), null);
});
