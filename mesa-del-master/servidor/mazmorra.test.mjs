/* Mazmorras generadas (mazmorra.js): todas las salas se alcanzan, nada se abre a la roca por error y las figuras caen en el suelo. */
import { test } from "node:test";
import assert from "node:assert/strict";
import "../cuadricula.js";
import "../muros.js";
import "../mazmorra.js";
import "../saneo.js";

const Z = globalThis.MAZMORRA, MU = globalThis.MUROS, S = globalThis.SANEO;
const TODAS = ["p", "m", "g"].flatMap((t) => ["s", "c"].flatMap((e) => Array.from({ length: 40 }, (_, i) => Z.generar({ t, e, s: i * 7919 + 1 }))));
const mapa = (M) => ({ id: "m1", ...Z.tablero(M, 70), tokens: [], fx: [] });
const suelo = (M, x, y) => !!M.plano[y] && !!M.plano[y][x] && M.plano[y][x] !== "#";

/* Casillas alcanzables desde la entrada; con «abre», las puertas no cuentan. */
function llega(M, abre) {
  const m = mapa(M); if (abre) m.mur = {};
  const V = new Set([M.ent.x + "," + M.ent.y]), Q = [[M.ent.x, M.ent.y]];
  while (Q.length) { const [x, y] = Q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + a) + "," + (y + b); if (!V.has(k) && suelo(M, x + a, y + b) && MU.pasa(m, x, y, x + a, y + b, 1)) { V.add(k); Q.push([x + a, y + b]); } } }
  return V;
}

test("la misma semilla da la misma mazmorra y otra semilla, otra", () => {
  assert.deepEqual(Z.generar({ t: "m", e: "s", s: 5 }), Z.generar({ t: "m", e: "s", s: 5 }));
  assert.notDeepEqual(Z.generar({ t: "m", e: "s", s: 5 }).plano, Z.generar({ t: "m", e: "s", s: 6 }).plano);
});

test("lo que no se entiende da una mazmorra mediana de losas", () => {
  const M = Z.generar({ t: "x", e: 3, s: "nada" });
  assert.equal(M.t, "m"); assert.equal(M.e, "s"); assert.equal(M.plano.length, Z.TAM.m.h);
});

