/* La ficha del personaje en PDF (fichapdf.js): qué datos lleva y que el fichero sea un PDF con campos legibles. */
import { test } from "node:test";
import assert from "node:assert/strict";
import "../hoja.js";
import "../fichapdf.js";

const H = globalThis.HOJA, F = globalThis.FICHAPDF;
const SKL = [["Acrobacias", "des"], ["Atletismo", "fue"], ["C. Arcano", "int"], ["Engaño", "car"], ["Historia", "int"], ["Interpretación", "car"], ["Intimidación", "car"], ["Investigación", "int"], ["Juego de Manos", "des"], ["Medicina", "sab"], ["Naturaleza", "int"], ["Percepción", "sab"], ["Perspicacia", "sab"], ["Persuasión", "car"], ["Religión", "int"], ["Sigilo", "des"], ["Supervivencia", "sab"], ["T. con Animales", "sab"]];
const h = H.publica({ name: "Brenna", race: "Enano", cls: "Clérigo", sub: "Vida", bg: "Acólito", level: 5, ac: 18, max: 43, speed: 9, init: 0, pp: 16, atk: 5, dmg: "1d8+2", cast: "sab", satk: 6, sdc: 14,
  ab: { fue: 14, des: 10, con: 15, int: 8, sab: 16, car: 12 }, sv: ["sab", "car"], sk: ["Medicina", "Percepción"], spells: ["Bendición"], feats: ["Alerta"] });
const rec = { px: { niv: 5, px: 7200, sig: 14000 }, cans: 1, pg: [21, 43], dg: [3, 5, 8], esp: [[2, 4], [3, 3], [0, 2]], ras: [], pas: [],
  moch: [{ n: "Poción de curación", c: 2, u: "2d4+2 PG" }, { n: "Símbolo sagrado", c: null, u: "" }] };
const sabe = [{ n: "Bendición", lv: 1, m: "Conjuro de nivel 1 · Acción", d: "Tres criaturas suman 1d4." }, { n: "Canalizar divinidad", m: "Rasgo de clase", d: "Energía divina.", u: { q: 1, max: 2, d: "c" } }, { n: "Alerta", m: "Dote", d: "" }];
const D = { h, rec, sabe, jugador: "Marta", mesa: "El faro", historia: "Nació en la mina.", cast: "sab" };
const latin = (b) => Buffer.from(b).toString("latin1");
const valor = (d, n) => (d.campos.find((c) => c.n === n) || {}).v;

test("los números salen de la hoja y del progreso de la partida", () => {
  const d = F.datos(D, H, SKL);
  const espera = { CharacterName: "Brenna", CLASSLEVEL: "Clérigo 5", Subclass: "Vida", RACE: "Enano", BACKGROUND: "Acólito", PLAYERNAME: "Marta", EXPERIENCEPOINTS: "7200", AC: "18", MaxHP: "43", CurrentHP: "21", Total: "3 de 5 (d8)", ProfBonus: "+3",
    STR: "14", STRmod: "+2", INTmod: "-1", "ST Wisdom": "+6", "ST Strength": "+2", Perception: "+6", Stealth: "+0", Passive1: "16", "Wpn1 AtkBonus": "+5", "Wpn1 Damage": "1d8+2", spellSaveDC0: "14", spellAtkBonus0: "+6", spellCastingAbility0: "Sabiduría" };
  for (const [k, v] of Object.entries(espera)) assert.equal(valor(d, k), v, k);
});

test("los avances van enteros: espacios, usos, conjuros, mochila e historia", () => {
  const t = JSON.stringify(F.datos(D, H, SKL).secciones);
  for (const x of ["Nivel 1: 2 de 4", "Nivel 3: 0 de 2", "Bendición", "Canalizar divinidad", "1 de 2", "Poción de curación ×2", "Símbolo sagrado", "Nació en la mina", "Alerta"]) assert.ok(t.includes(x), x);
});

test("sin progreso publicado ni características, no se inventan números", () => {
  const d = F.datos({ h: { ...h, bas: 1 }, rec: null, sabe: [] }, H, SKL);
  for (const k of ["STR", "STRmod", "ST Wisdom", "Perception", "CurrentHP", "Total", "EXPERIENCEPOINTS"]) assert.equal(valor(d, k), "", k);
});

test("una hoja publicada antes de este cambio saca especie y clase de su línea de resumen", () => {
  const { id, ...vieja } = h;
  const d = F.datos({ h: vieja }, H, SKL);
  assert.equal(valor(d, "RACE"), "Enano");
  assert.equal(valor(d, "CLASSLEVEL"), "Clérigo 5");
  assert.equal(valor(d, "Subclass"), "Vida");
});

test("el fichero es un PDF: cabecera, tabla de posiciones exacta y todos los campos", () => {
  const d = F.datos(D, H, SKL), s = latin(F.crea(d));
  assert.match(s, /^%PDF-1\.7/);
  assert.match(s, /%%EOF\n$/);
  const x = +/startxref\n(\d+)/.exec(s)[1];
  assert.equal(s.slice(x, x + 4), "xref");
  s.slice(x).split("\n").filter((l) => / 00000 n/.test(l)).forEach((l, i) => assert.equal(s.slice(+l.slice(0, 10)).split(" ")[0], String(i + 1)));
  for (const c of d.campos) assert.ok(s.includes(`/T (${c.n})`), c.n);
});

test("un texto muy largo pasa de página sin perder palabras, y lo raro no rompe el fichero", () => {
  const largo = Array.from({ length: 3000 }, (_, i) => "p" + i).join(" ") + " \\(fin) 🐉 −2 “ñ”";
  const s = latin(F.crea(F.datos({ ...D, historia: largo }, H, SKL)));
  assert.ok(s.match(/\/Type \/Page\b(?!s)/g).length >= 4);
  const textos = [...s.matchAll(/\/V <FEFF([0-9A-F]*)>/g)].map((m) => Buffer.from(m[1], "hex").swap16().toString("utf16le")).join(" ");
  for (const p of ["p0", "p1500", "p2999"]) assert.match(textos, new RegExp("\\b" + p + "\\b"));
});

test("el nombre del fichero no lleva tildes ni signos", () => {
  assert.equal(F.nombre("Íñigo «el Zurdo» / 2", 5), "inigo-el-zurdo-2-nivel-5.pdf");
  assert.equal(F.nombre("", 1), "personaje-nivel-1.pdf");
});

test("la lista de conjuros va en su propia casilla y la historia en la que lee el importador", () => {
  const d = F.datos(D, H, SKL), s = latin(F.crea(d));
  assert.equal(valor(d, "SpellNames"), "Bendición");
  assert.ok(s.includes("/T (CharacterBackstory)"));
  assert.equal(valor(F.datos({ h: { ...h, conj: undefined } }, H, SKL), "SpellNames"), undefined);
});

test("la ficha que envió el jugador también da su clase y su trasfondo", () => {
  const f = H.deEnviada(H.limpia({ nombre: "Nim", especie: "Gnomo", clase: "Mago", trasfondo: "Erudito", nivel: 1, pg: 7 }));
  const d = F.datos({ h: f }, H, SKL);
  assert.equal(valor(d, "CLASSLEVEL"), "Mago 1");
  assert.equal(valor(d, "BACKGROUND"), "Erudito");
});
