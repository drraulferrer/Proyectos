import { test } from "node:test";
import assert from "node:assert/strict";
import "../mesa-tv.js";

const M = globalThis.MESATV;

const lista = [
  { id: "a", name: "Brenna", pc: true, hp: 0, max: 24, init: 18 },
  { id: "b", name: "Trasgo", pc: false, hp: 3, max: 7, init: 15 },
  { id: "c", name: "Lobo", pc: false, hp: 11, max: 11, init: 12 },
  { id: "d", name: "Cobarde", pc: false, hp: 5, max: 5, init: 10, fled: true },
  { id: "e", name: "Aldeana", pc: false, ally: true, hp: 4, max: 4, init: null },
  { id: "f", name: "Esqueleto", pc: false, hp: 0, max: 13, init: 8 },
];

test("sin combate empezado no hay franja de turnos", () => {
  assert.equal(M.turnos(lista, "a", 0), null);
  assert.equal(M.turnos([], "a", 3), null);
  assert.equal(M.turnos(null, null, 2), null);
});

test("la franja sigue el orden, marca el turno y no enseña los PG", () => {
  const t = M.turnos(lista, "b", 2);
  assert.deepEqual(t.map((x) => x.n), ["Brenna", "Trasgo", "Lobo", "Esqueleto", "Aldeana"]);
  assert.equal(t.filter((x) => x.ahora).length, 1);
  assert.equal(t[1].ahora, true);
  const texto = JSON.stringify(t);
  assert.doesNotMatch(texto, /\b(3|7|11|13)\b/, "ningún PG ni máximo de monstruo");
  assert.ok(t.every((x) => !("hp" in x) && !("max" in x)));
});

test("los monstruos llevan una banda de estado y quien huye desaparece", () => {
  const t = M.turnos(lista, "b", 2);
  const por = Object.fromEntries(t.map((x) => [x.n, x]));
  assert.equal(por.Trasgo.estado, "Malherido");
  assert.equal(por.Lobo.estado, "Ileso");
  assert.equal(por.Esqueleto.estado, "Caído");
  assert.equal(por.Brenna.estado, "Caído");
  assert.equal(por.Brenna.tipo, "PJ");
  assert.equal(por.Aldeana.tipo, "Aliado");
  assert.equal(por.Lobo.tipo, "Monstruo");
  assert.equal(por.Cobarde, undefined);
});

test("un nombre con HTML sale tal cual: escapar le toca a quien pinta", () => {
  const t = M.turnos([{ id: "x", name: "<img src=x>", pc: false, hp: 1, max: 1, init: 1 }], "x", 1);
  assert.equal(t[0].n, "<img src=x>");
});

test("el rótulo da historia y capítulo en curso, o solo la historia", () => {
  const s = { title: "La mina inundada", chapters: [{ title: "Entrada", st: "hecho" }, { title: "El pozo", st: "curso" }] };
  assert.deepEqual(M.rotulo(s), { titulo: "La mina inundada", capitulo: "Capítulo 2: El pozo" });
  assert.deepEqual(M.rotulo({ title: "Sin capítulos", chapters: [] }), { titulo: "Sin capítulos", capitulo: "" });
  assert.deepEqual(M.rotulo({ title: "Pendientes", chapters: [{ title: "Uno", st: "pend" }] }), { titulo: "Pendientes", capitulo: "Capítulo 1: Uno" });
  assert.deepEqual(M.rotulo(null), { titulo: "", capitulo: "" });
});

test("la ventana de mesa se reconoce por su marca y nunca dentro de un artefacto", () => {
  assert.equal(M.esMesa({ marca: "1", artefacto: false }), true);
  assert.equal(M.esMesa({ marca: "1", artefacto: true }), false);
  assert.equal(M.esMesa({ marca: null, artefacto: false }), false);
});

