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
