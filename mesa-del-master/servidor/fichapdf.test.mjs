/* La ficha del personaje en PDF (fichapdf.js): qué datos lleva y que el fichero sea un PDF con campos legibles. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../hoja.js";
import "../progresion.js";
import "../recursos.js";
import "../oficial.js";
import "../pdfbase.js";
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
const todos = (d) => d.paginas.flat();
const valor = (d, n) => (todos(d).find((c) => c.n === n) || {}).v;
const comp = (d, L) => { for (const [k, v] of Object.entries(L)) assert.equal(valor(d, k), v, k); };

test("los números salen de la hoja y del progreso de la partida", () => {
  comp(F.datos(D, H, SKL), { CharacterName: "Brenna", CLASS: "Clérigo", LEVEL: "5", Subclass: "Vida", RACE: "Enano", BACKGROUND: "Acólito", PLAYERNAME: "Marta", EXPERIENCEPOINTS: "7200", AC: "18", MaxHP: "43", CurrentHP: "21", HDSpent: "2", Total: "5d8", ProfBonus: "+3",
    STR: "14", STRmod: "+2", INTmod: "-1", "ST Wisdom": "+6", WisdomProf: true, "ST Strength": "+2", StrengthProf: false, Perception: "+6", PerceptionProf: true, Stealth: "+0", Passive1: "16", spellSaveDC0: "14", spellAtkBonus0: "+6", spellCastingAbility0: "Sabiduría", spellMod0: "+3" });
});

test("los espacios de conjuro llevan el total y los gastados marcados", () => {
  comp(F.datos(D, H, SKL), { SlotsTotal1: "4", SlotUsed1_1: true, SlotUsed1_2: true, SlotUsed1_3: false, SlotsTotal2: "3", SlotUsed2_1: false, SlotsTotal3: "2", SlotUsed3_2: true, SlotsTotal4: "" });
});

test("los avances van enteros: usos, conjuros, mochila, estado e historia", () => {
  const d = F.datos({ ...D, estado: ["Fiebre del pantano"] }, H, SKL), t = JSON.stringify([d.textos, todos(d).map((c) => c.v)]);
  for (const x of ["Bendición", "Canalizar divinidad", "1 de 2", "2 × Poción de curación", "Símbolo sagrado", "Nació en la mina", "Alerta", "Cansancio: nivel 1", "Fiebre del pantano"]) assert.ok(t.includes(x), x);
});

test("sin progreso publicado ni características, no se inventan números", () => {
  const d = F.datos({ h: { ...h, bas: 1 }, rec: null, sabe: [] }, H, SKL);
  for (const k of ["STR", "STRmod", "ST Wisdom", "Perception", "CurrentHP", "Total", "HDSpent", "EXPERIENCEPOINTS", "ALIGNMENT", "Appearance", "Languages", "GP", "Passive2"]) assert.equal(valor(d, k), "", k);
});

test("una hoja publicada antes de este cambio saca especie y clase de su línea de resumen", () => {
  const { id, ...vieja } = h;
  comp(F.datos({ h: vieja }, H, SKL), { RACE: "Enano", CLASS: "Clérigo", Subclass: "Vida" });
});

test("la ficha que envió el jugador también da su clase y su trasfondo", () => {
  const f = H.deEnviada(H.limpia({ nombre: "Nim", especie: "Gnomo", clase: "Mago", trasfondo: "Erudito", nivel: 1, pg: 7 }));
  comp(F.datos({ h: f }, H, SKL), { CLASS: "Mago", BACKGROUND: "Erudito", LEVEL: "1" });
});

test("el fichero es un PDF de 603 × 774: posiciones exactas, campos con nombre único y dentro de la página", () => {
  const d = F.datos(D, H, SKL), s = latin(F.crea(d)), N = todos(d).map((c) => c.n);
  assert.match(s, /^%PDF-1\.7/);
  assert.match(s, /%%EOF\n$/);
  assert.equal(s.match(/MediaBox \[0 0 603 774\]/g).length, 3);
  const x = +/startxref\n(\d+)/.exec(s)[1];
  assert.equal(s.slice(x, x + 4), "xref");
  s.slice(x).split("\n").filter((l) => / 00000 n/.test(l)).forEach((l, i) => assert.equal(s.slice(+l.slice(0, 10)).split(" ")[0], String(i + 1)));
  assert.equal(new Set(N).size, N.length);
  for (const c of todos(d)) assert.ok(s.includes(`/T (${c.n})`) && c.x >= 12 && c.y >= 12 && c.x + c.w <= 592 && c.y + c.h <= 765, c.n);
});

test("ningún campo pisa a otro de su página", () => {
  for (const P of F.datos(D, H, SKL).paginas) for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], b = P[j], w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), t = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    assert.ok(!(w > .6 && t > .6), a.n + " y " + b.n);
  }
});

test("un texto muy largo se conserva entero en su campo y sigue detrás; lo raro no rompe el fichero", () => {
  const largo = Array.from({ length: 3000 }, (_, i) => "p" + i).join(" ") + " \\(fin) 🐉 −2 “ñ”", d = F.datos({ ...D, historia: largo }, H, SKL), s = latin(F.crea(d));
  assert.ok(s.match(/\/Type \/Page\b(?!s)/g).length >= 4);
  assert.match(valor(d, "CharacterBackstory"), /p2999/);
  assert.ok(d.textos.some((x) => x.t === "Historia y personalidad"));
  const dibujado = [...s.matchAll(/<([0-9A-F]+)> Tj/g)].map((m) => Buffer.from(m[1], "hex").toString("latin1")).join(" ");
  for (const p of ["p0", "p1500", "p2999"]) assert.match(dibujado, new RegExp("\\b" + p + "\\b"));
});

test("el nombre del fichero no lleva tildes ni signos", () => {
  assert.equal(F.nombre("Íñigo «el Zurdo» / 2", 5), "inigo-el-zurdo-2-nivel-5.pdf");
  assert.equal(F.nombre("", 1), "personaje-nivel-1.pdf");
});

/* Un paladín de nivel 1 con dos dotes de origen: el caso que se contrastó con la hoja de 2024. */
const lee = (f) => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url))), PG = globalThis.PROGRESION, OF = globalThis.OFICIAL;
export function paladin(ofi) {
  const srd = lee("srd-conjuros.json").c, ras = lee("srd-rasgos.json").rasgos["Paladín"], ori = lee("srd-origenes.json");
  const hk = H.publica({ name: "Kadir", race: "Humano", cls: "Paladín", bg: "Acólito", level: 1, ac: 18, max: 12, speed: 9, init: 0, pp: 10, atk: 3, dmg: "1d8+1", cast: "car", satk: 5, sdc: 13,
    ab: { fue: 13, des: 10, con: 15, int: 8, sab: 11, car: 17 }, sv: ["sab", "car"], sk: ["Perspicacia", "Investigación", "Medicina", "Persuasión", "Religión"], spells: ["Bendición", "Escudo de fe", "Palabra de curación", "Guía", "Taumaturgia"], feats: ["Alerta", "Iniciado en la magia"] });
  const sabe = hk.conj.map((n) => { const x = srd.find((c) => c[0] === n); return { n, lv: +x[1], m: (+x[1] ? "Conjuro de nivel 1" : "Truco") + " · " + x[4] + " · alcance " + x[5], d: x[8], srd: x }; })
    .concat(["Imponer las manos", "Lanzamiento de conjuros", "Maestría con armas"].map((n) => ({ n, m: "Rasgo de clase", d: ras[n], u: n[0] === "I" ? { q: 1, max: 1, d: "l" } : null })), hk.dotes.map((n) => ({ n, m: "Dote", d: ori.dotes_origen.split("\n" + n + "\nDote de origen\n").concat(ori.dotes_origen.split(n + "\nDote de origen\n"))[1].split(/\n[^\n]+\nDote de origen/)[0].split("\nDotes generales")[0] })));
  const moch = [["Escudo"], ["Cota de malla"], ["Espada larga"], ["Jabalina", 6], ["Mochila"], ["Pergamino", 10], ["Lámpara"], ["Agua bendita"]].map(([n, c]) => ({ n, c: c || null, u: "" }));
  const r = globalThis.RECURSOS.limpia({ px: { niv: 1, px: 0, sig: 300 }, cans: 0, pg: [12, 12], dg: [1, 1, 10], esp: [[2, 2]], ras: [], pas: [], moch, ofi: { tam: "Mediano", idi: "Común, Dracónico, Gigante", herr: "Útiles de caligrafía", hito: true, mae: ["Espada larga", "Jabalina"], ...ofi } });
  return { h: hk, rec: r, sabe, especie: OF.especie("Humano", ori.especies.Humano), armas: PG.ARMAS, maestrias: PG.MAESTRIAS, jugador: "Marta", cast: "car" };
}
test("la hoja de un paladín lleva lo que se sabe de él, y en blanco lo que no", () => {
  const d = F.datos(paladin(), H, SKL);
  comp(d, { EXPERIENCEPOINTS: "Hitos", SIZE: "Mediano", Init: "+2", AC: "18", Shield: true, Total: "1d10", HDSpent: "0", Speed: "9 m", Passive1: "10", Passive2: "12", Passive3: "11", Subclass: "",
    "ST Wisdom": "+2", "ST Charisma": "+5", Insight: "+2", Investigation: "+1", Medicine: "+2", Persuasion: "+5", Religion: "+1", Deception: "+3", Arcana: "-1",
    "Wpn Name": "Espada larga", "Wpn1 AtkBonus": "+3", "Wpn1 Damage": "1d8+1 cortante", "Wpn Name 2": "Jabalina", "Wpn2 Damage": "1d6+1 perforante", "Wpn Name 3": "Ataque sin armas", "Wpn3 Damage": "2 contundente", "Wpn Name 4": "",
    ArmorHeavy: true, ArmorShields: true, Weapons: "Armas sencillas y marciales", Tools: "Útiles de caligrafía", Languages: "Común, Dracónico, Gigante", spellSaveDC0: "13", spellAtkBonus0: "+5", spellMod0: "+3", SlotsTotal1: "2", SlotUsed1_1: false,
    spellName0: "Orientación divina", spellLevel0: "T", spellC0: true, spellRange0: "Toque", spellName1: "Taumaturgia", spellRange1: "9 m", spellName2: "Bendición", spellC2: true, spellM2: true, spellName3: "Escudo de fe", spellCastingTime3: "Adicional", "Wpn Notes 1": "marcial, versátil (1d10),", "Wpn Notes 1b": "maestría Debilitar (Sap)", spellRange3: "18 m", spellM3: true, spellName4: "Palabra de curación", spellC4: false, spellM4: false, spellNotes4: "Dote: 1 gratis/desc. largo",
    ALIGNMENT: "", Appearance: "", CharacterBackstory: "", GP: "" });
  const T = Object.fromEntries(d.textos.flatMap((s) => s.L).map((e) => [e.n, e]));
  for (const [n, p] of [["Orientación divina", 282], ["Bendición", 247], ["Imposición de manos", 109], ["Lanzamiento de conjuros", 110], ["Maestría con armas", 110], ["Ingenioso", 194], ["Habilidoso", 193], ["Alerta", 200], ["Iniciado en la magia", 201]]) assert.equal(T[n].r, "PHB 2024 p. " + p, n);
  assert.match(T["Imposición de manos"].d, /^Como acción adicional.*5 PG de la reserva/);
  assert.equal(T["Imposición de manos"].m, "reserva de 5 PG");
  assert.match(T["Maestría con armas"].d, /Espada larga \(Debilitar\)[^]*Jabalina \(Ralentizar\)/);
  assert.match(T["Palabra de curación"].m, /dote Iniciado en la magia/);
  assert.doesNotMatch(T["Bendición"].m, /dote/);
});

