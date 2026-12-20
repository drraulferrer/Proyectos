import { test } from "node:test";
import assert from "node:assert/strict";
import "../cuadricula.js";
import "../marcha.js";
import "../saneo.js";

const M = globalThis.MARCHA, C = globalThis.CUADRICULA;
const mapa = (x = {}) => ({ w: 1400, h: 700, cell: 70, ox: 0, oy: 0, tokens: [], ...x }); // 20 x 10
const muro = (L) => Object.fromEntries(L.map(([x, y]) => [x + "," + y, "w"]));
const t = (id, x, y, o = {}) => ({ id, x, y, size: 1, ...o });
const contiguas = (m, L) => L.every((p, i) => !i || C.pasos(m, L[i - 1][0], L[i - 1][1], p[0], p[1]) === 1);

test("leer saca quién se mueve y a qué casilla, contando desde 1", () => {
  assert.deepEqual(M.leer("Seguís. [MOVER: Grupo=12,5; Ordul = (14, 6)]"), [{ quien: "Grupo", x: 11, y: 4 }, { quien: "Ordul", x: 13, y: 5 }]);
  assert.deepEqual(M.leer("[MOVER: Lyra, Kael=3,4]"), [{ quien: "Lyra", x: 2, y: 3 }, { quien: "Kael", x: 2, y: 3 }]);
  assert.deepEqual(M.leer("[MOVER: nadie]"), []);
  assert.deepEqual(M.leer(null), []);
  assert.equal(M.esGrupo("Todo el grupo") && M.esGrupo("los personajes") && !M.esGrupo("Lyra"), true);
});

test("la ruta va casilla a casilla y casi recta", () => {
  const m = mapa(), r = M.ruta(m, t("a", 2, 4), { x: 9, y: 4 });
  assert.equal(r.length, 7);
  assert.deepEqual(r.at(-1), [9, 4]);
  assert.ok(contiguas(m, [[2, 4], ...r]) && r.every((p) => p[1] === 4));
  assert.deepEqual(M.ruta(m, t("a", 2, 4), { x: 2, y: 4 }), []);
});

test("rodea los muros, no corta esquinas y si no hay paso se queda lo más cerca que puede", () => {
  const abierto = mapa({ ter: muro([0, 1, 2, 3, 4, 5, 6, 7, 8].map((y) => [5, y])) });
  const r = M.ruta(abierto, t("a", 2, 4), { x: 8, y: 4 });
  assert.deepEqual(r.at(-1), [8, 4]);
  assert.ok(r.some((p) => p[0] === 5 && p[1] === 9) && contiguas(abierto, [[2, 4], ...r]));
  const i = r.findIndex((p) => p[0] === 5);
  assert.equal(r[i - 1][1], 9); // entra y sale del hueco en recto, sin atravesar la esquina
  assert.equal(r[i + 1][1], 9);
  const cerrado = mapa({ ter: muro(Array.from({ length: 10 }, (_, y) => [5, y])) });
  assert.deepEqual(M.ruta(cerrado, t("a", 2, 4), { x: 8, y: 4 }).at(-1), [4, 4]);
});

test("en hexágonos también avanza de vecina en vecina", () => {
  const m = mapa({ hex: true }), r = M.ruta(m, t("a", 2, 3), { x: 9, y: 6 });
  assert.deepEqual(r.at(-1), [9, 6]);
  assert.ok(contiguas(m, [[2, 3], ...r]));
});

test("repartir no pone dos figuras en la misma casilla ni encima de otra ni en un muro", () => {
  const m = mapa({ tokens: [t("a", 1, 4), t("b", 1, 5), t("c", 2, 4), t("x", 10, 4)], ter: muro([[10, 5]]) });
  const r = M.repartir(m, { x: 10, y: 4 }, m.tokens.slice(0, 3));
  const k = r.map((p) => p.x + "," + p.y);
  assert.equal(new Set(k).size, 3);
  assert.ok(!k.includes("10,4") && !k.includes("10,5"));
  assert.ok(r.every((p) => C.pasos(m, p.x, p.y, 10, 4) <= 2));
});

