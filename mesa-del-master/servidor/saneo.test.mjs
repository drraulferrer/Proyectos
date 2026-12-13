import { test } from "node:test";
import assert from "node:assert/strict";
import "../saneo.js";

const S = globalThis.SANEO;
const MALO = 's1"><img src=x onerror="alert(1)">';

test("un identificador solo lleva letras, cifras y unos pocos signos", () => {
  assert.equal(S.idOk("k3j9x0ab"), true);
  assert.equal(S.idOk("mundo-ilustrado"), true);
  assert.equal(S.idOk(42), true);
  assert.equal(S.idOk(MALO), false);
  assert.equal(S.idOk("a b"), false);
  assert.equal(S.idOk(""), false);
  assert.equal(S.idOk(["<b>"]), false);
  assert.equal(S.idOk({}), false);
  assert.equal(S.idOk("x".repeat(81)), false);
});

test("ids quita de las listas lo que trae un identificador imposible, a cualquier profundidad", () => {
  const o = { stories: [{ id: MALO, title: "Mala" }, { id: "s2", title: 'Buena "con comillas" <3', places: [{ id: MALO, title: "X" }, { id: "p1", title: "Cripta" }] }] };
  const r = S.ids(o);
  assert.deepEqual(r.stories.map((x) => x.id), ["s2"]);
  assert.deepEqual(r.stories[0].places.map((x) => x.id), ["p1"]);
  assert.equal(r.stories[0].title, 'Buena "con comillas" <3');
});

test("ids no toca la entrada: devuelve una copia", () => {
  const o = { party: [{ id: "a1", name: "Lía" }], storyId: MALO };
  const r = S.ids(o);
  assert.equal(o.storyId, MALO);
  assert.notEqual(r.party, o.party);
  assert.notEqual(r.party[0], o.party[0]);
});

test("ids vacía las referencias que no son un identificador y respeta las vacías", () => {
  const r = S.ids({ storyId: MALO, mapId: null, combat: { turnId: MALO, list: [{ id: "c1", pcId: MALO }, { id: "", name: "sin id" }] }, show: { id: MALO, t: "x" } });
  assert.equal(r.storyId, null);
  assert.equal(r.mapId, null);
  assert.equal(r.combat.turnId, null);
  assert.equal(r.combat.list[0].pcId, null);
  assert.equal(r.combat.list.length, 2);
  assert.equal(r.show.id, "");
});

test("ids no deja que una clave __proto__ cambie el prototipo", () => {
  const r = S.ids(JSON.parse('{"__proto__":{"pwn":1},"a":[{"id":"x1","__proto__":{"pwn":1}}]}'));
  assert.equal(r.pwn, undefined);
  assert.equal(r.a[0].pwn, undefined);
  assert.equal(Object.getPrototypeOf(r), Object.prototype);
});

test("ids corta una estructura demasiado profunda en vez de desbordar la pila", () => {
  let o = { id: "x" };
  for (let i = 0; i < 5000; i++) o = { h: [o] };
  assert.doesNotThrow(() => S.ids(o));
});

test("mapa convierte las medidas en números y descarta el mapa que no las tiene", () => {
  const m = S.mapa({ id: "m1", name: "Cripta", cell: "70", w: 700, h: 700, ox: '0"/><img src=x onerror="x()">', oy: "12", tokens: [{ id: "t1", x: "3", y: 2, size: "2" }, { id: "t2", x: "<b>", y: 1 }], fx: "no" });
  assert.equal(m.cell, 70);
  assert.equal(m.ox, 0);
  assert.equal(m.oy, 12);
  assert.deepEqual(m.tokens[0], { id: "t1", x: 3, y: 2, size: 2 });
  assert.equal(m.tokens[1].x, 0);
  assert.deepEqual(m.fx, []);
  assert.equal(S.mapa({ id: "m2", cell: 0, w: 10, h: 10 }), null);
  assert.equal(S.mapa({ id: "m3", cell: 70, w: "<i>", h: 10 }), null);
  assert.equal(S.mapa({ id: "", cell: 70, w: 10, h: 10 }), null);
  assert.equal(S.mapa(null), null);
});

test("mapa conserva lo demás del mapa y no toca el original", () => {
  const o = { id: "m1", cell: 70, w: 700, h: 700, ox: "5", name: "Cripta", fog: { on: true }, tokens: [] };
  const m = S.mapa(o);
  assert.equal(m.name, "Cripta");
  assert.deepEqual(m.fog, { on: true });
  assert.equal(o.ox, "5");
});

test("sim rehace el pronóstico con números y una etiqueta de texto", () => {
  const s = S.sim({ w: "80", dp: 5, r: 3.2, dn: 0.4, n: 400, k: '1"><img>', lab: "Equilibrado" });
  assert.deepEqual(s, { w: 80, dp: 5, r: 3.2, dn: 0.4, n: 400, k: 0, lab: "Equilibrado" });
  assert.equal(S.sim({ w: 50, k: 9 }).k, 3);
  assert.equal(S.sim({ w: '"><b>' }), null);
  assert.equal(S.sim(null), null);
});

test("un personaje de una copia trae sus medidas en número y sus espacios de conjuro como números", () => {
  const p = S.pj({ id: "p1", name: MALO, level: "3", ac: MALO, hp: "12", max: 20, pp: null, init: "2", slots: ["4", MALO, 2], notas: "texto" });
  assert.equal(p.name, MALO); // el texto libre se escapa al pintarlo, no aquí
  assert.equal(p.level, 3);
  assert.equal(p.ac, 0);
  assert.equal(p.hp, 12);
  assert.equal(p.pp, null); // lo vacío se queda vacío: la app ya pone su valor por defecto
  assert.equal(p.init, 2);
  assert.deepEqual(p.slots, [4, 0, 2]);
  assert.equal(p.notas, "texto");
  assert.equal("tmp" in p, false); // no se inventan campos
  assert.equal(S.pj(MALO), null);
  assert.equal(S.pj({ id: "p2", slots: MALO }).slots, undefined);
  assert.equal(S.pj({ id: "p3", slots: new Array(40).fill(1) }).slots.length, 9);
});

test("un capítulo solo puede estar hecho, en curso o pendiente", () => {
  assert.equal(S.capitulo({ title: "Uno", st: "hecho" }).st, "hecho");
  assert.equal(S.capitulo({ title: "Dos", st: "curso" }).st, "curso");
  assert.equal(S.capitulo({ title: "Tres", st: MALO }).st, "pend");
  assert.equal(S.capitulo({ title: "Cuatro" }).st, "pend");
  assert.equal(S.capitulo({ title: "Cinco", st: "constructor" }).st, "pend");
  assert.equal(S.capitulo(null), null);
});

test("quien está en el combate trae sus puntos de golpe en número y sus estados como texto", () => {
  const x = S.luchador({ id: "c1", name: "Goblin", hp: MALO, max: "7", ac: "15", init: "12", conds: ["Envenenado", { a: 1 }, MALO.repeat(5)] });
  assert.equal(x.hp, 0);
  assert.equal(x.max, 7);
  assert.equal(x.ac, 15);
  assert.equal(x.init, 12);
  assert.equal(x.conds.length, 2);
  assert.ok(x.conds.every((c) => typeof c === "string" && c.length <= 60));
  assert.equal(S.luchador({ id: "c2", conds: MALO }).conds, undefined);
  assert.equal(S.luchador(7), null);
});