test("la ficha descargada se vuelve a importar sin perder dotes, maestrías, equipo ni conjuros", () => {
  const F1 = {}, k = paladin({ alin: "Neutral bueno", asp: "Alto.\nLleva capa.", peso: { jabalina: 1 } });
  for (const c of todos(F.datos(k, H, SKL))) if (c.v && c.v !== true) F1[c.n.toLowerCase().replace(/[^a-z0-9]/g, "")] = c.v;
  const o = OF.deBeyond(F1);
  assert.deepEqual(o.dotes, ["Alerta", "Iniciado en la magia"]);
  assert.deepEqual(o.ofi.mae, ["Espada larga", "Jabalina"]);
  assert.deepEqual(o.moch, k.rec.moch);
  assert.deepEqual(o.ofi.peso, { jabalina: 1 });
  assert.deepEqual(o.conj, ["Guía", "Taumaturgia", "Bendición", "Escudo de fe", "Palabra de curación"]);
  assert.equal(o.ofi.asp, "Alto.\nLleva capa.");
  assert.equal(o.ofi.alin, "Neutral bueno");
  assert.equal(o.ofi.hito, true);
});

test("un número de dos cifras deja 9 puntos de aire en su casilla: el visor de Apple corta lo que va más justo", () => {
  const s = latin(F.crea(F.datos({ ...D, h: { ...h, bono: 6, ab: { ...h.ab, sab: 20 } } }, H, SKL)));
  const c = s.slice(s.indexOf("/T (ST Wisdom)")).split("endobj")[0], cuerpo = +/ ([\d.]+) Tf/.exec(c)[1];
  assert.ok(cuerpo >= 6.5 && globalThis.PDFBASE.ancho("+11", cuerpo) <= 13.1, String(cuerpo));
});

test("si la historia no cabe en su caja del visor de Apple, va entera detrás", () => {
  const linea = "Una frase de su historia que ocupa casi todo el ancho.", d = F.datos(paladin({ his: Array(20).fill(linea).join("\n") }), H, SKL);
  assert.ok(d.textos.some((s) => s.t === "Historia y personalidad"));
  assert.ok(!F.datos(paladin({ his: Array(12).fill(linea).join("\n") }), H, SKL).textos.some((s) => s.t === "Historia y personalidad"));
});
