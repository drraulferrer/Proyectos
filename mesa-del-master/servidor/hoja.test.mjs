import { test } from "node:test";
import assert from "node:assert/strict";
import "../hoja.js";

const H = globalThis.HOJA;
const SKL = [["Atletismo", "fue"], ["Sigilo", "des"], ["Percepción", "sab"]];

test("la ficha que envía un jugador se limpia y se acota", () => {
  const f = H.limpia({ nombre: "  Lía\u0007 de <b>Brumaverde</b> ", especie: "Elfa", clase: "Maga", nivel: 99, ca: "13", pg: -4, ab: { fue: 8, des: "16", int: 40, x: 3 }, historia: "h".repeat(3000), otro: "no" });
  assert.equal(f.nombre, "Lía de bBrumaverde/b");
  assert.equal(f.nivel, 20);
  assert.equal(f.ca, 13);
  assert.equal(f.pg, 1);
  assert.deepEqual(f.ab, { fue: 8, des: 16, con: 10, int: 30, sab: 10, car: 10 });
  assert.equal(f.historia.length, 1200);
  assert.equal("otro" in f, false);
  assert.equal(H.limpia({ nombre: "   " }), null);
  assert.equal(H.limpia(null), null);
  assert.equal(H.limpia([1]), null);
  assert.ok(JSON.stringify(H.limpia({ nombre: "x".repeat(500), especie: "y".repeat(500), clase: "z".repeat(500), trasfondo: "t".repeat(500), historia: "h".repeat(5000) })).length < 2000);
});

test("modificador, bono de competencia y expresión de la tirada", () => {
  assert.equal(H.mod(8), -1);
  assert.equal(H.mod(10), 0);
  assert.equal(H.mod(17), 3);
  assert.equal(H.bono(1), 2);
  assert.equal(H.bono(5), 3);
  assert.equal(H.bono(20), 6);
  assert.equal(H.expr(3), "1d20+3");
  assert.equal(H.expr(0), "1d20");
  assert.equal(H.expr(-1), "1d20-1");
});

test("la hoja pública de un personaje del máster no lleva nada más que lo que se juega", () => {
  const p = { id: "p1", name: "Brenna", race: "Humana", cls: "Guerrera", level: 5, ac: 18, hp: 30, max: 44, speed: 9, init: 1, pp: 13, atk: 6, dmg: "1d8+3", ab: { fue: 16, des: 12, con: 14, int: 10, sab: 13, car: 8 }, sv: ["fue", "con"], sk: ["Atletismo", "Percepción"], spells: [], feats: ["Alerta"], traits: "Versátil", bio: "secreta para el grupo", player: "Ana", notes: "del máster", story: "h1" };
  const h = H.publica(p);
  assert.equal(h.n, "Brenna");
  assert.equal(h.sub, "Humana, Guerrera, nivel 5");
  assert.equal(h.ca, 18);
  assert.equal(h.pg, 44);
  assert.equal(h.bono, 3);
  assert.deepEqual(h.sv, ["fue", "con"]);
  assert.deepEqual(h.sk, ["Atletismo", "Percepción"]);
  assert.equal(h.atk, 6);
  assert.equal(JSON.stringify(h).includes("secreta"), false);
  assert.equal(JSON.stringify(h).includes("del máster"), false);
  assert.ok(JSON.stringify(H.publica({ name: "x".repeat(900), spells: Array(200).fill("y".repeat(90)), feats: Array(99).fill("z".repeat(90)), traits: "t".repeat(9000) })).length < 3500);
});

test("de la ficha enviada sale una hoja con lo que se puede calcular", () => {
  const h = H.deEnviada(H.limpia({ nombre: "Lía", especie: "Elfa", clase: "Maga", nivel: 3, ca: 12, pg: 14, ab: { des: 16, sab: 14 } }));
  assert.equal(h.sub, "Elfa, Maga, nivel 3");
  assert.equal(h.ini, 3);
  assert.equal(h.pp, 12);
  assert.equal(h.bono, 2);
  assert.equal(h.pg, 14);
});

test("las tiradas de la hoja suman competencia solo donde la hay", () => {
  const h = H.publica({ name: "Brenna", level: 5, init: 1, atk: 6, ab: { fue: 16, des: 12, con: 14, int: 10, sab: 13, car: 8 }, sv: ["fue"], sk: ["Atletismo"] });
  const T = H.tiradas(h, SKL);
  assert.deepEqual(T.car.find((x) => x.k === "fue"), { k: "fue", n: "Fuerza", m: 3 });
  assert.equal(T.sal.find((x) => x.k === "fue").m, 6);
  assert.equal(T.sal.find((x) => x.k === "des").m, 1);
  assert.deepEqual(T.hab.find((x) => x.n === "Atletismo"), { n: "Atletismo", m: 6, c: true });
  assert.deepEqual(T.hab.find((x) => x.n === "Sigilo"), { n: "Sigilo", m: 1, c: false });
  assert.deepEqual(T.otras, [{ n: "Iniciativa", m: 1 }, { n: "Ataque", m: 6 }]);
});

test("el motivo de una tirada se queda en letras, sin nada que parezca un dado", () => {
  assert.equal(H.motivo("  Sigilo 2d6: [20] = 99 "), "Sigilo d");
  assert.equal(H.motivo("Salvación de Constitución"), "Salvación de Constitución");
  assert.equal(H.motivo("x".repeat(80)).length, 30);
  assert.equal(H.motivo("🎲 · :"), "");
  assert.equal(H.motivo(7), "");
});