test("lo enseñado se ve hasta que alguien lo retira", () => {
  const h = { id: "h1", st: "s1" };
  assert.equal(M.enPantalla(h, "", "s1"), true);
  assert.equal(M.enPantalla(h, "h1", "s1"), false, "retirado");
  assert.equal(M.enPantalla({ id: "h2", st: "s1" }, "h1", "s1"), true, "lo siguiente que se enseña sí sale");
  assert.equal(M.enPantalla(null, "", "s1"), false);
});

test("lo enseñado en una historia no se queda al abrir otra", () => {
  assert.equal(M.enPantalla({ id: "h1", st: "s1" }, "", "s2"), false);
  assert.equal(M.enPantalla({ id: "h1" }, "", "s2"), true, "lo guardado antes de este cambio no lleva historia");
});

const base = { titulo: "La campana hundida", hayMapa: true, mapa: "Muelle", niebla: true, abierta: true };

test("la franja dice qué enseña la pantalla: mapa con o sin niebla, escena de combate o portada", () => {
  assert.equal(M.viendo(base).t, "el mapa «Muelle», con niebla");
  assert.equal(M.viendo({ ...base, niebla: false }).t, "el mapa «Muelle» entero, sin niebla");
  assert.equal(M.viendo({ ...base, escena: true }).t, "la escena del combate");
  assert.equal(M.viendo({ ...base, hayMapa: false }).t, "el título de la historia");
});

test("lo enseñado manda sobre el mapa y se puede retirar", () => {
  const v = M.viendo({ ...base, enseña: { n: "La carta sellada", t: 50 } });
  assert.equal(v.t, "«La carta sellada»");
  assert.equal(v.retira, true);
  assert.equal(M.viendo(base).retira, false);
});

test("en negro no se ve nada, salvo lo que se enseñe después", () => {
  const antes = M.viendo({ ...base, negro: 100, enseña: { n: "Carta", t: 50 } });
  assert.equal(antes.t, "la pantalla en negro");
  assert.equal(antes.negro, true);
  assert.equal(antes.retira, true, "lo de debajo se puede retirar sin destaparlo");
  const despues = M.viendo({ ...base, negro: 100, enseña: { n: "Carta", t: 150 } });
  assert.equal(despues.t, "«Carta» sobre negro");
  assert.equal(despues.negro, true);
});

test("tapa: 2 lo cubre todo, 1 queda detrás de lo enseñado, 0 no hay negro", () => {
  assert.equal(M.tapa(0, null), 0);
  assert.equal(M.tapa(100, null), 2);
  assert.equal(M.tapa(100, { t: 50 }), 2);
  assert.equal(M.tapa(100, { t: 150 }), 1);
  ["", "x", null, undefined, -3].forEach((n) => assert.equal(M.tapa(n, null), 0, String(n)));
});

test("con la pantalla cerrada la franja solo sale si hay algo enseñado o si no se puede saber", () => {
  assert.equal(M.viendo({ ...base, abierta: false }).sale, false);
  assert.equal(M.viendo({ ...base, abierta: false, enseña: { n: "Carta", t: 1 } }).sale, true);
  assert.equal(M.viendo({ ...base, abierta: null }).sale, true);
  assert.equal(M.viendo(base).sale, true);
});

test("lo que ve un solo jugador se dice aparte y no cambia lo que ve la pantalla", () => {
  const v = M.viendo({ ...base, solo: { n: "Nota", a: "Ana" } });
  assert.equal(v.t, "el mapa «Muelle», con niebla");
  assert.equal(v.solo, "Solo Ana ve «Nota»");
  assert.equal(v.retira, true);
});

test("el nombre del mapa se enseña sin espacios sobrantes, y sin nombre también se entiende", () => {
  assert.equal(M.viendo({ ...base, mapa: "prueba " }).t, "el mapa «prueba», con niebla");
  assert.equal(M.viendo({ ...base, mapa: "  " }).t, "el mapa «sin nombre», con niebla");
});