test("repartir no deja a nadie al otro lado de un muro", () => {
  const m = mapa({ tokens: [t("a", 1, 4), t("b", 1, 5), t("c", 1, 3), t("d", 1, 6)], ter: muro(Array.from({ length: 10 }, (_, y) => [10, y])) });
  assert.ok(M.repartir(m, { x: 9, y: 4 }, m.tokens).every((p) => p.x < 10));
});

test("una figura grande busca sitio para todo su cuerpo", () => {
  const m = mapa({ tokens: [t("a", 1, 4, { size: 2 })] });
  const p = M.repartir(m, { x: 19, y: 9 }, m.tokens)[0];
  assert.deepEqual([p.x, p.y], [18, 8]);
});

test("el rumbo es el lado más lejano por el que se puede seguir, o el que fija el máster", () => {
  assert.deepEqual(M.rumbo(mapa({ tokens: [t("a", 3, 5)] }), [t("a", 3, 5)]), { x: 19, y: 5 });
  assert.equal(M.rumbo(mapa(), [t("a", 17, 5)]).x, 0);
  assert.deepEqual(M.rumbo(mapa({ rum: { x: 7, y: 1 } }), [t("a", 3, 5)]), { x: 7, y: 1 });
  const m = mapa({ ter: muro(Array.from({ length: 10 }, (_, y) => [8, y])) });
  assert.ok(M.rumbo(m, [t("a", 3, 5)]).x < 8);
  assert.equal(M.rumbo(mapa(), []), null);
});

test("intuye entiende quién avanza, quién se acerca y quién se va", () => {
  const F = [{ id: "g", n: "Lyra", pj: true }, { id: "o", n: "Ordul el Tabernero" }, { id: "s", n: "Sira" }];
  assert.deepEqual(M.intuye("Avanzáis por el pasillo hasta la reja.", F), { grupo: true, uno: {} });
  assert.deepEqual(M.intuye("No avanzáis ni un paso.", F), { grupo: false, uno: {} });
  assert.deepEqual(M.intuye("Si avanzáis, caerá el techo. ¿Seguís adelante?", F), { grupo: false, uno: {} });
  assert.deepEqual(M.intuye("Ordul se acerca a la mesa. Sira huye hacia la puerta.", F).uno, { o: "acerca", s: "aleja" });
  assert.deepEqual(M.intuye("Lyra avanza con la antorcha.", F).uno, { g: "avanza" });
  assert.deepEqual(M.intuye("Ordul os guía escaleras abajo.", F), { grupo: true, uno: { o: "avanza" } });
  assert.deepEqual(M.intuye("Lyra: avanzo. El tabernero sonríe.", F), { grupo: false, uno: {} });
  assert.deepEqual(M.intuye("El camino sigue hacia el norte.", F), { grupo: false, uno: {} });
});

const nom = { a: "Lyra", b: "Kael", o: "Ordul", s: "Sira" };
const mesa = () => mapa({ tokens: [t("a", 3, 4), t("b", 3, 5), t("o", 12, 5), t("s", 5, 5)] });
const plan = (m, texto, x = {}) => M.plan(m, texto, { grupo: ["a", "b"], nombres: nom, ...x });
const de = (L, id) => L.find((p) => p.id === id);

test("la marca del máster mueve al grupo junto y a los PNJ donde diga", () => {
  const L = plan(mesa(), "Cruzáis la sala. [MOVER: Grupo=14,5; Ordul=16,5]").pasos;
  assert.deepEqual(L.map((p) => p.id).sort(), ["a", "b", "o"]);
  assert.deepEqual([de(L, "o").x, de(L, "o").y], [15, 4]);
  for (const k of ["a", "b"]) assert.ok(C.pasos(mesa(), de(L, k).x, de(L, k).y, 13, 4) <= 1);
  assert.deepEqual(de(L, "a").via.at(-1), [de(L, "a").x, de(L, "a").y]);
});

test("una orden propia manda sobre la del grupo", () => {
  const L = plan(mesa(), "[MOVER: Grupo=14,5; Kael=2,2]").pasos;
  assert.deepEqual([de(L, "b").x, de(L, "b").y], [1, 1]);
  assert.ok(de(L, "a").x >= 12);
});