test("un combate terminado deja su registro y uno sin empezar no deja nada", () => {
  assert.equal(H.pelea({ ronda: 0, lista: [{ n: "Goblin" }] }), null);
  assert.equal(H.pelea({ ronda: 2, lista: [{ n: "Brenna", pc: true, hp: 5 }] }), null);
  const r = H.pelea({ ronda: 4, over: "win", t: 1000, lista: [{ n: "Brenna", pc: true, hp: 5 }, { n: "Tobías", pc: true, hp: 0 }, { n: "Goblin 1", hp: 0 }, { n: "Goblin 2", hp: 0 }, { n: "Ogro", hp: 0 }, { n: "Lobo", hp: 3, huyo: true }] });
  assert.deepEqual(r, { t: 1000, fin: "win", r: 4, foes: "2 Goblin, Ogro, Lobo", down: "Tobías", pcs: "Brenna, Tobías" });
  assert.equal(H.pelea({ ronda: 1, over: "lose", t: 5, lista: [{ n: "A", pc: true, hp: 0 }, { n: "Lobo", hp: 9 }] }).fin, "lose");
  assert.equal(H.pelea({ ronda: 1, t: 5, lista: [{ n: "A", pc: true, hp: 3 }, { n: "Lobo", hp: 9 }] }).fin, "");
  assert.equal(H.peleaTexto(r), "Victoria en 4 rondas contra 2 Goblin, Ogro, Lobo. Cayó Tobías.");
  assert.equal(H.peleaTexto({ fin: "", r: 1, foes: "Lobo", down: "" }), "Combate interrumpido tras 1 ronda contra Lobo.");
});

test("la ficha enviada se convierte en los campos de un personaje del grupo", () => {
  const p = H.aPc(H.limpia({ nombre: "Lía", especie: "Elfa", clase: "Maga", trasfondo: "Erudita", nivel: 3, ca: 12, pg: 14, ab: { des: 16 }, historia: "Creció en la torre." }), "Marta");
  assert.deepEqual(p, { name: "Lía", race: "Elfa", cls: "Maga", bg: "Erudita", player: "Marta", level: 3, ac: 12, hp: 14, max: 14, ab: { fue: 10, des: 16, con: 10, int: 10, sab: 10, car: 10 }, bio: "Creció en la torre." });
  assert.equal(H.resumen(H.limpia({ nombre: "Lía", especie: "Elfa", clase: "Maga", nivel: 3 })), "Lía (Elfa, Maga, nivel 3)");
});

test("la ficha importada conserva salvaciones, habilidades y velocidad, y pasan a la hoja y al personaje", () => {
  const f = H.limpia({ nombre: "Lía", clase: "Maga", nivel: 5, ab: { int: 18, des: 14 }, sv: ["int", "sab", "zzz", "int"], sk: ["Conocimiento arcano", " Sigilo ", "<x>", 7], vel: 10.5 });
  assert.deepEqual(f.sv, ["int", "sab"]);
  assert.deepEqual(f.sk, ["Conocimiento arcano", "Sigilo", "x"]);
  assert.equal(f.vel, 10.5);
  const h = H.deEnviada(f);
  assert.deepEqual(h.sv, ["int", "sab"]);
  assert.equal(h.vel, 10.5);
  const T = H.tiradas(h, [["Sigilo", "des"], ["Atletismo", "fue"]]);
  assert.deepEqual(T.hab[0], { n: "Sigilo", m: 5, c: true });
  assert.equal(T.sal.find((x) => x.k === "int").m, 7);
  const p = H.aPc(f, "Marta");
  assert.deepEqual(p.sv, ["int", "sab"]);
  assert.deepEqual(p.sk, ["Conocimiento arcano", "Sigilo", "x"]);
  assert.equal(p.speed, 10.5);
  const g = H.limpia({ nombre: "Sin extras" });
  assert.equal("sv" in g, false);
  assert.equal("sk" in g, false);
  assert.equal("vel" in g, false);
  assert.equal("speed" in H.aPc(g, ""), false);
  assert.equal(H.limpia({ nombre: "x", sk: Array(90).fill("y".repeat(90)) }).sk.length, 24);
});

test("la hoja publicada lleva especie, clase, subclase y trasfondo por separado, para la ficha en PDF", () => {
  const h = H.publica({ name: "Nim", race: "Gnomo (Rocas)", cls: "Mago", sub: "Evocador", bg: "Erudito", level: 3, bio: "secreta" });
  assert.deepEqual(h.id, { esp: "Gnomo (Rocas)", cls: "Mago", sub: "Evocador", bg: "Erudito" });
  assert.ok(!JSON.stringify(h).includes("secreta"));
  assert.equal(H.publica({ name: "Nim" }).id, undefined);
});

test("la dote Alerta suma la competencia a la iniciativa una sola vez", () => {
  const p = { name: "Kadir", level: 1, ab: { des: 10 }, feats: ["Alerta"] };
  assert.equal(globalThis.HOJA.publica({ ...p, init: 0 }).ini, 2);
  assert.equal(globalThis.HOJA.publica({ ...p, init: 2 }).ini, 2);
  assert.equal(globalThis.HOJA.publica({ ...p, feats: [], init: 0 }).ini, 0);
});
