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

test("fondo: la ilustración del combate y, si no tiene, la última contra el mismo rival", () => {
  const A = [{ id: "a1", cid: "c1", foes: ["Lobo"] }, { id: "a2", cid: "c2", foes: ["Ogro", "Lobo"] }, { id: "a3", cid: "c3", foes: ["Kraken"] }];
  assert.equal(P.fondo(A, "a1", ["Ogro"]), "a1");
  assert.equal(P.fondo(A, "", ["lobo"]), "a2");
  assert.equal(P.fondo(A, "", ["Goblin"]), "");
  assert.equal(P.fondo(null, "", null), "");
});
test("elige: la tele puede mirar otra vista hasta que el máster cambie la suya", () => {
  const loc = { de: "escena", cid: "c1", v: "mapa" };
  assert.equal(P.elige("escena", "c1", loc), "mapa");
  assert.equal(P.elige("mapa", "c1", loc), "mapa");
  assert.equal(P.elige("escena", "c2", loc), "escena");
  assert.equal(P.elige("", "c1", loc), "");
  assert.equal(P.elige("escena", "c1", null), "escena");
});

test("narra: cuenta el golpe con quién, a quién y cómo, sin cifras", () => {
  const q = { a: "Zyra", b: "Lobo 2", arma: "su daga" };
  for (let s = 0; s < 12; s++) {
    for (const e of [{ k: "hit", n: 3, h1: 8, mx: 11 }, { k: "crit", n: 9, h1: 2, mx: 11 }, { k: "miss" }, { k: "hit", n: 9, h1: 0, mx: 11, down: 1 }, { k: "miss", sp: "Rayo" }, { k: "dmg", n: 4, sp: "Rayo", h1: 3, mx: 11 }]) {
      const t = P.narra({ ...e, s }, q);
      assert.match(t, /Zyra/); assert.match(t, /Lobo 2/);
      assert.doesNotMatch(t.replace("Lobo 2", "Lobo"), /\d|undefined|null|  /);
      assert.equal(t, P.narra({ ...e, s }, q));
      if (e.sp) assert.match(t, /Rayo/);
    }
  }
  assert.match(P.narra({ k: "hit", n: 1, s: 1, h1: 9, mx: 10 }, q), /daga/);
  assert.notEqual(P.narra({ k: "miss", s: 1 }, q), P.narra({ k: "miss", s: 2 }, q));
});
test("narra: cae quien cae, la cura no hiere y lo que falta no rompe la frase", () => {
  assert.match(P.narra({ k: "hit", n: 9, h1: 0, mx: 9, down: 1, s: 3 }, { a: "Ogro", b: "Bram" }), /Bram/);
  assert.match(P.narra({ k: "heal", n: 5, s: 1 }, { a: "Bram", b: "Zyra" }), /Bram.*Zyra/);
  assert.match(P.narra({ k: "heal", n: 5, s: 1 }, { a: "Bram", b: "Bram" }), /^Bram/);
  assert.match(P.narra({ k: "dmg", n: 5, s: 1, h1: 4, mx: 9 }, { a: "", b: "Bram" }), /^Bram/);
  assert.equal(P.narra({ k: "hit" }, { a: "Zyra", b: "" }), "");
  assert.equal(P.narra(null, null), "");
});
test("turno y desenlace tienen su frase", () => {
  assert.match(P.llama("Zyra", 1), /Zyra/);
  assert.match(P.desenlace("win", 2), /\S/);
  assert.notEqual(P.desenlace("win", 2), P.desenlace("lose", 2));
  assert.equal(P.llama("", 1), "");
  assert.equal(P.desenlace(null, 1), "");
});

test("resultado: cuenta a la historia cómo quedó cada bando", () => {
  const lista = [{ n: "Zyra", pc: true, hp: 5, max: 24 }, { n: "Bram", pc: true, hp: 0, max: 30 }, { n: "Kor", pc: true, hp: 0, max: 9, muerto: true }, { n: "Lobo 1", hp: 0, max: 11 }, { n: "Lobo 2", hp: 4, max: 11, huyo: true }, { n: "Ogro", hp: 9, max: 50, huyo: "rinde" }];
  const t = P.resultado({ over: "win", ronda: 3, lista, log: ["Uno.", "   ↳ explicación", "Bram cae."] });
  for (const x of [/victoria/, /3 rondas/, /Zyra/, /Bram/, /Kor/, /muert/i, /Lobo 1/, /Lobo 2/, /hu[iy]/i, /Ogro/, /rindier/, /Bram cae\./]) assert.match(t, x);
  assert.doesNotMatch(t, /↳|undefined/);
  assert.match(P.resultado({ over: "lose", ronda: 1, lista }), /derrota/);
  const m = P.resultado({ over: null, ronda: 2, lista: [{ n: "Zyra", pc: true, hp: 9, max: 9 }, { n: "Lobo", hp: 5, max: 9 }] });
  assert.match(m, /sin terminar|interrump/i); assert.match(m, /Lobo/); assert.doesNotMatch(m, /victoria|derrota/);
  assert.equal(P.resultado({ ronda: 0, lista }), "");
  assert.equal(P.resultado(null), "");
});

test("cronica: los hechos del tablero sin cuentas de dados ni ayudas", () => {
  const log = ["Aparecen 2 enemigos: 2 × lobo. Se tira iniciativa.", "— Ronda 1 —", "Pronóstico tras 150 simulaciones…", "Lobo 2 avanza 9 m hacia Bram.", "Lobo 2 no llega a nadie este turno: le faltan 4,5 m.",
    "Zyra ataca a Lobo 2. Tira d20: 8 +5 = 13 contra CA 12: impacta y hace 11 de daño (8+3). Lobo 2 cae.", "   ↳ Se tira 1d20", "Bram ataca a Lobo 1. Tira d20: 8 +5 = 13 contra CA 12: impacta y hace 4 de daño (1+3). Le quedan 7 PG.", "Victoria. Botín: 13 po."];
  assert.deepEqual(P.cronica(log), ["Aparecen 2 enemigos: 2 × lobo.", "Zyra ataca a Lobo 2: impacta y hace 11 de daño. Lobo 2 cae.", "Bram ataca a Lobo 1: impacta y hace 4 de daño.", "Victoria. Botín: 13 po."]);
  assert.deepEqual(P.cronica(null), []);
});
test("cronica: en un combate largo se quedan los momentos que importan y el final", () => {
  const log = []; for (let i = 0; i < 60; i++) log.push(`Bram ataca a Ogro. Tira d20: 2 +5 = 7 contra CA 12: ${i === 5 ? "crítico y hace 20 de daño (9+11)" : "falla"}.`);
  log.push("Bram cae.", "Victoria. Botín: 3 po.");
  const c = P.cronica(log, 10);
  assert.equal(c.length, 10);
  assert.ok(c.some((x) => /crítico/.test(x)) && c.includes("Bram cae.") && c[9].startsWith("Victoria"));
});
test("esResultado reconoce lo que el panel pasa a la historia", () => {
  assert.equal(P.esResultado(P.resultado({ over: "win", ronda: 2, lista: [] })), true);
  assert.equal(P.esResultado(P.resultado({ ronda: 2, lista: [] })), true);
  assert.equal(P.esResultado("Seguimos por el sendero"), false);
});
