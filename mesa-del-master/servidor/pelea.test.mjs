import test from "node:test";
import assert from "node:assert/strict";
import "../pelea.js";
const P = globalThis.PELEA;
const C = (o) => ({ round: 1, list: [{ id: "a" }], ...o });

test("vista: escena al empezar, mapa si se elige, nada sin combate", () => {
  assert.equal(P.vista(null), "");
  assert.equal(P.vista({ round: 0, list: [{}] }), "");
  assert.equal(P.vista(C({ list: [] })), "");
  assert.equal(P.vista(C()), "escena");
  assert.equal(P.vista(C({ vista: "mapa" })), "mapa");
  assert.equal(P.vista(C({ vista: "<x>" })), "escena");
  assert.equal(P.vista(C({ over: "win" })), "escena");
  assert.equal(P.vista(C({ over: "win", vista: "mapa" })), "");
});

const N = ["Goblin guerrero", "Lobo", "Lobo terrible", "Ogro", "Araña gigante"];
test("sospecha: reconoce el comienzo de una pelea y quién ataca", () => {
  assert.deepEqual(P.sospecha("Tres goblins saltan del seto. ¡Tirad iniciativa!", N), [{ n: "Goblin guerrero", q: 3 }]);
  assert.deepEqual(P.sospecha("El lobo terrible gruñe y se abalanza sobre vosotros.", N), [{ n: "Lobo terrible", q: 1 }]);
  assert.deepEqual(P.sospecha("Dos lobos y un ogro os rodean. Comienza el combate.", N), [{ n: "Lobo", q: 2 }, { n: "Ogro", q: 1 }]);
  assert.deepEqual(P.sospecha("Las sombras se mueven. Comienza el combate.", N), []);
});
test("sospecha: calla si ya hay marca, si es una hipótesis o si no hay pelea", () => {
  assert.equal(P.sospecha("¡Tirad iniciativa! [COMBATE: Lobo x 2]", N), null);
  assert.equal(P.sospecha("Si os acercáis, comienza el combate.", N), null);
  assert.equal(P.sospecha("¿Queréis que empiece la pelea? Aún no comienza el combate.", N), null);
  assert.equal(P.sospecha("El lobo duerme junto al fuego.", N), null);
  assert.equal(P.sospecha(null, N), null);
});

test("encargo: rivales delante, momento, lugar y sin texto ni sangre", () => {
  const t = P.encargo({ rivales: [{ n: "Goblin guerrero", q: 3, d: "piel verde" }], grupo: ["elfa maga"], lugar: "Cripta", momento: "Zyra ataca a Goblin", ref: true, limites: "arañas" });
  for (const x of [/3 x Goblin guerrero \(piel verde\)/, /elfa maga/, /Cripta/, /Zyra ataca a Goblin/, /no gore/i, /No words/, /reference image/, /Do not show: arañas/]) assert.match(t, x);
  assert.doesNotMatch(P.encargo({ rivales: [{ n: "Ogro", q: 1 }] }), /reference image|Do not show|undefined/);
  assert.ok(P.encargo({ rivales: Array(40).fill({ n: "Ogro", q: 1, d: "x".repeat(900) }), lugar: "y".repeat(3000) }).length <= 2900);
});
test("momento: cuenta el último golpe", () => {
  assert.match(P.momento({ k: "crit" }, "Zyra", "Ogro"), /Zyra.*Ogro/);
  assert.match(P.momento({ k: "hit", sp: "Rayo" }, "Zyra", "Ogro"), /Rayo/);
  assert.equal(P.momento(null, "", ""), "");
});

test("arte: solo pasan ilustraciones bien formadas", () => {
  const L = P.limpia([{ id: "ab12", t: 5, cid: "c1", titulo: "x".repeat(300), lugar: 3, foes: ["Lobo", 4], n: "7" }, { id: "a b" }, null, { t: 1 }]);
  assert.equal(L.length, 1);
  assert.equal(L[0].titulo.length, 120);
  assert.deepEqual(L[0].foes, ["Lobo"]);
  assert.equal(L[0].lugar, "");
  assert.equal(L[0].n, 7);
  assert.deepEqual(P.limpia("no"), []);
  assert.equal(P.limpia(Array.from({ length: 90 }, (_, i) => ({ id: "i" + i }))).length, 60);
});

test("reparte: cada ilustración va a la escena de su combate", () => {
  const S = [{ x: "Posada", cmb: [], hasta: 10 }, { x: "", cmb: ["Lobo x 2"], hasta: 20 }, { x: "", cmb: ["Lobos x 3"], hasta: 30 }, { x: "El **ogro** ruge", cmb: [], hasta: 40 }];
  const R = P.reparte([{ id: "a", foes: ["Lobo"], n: 14 }, { id: "b", foes: ["Lobo"], n: 25 }, { id: "c", foes: ["Ogro"], n: 2 }, { id: "d", foes: ["Kraken"], n: 5 }, { id: "e", foes: ["Kraken"], n: 99 }], S);
  assert.deepEqual(R.secs.map((L) => L.map((x) => x.id)), [["d"], ["a"], ["b"], ["c"]]);
  assert.deepEqual(R.resto.map((x) => x.id), ["e"]);
  assert.deepEqual(P.reparte([], []), { secs: [], resto: [] });
});

test("efecto: línea, distancia y resultado, con todo escapado", () => {
  const o = { a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, c: 50, fs: 12 };
  const h = P.efecto({ k: "hit", n: 7, d: 9 }, o);
  assert.match(h, /9 m/); assert.match(h, /−7/); assert.match(h, /k-hit/); assert.doesNotMatch(h, /nueva/);
  assert.match(P.efecto({ k: "miss", d: 1.5 }, o), /Falla/);
  assert.match(P.efecto({ k: "heal", n: 4 }, o), /\+4/);
  assert.match(P.efecto({ k: "crit", n: 9, d: 18, sp: "Rayo" }, { ...o, pasado: 300 }), /nueva[\s\S]*-300ms/);
  assert.doesNotMatch(P.efecto({ k: '"><script>', n: "<b>", d: "<i>" }, o), /<script|<b>|<i>/);
  assert.equal(P.efecto({ k: "hit" }, { a: null, b: null }), "");
});