test("cada tamaño tiene sus salas y su medida, con el borde siempre de roca", () => {
  for (const M of TODAS) {
    const T = Z.TAM[M.t];
    assert.ok(M.salas.length >= T.min && M.salas.length <= T.n, M.t + " " + M.s + ": " + M.salas.length);
    assert.equal(M.plano.length, T.h); assert.ok(M.plano.every((f) => f.length === T.w));
    assert.ok(/^#+$/.test(M.plano[0]) && /^#+$/.test(M.plano[T.h - 1]) && M.plano.every((f) => f[0] === "#" && f[T.w - 1] === "#"));
  }
});

test("todo el suelo se alcanza desde la entrada al abrir las puertas", () => {
  for (const M of TODAS) {
    const n = M.plano.join("").replace(/#/g, "").length;
    assert.equal(llega(M, true).size, n, M.t + M.e + M.s);
  }
});

test("a una sala solo se entra por sus pasos: el pasillo no la roza por otro lado", () => {
  for (const M of TODAS) for (const r of M.salas) {
    let pasos = 0;
    for (let x = r.x; x < r.x + r.w; x++) for (const [y, d] of [[r.y, -1], [r.y + r.h - 1, 1]]) if (suelo(M, x, y) && suelo(M, x, y + d)) pasos++;
    for (let y = r.y; y < r.y + r.h; y++) for (const [x, d] of [[r.x, -1], [r.x + r.w - 1, 1]]) if (suelo(M, x, y) && suelo(M, x + d, y)) pasos++;
    assert.ok(pasos >= 1 && pasos === r.pasos, M.t + M.e + M.s + " sala " + r.n + ": " + pasos + " de " + r.pasos);
  }
});

test("las puertas separan una sala de su pasillo, y las cuevas no tienen", () => {
  let puertas = 0;
  for (const M of TODAS) {
    const K = Object.keys(M.mur);
    if (M.e === "c") { assert.equal(K.length, 0); continue; }
    puertas += K.length;
    for (const k of K) { const [x, y, o] = k.split(","); assert.equal(M.mur[k], "p"); assert.ok(suelo(M, +x, +y) && suelo(M, o === "o" ? x - 1 : +x, o === "n" ? y - 1 : +y), k); }
  }
  assert.ok(puertas > 100);
});

test("la sala 1 tiene la escalera y la última es la más lejana, con el cofre en el suelo", () => {
  for (const M of TODAS) {
    const a = M.salas[0], z = M.salas[M.salas.length - 1], en = (r, p) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
    assert.deepEqual(M.salas.map((r) => r.n), M.salas.map((_, i) => i + 1));
    assert.ok(en(a, M.ent) && en(z, M.fin) && M.plano[M.fin.y][M.fin.x] === "." && M.plano[M.ent.y][M.ent.x] === ".");
  }
});

test("el tablero lleva la roca, el terreno, las puertas y el rumbo", () => {
  const M = Z.generar({ t: "m", e: "s", s: 3 }), m = mapa(M), n = (c) => M.plano.join("").split(c).length - 1, v = Object.values(m.ter);
  assert.equal(m.w, 30 * 70); assert.equal(m.h, 20 * 70); assert.equal(m.cell, 70);
  assert.equal(v.filter((x) => x === "w").length, n("#")); assert.equal(v.filter((x) => x === "d").length, n("~")); assert.equal(v.filter((x) => x === "c").length, n("o"));
  assert.deepEqual(m.rum, { x: M.fin.x, y: M.fin.y, f: 1 });
  assert.match(m.desc, /^Mazmorra de \d+ salas/);
});

test("el grupo aparece junto a la entrada, cada uno en su casilla y sin pisar roca", () => {
  for (const M of TODAS) {
    const m = mapa(M), L = Z.puestos(m, M.ent, 6, 0, []), V = llega(M, false);
    assert.equal(L.length, 6); assert.equal(new Set(L.map(String)).size, 6);
    assert.ok(L.every(([x, y]) => suelo(M, x, y)));
    assert.ok(L.slice(0, 1).every(([x, y]) => V.has(x + "," + y)));
  }
});

test("los enemigos aparecen a la vista del grupo antes que tras una puerta cerrada", () => {
  for (const M of TODAS.filter((x) => x.e === "s")) {
    const m = mapa(M), V = llega(M, false), G = Z.puestos(m, M.ent, 4, 0, []), L = Z.puestos(m, M.ent, 3, 5, G);
    assert.equal(L.length, 3); assert.ok(L.every((p) => !G.some((q) => String(q) === String(p))));
    if (V.size >= 20) assert.ok(L.every(([x, y]) => V.has(x + "," + y)), M.t + M.s);
  }
});

test("sin sitio bastante se devuelven menos casillas, no casillas repetidas", () => {
  const m = { w: 140, h: 70, cell: 70, ox: 0, oy: 0, ter: {} };
  assert.equal(Z.puestos(m, { x: 0, y: 0 }, 5, 0, []).length, 2);
});

test("al importar una partida, los datos de la mazmorra se quedan en números o desaparecen", () => {
  const M = Z.generar({ t: "p", e: "s", s: 9 }), maz = Z.ficha(M, "123"), base = { id: "a", w: 1400, h: 1050, cell: 70 };
  const lee = (x) => S.mapa({ ...base, maz: x }).maz;
  assert.deepEqual(lee(maz), maz);
  assert.equal(lee({ s: 1, salas: "<img>" }), null); assert.equal(lee("x"), null);
  const mala = lee({ ...maz, salas: [{ n: '"><script>', x: 1, y: 1, w: 3, h: 3 }] });
  assert.ok(mala === null || mala.salas.every((r) => typeof r.n === "number"));
});

test("con las puertas cerradas, desde la entrada no se ve ninguna casilla del otro lado", () => {
  for (const M of TODAS.filter((x) => x.e === "s")) {
    const m = mapa(M), V = llega(M, false);
    const ve = (a, b, c, d) => MU.ve(m, a, b, c, d) && MU.libre(m, a, b, c, d); // como losClear en la página
    for (const [a, b] of Z.puestos(m, M.ent, 6, 0, [])) for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
      const k = (a + i) + "," + (b + j);
      if (V.has(a + "," + b) && suelo(M, a + i, b + j) && !V.has(k)) assert.ok(!ve(a, b, a + i, b + j), M.t + M.s + ": " + a + "," + b + " ve " + k);
    }
  }
});