test("sin marca, el grupo avanza hacia el rumbo lo que anda en un turno, y quien lo acompaña también", () => {
  const L = plan(mesa(), "Avanzáis en silencio.", { sigue: ["s"] }).pasos;
  assert.deepEqual(L.map((p) => p.id).sort(), ["a", "b", "s"]);
  for (const p of L) assert.ok(p.x > 3 && p.x <= 11, p.id + " " + p.x);
  assert.deepEqual(plan(mesa(), "La sala huele a humedad."), { pasos: [], rum: null });
});

test("el rumbo se fija desde donde entra el grupo: después de cruzar el mapa no se da la vuelta", () => {
  const m = mesa(), P = plan(m, "[MOVER: Grupo=14,5]");
  assert.deepEqual(P.rum, { x: 19, y: 4 });
  const n = { ...m, rum: P.rum, tokens: m.tokens.map((k) => ({ ...k, ...(de(P.pasos, k.id) || {}) })) };
  assert.ok(de(plan(n, "Seguís avanzando por la nave.").pasos, "a").x > de(P.pasos, "a").x);
});

test("sin marca, un PNJ se acerca al grupo o se aleja de él", () => {
  const c = de(plan(mesa(), "Ordul se acerca con una jarra.").pasos, "o");
  assert.ok(C.pasos(mesa(), c.x, c.y, 3, 5) <= 2);
  const a = de(plan(mesa(), "Sira huye.").pasos, "s");
  assert.ok(C.pasos(mesa(), a.x, a.y, 3, 5) > 4);
});

test("en el rumbo ya alcanzado nadie da vueltas, y quien acaba de ser colocado no se mueve otra vez", () => {
  assert.deepEqual(plan({ ...mesa(), rum: { x: 4, y: 4 } }, "Seguís adelante.").pasos, []);
  assert.deepEqual(plan(mesa(), "Avanzáis.", { fijos: ["a", "b"] }).pasos, []);
});

test("nadie acaba encima de otro y el mapa no se toca", () => {
  const m = mesa(), antes = JSON.stringify(m), L = plan(m, "[MOVER: Grupo=13,6; Sira=13,6]").pasos, fin = {};
  m.tokens.forEach((k) => { const p = de(L, k.id) || k; fin[p.x + "," + p.y] = (fin[p.x + "," + p.y] || 0) + 1; });
  assert.ok(Object.values(fin).every((n) => n === 1));
  assert.equal(JSON.stringify(m), antes);
});

test("el recorrido guardado solo vale si lleva de donde estaba a donde está", () => {
  const via = [[3, 4], [4, 4], [5, 4]];
  assert.deepEqual(M.recorrido(mapa(), via, { x: 3, y: 4 }, { x: 5, y: 4 }), via);
  assert.deepEqual(M.recorrido(mapa(), via, { x: 4, y: 4 }, { x: 5, y: 4 }), [[4, 4], [5, 4]]);
  assert.deepEqual(M.recorrido(mapa(), via, { x: 9, y: 9 }, { x: 5, y: 4 }), [[9, 9], [5, 4]]);
  assert.deepEqual(M.recorrido(mapa(), null, { x: 1, y: 1 }, { x: 2, y: 1 }), [[1, 1], [2, 1]]);
});

test("el punto intermedio sigue el recorrido a paso constante", () => {
  assert.deepEqual(M.punto([[0, 0], [10, 0], [10, 10]], 0), [0, 0]);
  assert.deepEqual(M.punto([[0, 0], [10, 0], [10, 10]], 0.75), [10, 5]);
  assert.deepEqual(M.punto([[0, 0], [10, 0], [10, 10]], 2), [10, 10]);
});

test("el saneo deja el rumbo y los recorridos en números", () => {
  const m = globalThis.SANEO.mapa({ id: "m", cell: 70, w: 700, h: 700, rum: { x: "3", y: '"><b>', f: 1 }, tokens: [{ id: "a", x: 1, y: 1, via: [[1, "2"], "x", ["<i>", 1]] }, { id: "b", x: 1, y: 1 }] });
  assert.deepEqual(m.rum, { x: 3, y: 0, f: 1 });
  assert.deepEqual(m.tokens[0].via, [[1, 2], [0, 1]]);
  assert.equal("via" in m.tokens[1], false);
  assert.equal(globalThis.SANEO.mapa({ id: "m", cell: 70, w: 7, h: 7, rum: "x" }).rum, null);
});
