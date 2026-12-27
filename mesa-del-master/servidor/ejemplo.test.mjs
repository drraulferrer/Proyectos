/* «Jugar ahora»: la partida de ejemplo, lista para empezar. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";
import "../hoja.js";
import "../ficha.js";
import "../progresion.js";
import "../dotacion.js";
import "../guia.js";
import "../lugar.js";
import "../cuadricula.js";
import "../muros.js";
import "../saneo.js";
import "../ejemplo.js";
const E = globalThis.EJEMPLO, G = globalThis.GUIA, SN = globalThis.SANEO;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = html.slice(html.indexOf("var CC_SP={"), html.indexOf("function ccM(v)"));
const caja = { SKL: [...new Set([...html.matchAll(/\["([A-ZÁ][^"]+)","(?:fue|des|con|int|sab|car)"\]/g)].map((m) => m[1]))].map((n) => [n]), ccM: (v) => Math.floor((v - 10) / 2) };
vm.runInNewContext(trozo + ";T={cl:CC_CL,sp:CC_SP,bg:CC_BG}", caja);
const BEST = JSON.parse(/var BEST=(\[\[.*?\]\]);/.exec(html)[1]);
const PX = { "1/8": 25, "1/4": 50, "1/2": 100, 1: 200 };
let n = 0;
const uid = () => "x" + ++n;

test("el grupo son cuatro personajes de nivel 1 con la ficha entera", () => {
  const L = E.fichas(G, caja.T);
  assert.equal(L.length, 4);
  L.forEach((f) => {
    assert.equal(f.nivel, 1);
    assert.ok(f.pg > 0 && f.ca >= 10 && f.sk.length && f.equipo.length && f.historia, f.nombre);
  });
  assert.equal(new Set(L.map((f) => f.clase)).size, 4);
  assert.ok(L.filter((f) => (f.conj || []).length).length >= 2);
});

test("cada lugar tiene texto para leer, su mapa dibujado y un combate con criaturas del panel", () => {
  assert.equal(E.LUGARES.length, 3);
  E.LUGARES.forEach((l) => {
    assert.ok(l.leer.length > 120 && l.leer.length < 700, l.t);
    assert.ok(existsSync(new URL("../" + l.img, import.meta.url)), l.img);
    assert.ok(/^img\/[A-Za-z0-9_\/-]+\.(jpe?g|png|webp)$/.test(l.img), "los jugadores solo reciben imágenes de esa forma");
    l.enc.forEach((e) => assert.ok(BEST.some((b) => b[0] === e.n), e.n));
  });
});

test("los combates van de menos a más sin pasar de dificultad moderada", () => {
  const px = E.LUGARES.map((l) => l.enc.reduce((t, e) => t + e.q * PX[BEST.find((b) => b[0] === e.n)[4]], 0));
  assert.ok(px[0] < px[1] && px[1] < px[2], px.join());
  assert.ok(px[2] <= 300, "moderado para cuatro personajes de nivel 1");
});

test("en cada mapa el grupo y los enemigos caben y se puede llegar de unos a otros", () => {
  E.LUGARES.forEach((l) => {
    const F = l.plano, W = F[0].length, H = F.length, libre = (x, y) => y >= 0 && y < H && x >= 0 && x < W && F[y][x] !== "#";
    F.forEach((f) => assert.equal(f.length, W, l.t));
    const grupo = [0, 1, 2, 3].map((i) => [Math.floor(W * 0.2) + (i % 2), H / 2 - 2 + i]), total = l.enc.reduce((t, e) => t + e.q, 0);
    const malos = Array.from({ length: total }, (_, i) => [Math.floor(W * 0.7) + (i % 2), Math.max(0, H / 2 - total) + i * 2 - (i % 2)]);
    const ya = new Set(), cola = [grupo[0]];
    while (cola.length) { const [x, y] = cola.pop(), k = x + "," + y; if (ya.has(k) || !libre(x, y)) continue; ya.add(k); cola.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
    grupo.concat(malos).forEach(([x, y]) => { assert.ok(ya.has(x + "," + y), l.t + " " + x + "," + y); assert.notEqual(F[y][x], "o", l.t + " " + x + "," + y); });
  });
});

test("la historia queda en su primer capítulo, con los mapas puestos y el objetivo a la vista", () => {
  const r = E.monta({ id: "h", title: "La campana hundida (ejemplo)", chapters: ["A", "B", "C"].map((t, i) => ({ id: "c" + i, title: t, st: "hecho" })), quests: [{ id: "q", title: "Averiguar", st: "abierta" }, { id: "q2", title: "Escoltar", st: "hecha" }], npcs: [], places: [], notes: [] }, uid);
  assert.equal(r.s.ej, 1);
  assert.deepEqual(r.s.chapters.map((c) => c.st), ["curso", "pend", "pend"]);
  assert.deepEqual(r.s.chapters.map((c) => c.map), r.mapas.map((m) => m.id));
  assert.equal(r.s.zeroDone, true);
  assert.ok(r.s.quests.every((q) => q.st === "abierta"));
  assert.deepEqual(r.s.obj.q, "q");
  r.mapas.forEach((m) => { const l = SN.mapa(m); assert.ok(l && l.ter && l.src.v && l.story === "h"); assert.equal(l.w / l.cell, 24); });
  assert.deepEqual(r.s.places.map((p) => p.map), r.mapas.map((m) => m.id));
  assert.ok(r.s.places.every((p) => !p.encT && p.enc.length));
});

test("encuentra la partida de ejemplo que ya hay para seguirla", () => {
  assert.equal(E.busca([{ id: "a" }, { id: "b", ej: 1 }]).id, "b");
  assert.equal(E.busca([{ id: "a" }]), null);
  assert.equal(E.busca(null), null);
});
